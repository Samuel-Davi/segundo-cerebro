'use client';

import {
  createProjectSchema,
  PROJECT_STAGES,
  updateProjectSchema,
  type CreateProjectInput,
  type Project,
  type ProjectStage,
} from '@segundo-cerebro/shared';
import { useRef, useState, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  Select,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { errorMessage, isApiError } from '@/lib/api-client';
import { PROJECT_STAGE_LABEL } from '@/lib/labels';
import {
  useAppDispatch,
  useAppSelector,
  useClosePanelOnLeave,
  useDraft,
  useDraftStatus,
} from '@/lib/store/hooks';
import { draftKey, PROJECT_FORM_PANEL, panelClosed, selectPanel } from '@/lib/store/ui-slice';
import { useCreateProject, useUpdateProject } from './api';

const FORM_ID = 'project-form';

/** The new/edit project sheet; `project` is the one on screen when editing. */
export function ProjectFormPanel({ project }: { project?: Project }) {
  const dispatch = useAppDispatch();
  const panel = useAppSelector(selectPanel);
  const open = panel?.type === PROJECT_FORM_PANEL;
  const key = draftKey(PROJECT_FORM_PANEL, project?.id);
  const draft = useDraftStatus(key);
  useClosePanelOnLeave();

  return (
    <FormSheet
      open={open}
      onClose={() => dispatch(panelClosed())}
      title={project ? 'Editar projeto' : 'Novo projeto'}
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
    >
      {(form) => <ProjectFormBody project={project} form={form} draftKey={key} />}
    </FormSheet>
  );
}

const CHECKED_FIELDS = ['name', 'goal', 'dueOn', 'description', 'url'] as const;
type FieldErrors = Partial<Record<(typeof CHECKED_FIELDS)[number], string>>;

function ProjectFormBody({
  project,
  form,
  draftKey: key,
}: {
  project?: Project;
  form: FormSheetControls;
  draftKey: string;
}) {
  const toast = useToast();
  const create = useCreateProject();
  const update = useUpdateProject();
  const initialStage: ProjectStage | '' = project ? (project.stage ?? '') : 'ACTIVE';
  const [{ name, stage, goal, dueOn, important, description, url }, change] = useDraft(key, {
    name: project?.name ?? '',
    stage: initialStage,
    goal: project?.goal ?? '',
    dueOn: project?.dueOn ?? '',
    important: project?.important ?? false,
    description: project?.description ?? '',
    url: project?.url ?? '',
  });
  const dueRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // An incomplete date reads as empty: saving it would erase the due date without a word.
    if (dueRef.current?.validity.badInput) return setErrors({ dueOn: 'Data inválida' });
    const about = description.trim();
    const link = url.trim();
    const target = goal.trim();
    const result = project
      ? updateProjectSchema.safeParse({
          name,
          description: about || null,
          url: link || null,
          goal: target || null,
          dueOn: dueOn || null,
          important,
          ...(stage && { stage }),
        })
      : createProjectSchema.safeParse({
          name,
          stage,
          ...(about && { description: about }),
          ...(link && { url: link }),
          ...(target && { goal: target }),
          ...(dueOn && { dueOn }),
          ...(important && { important }),
        });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = CHECKED_FIELDS.find((known) => known === issue.path[0]);
        if (field) next[field] ??= issue.message;
      }
      return setErrors(next);
    }
    setErrors({});
    form.setSaving(true);
    try {
      if (project) await update.mutateAsync({ id: project.id, input: result.data });
      else await create.mutateAsync(result.data as CreateProjectInput); // parsed by createProjectSchema when not editing
      toast.success(project ? 'Projeto salvo' : 'Projeto criado');
      form.done();
    } catch (error) {
      if (isApiError(error, 'PROJECT_NAME_TAKEN')) return setErrors({ name: error.message });
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    } finally {
      form.setSaving(false);
    }
  };

  return (
    <form
      ref={formRef}
      id={FORM_ID}
      onSubmit={submit}
      onChange={() => setErrors({})} // typing answers the error; the next save checks again
      noValidate
      className="flex flex-col gap-4"
    >
      <Input
        label="Nome"
        data-autofocus
        maxLength={60}
        value={name}
        onChange={(event) => change({ name: event.target.value })}
        error={errors.name}
      />
      <Select
        label="Situação"
        value={stage}
        onChange={(event) => change({ stage: event.target.value as ProjectStage | '' })}
      >
        {initialStage === '' ? <option value="">A classificar</option> : null}
        {PROJECT_STAGES.map((option) => (
          <option key={option} value={option}>
            {PROJECT_STAGE_LABEL[option]}
          </option>
        ))}
      </Select>
      <Input
        label="Meta"
        hint="Opcional. Ex.: Publicar a primeira versão"
        maxLength={200}
        value={goal}
        onChange={(event) => change({ goal: event.target.value })}
        error={errors.goal}
      />
      <Input
        ref={dueRef}
        label="Prazo"
        hint="Opcional. O prazo da fase atual."
        type="date"
        value={dueOn}
        onChange={(event) => change({ dueOn: event.target.value })}
        error={errors.dueOn}
      />
      <label className="flex min-h-11 items-center gap-3 self-start text-body">
        <input
          type="checkbox"
          className="size-4 shrink-0"
          checked={important}
          onChange={(event) => change({ important: event.target.checked })}
        />
        Importante
      </label>
      <Textarea
        label="Descrição"
        hint="Opcional."
        rows={3}
        maxLength={280}
        value={description}
        onChange={(event) => change({ description: event.target.value })}
        error={errors.description}
        className="[overflow-wrap:anywhere]"
      />
      <Input
        label="Link"
        hint="Opcional. Ex.: https://github.com/voce/projeto"
        type="url"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={300}
        value={url}
        onChange={(event) => change({ url: event.target.value })}
        error={errors.url}
      />
    </form>
  );
}
