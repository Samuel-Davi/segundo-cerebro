'use client';

import {
  createProjectSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type Project,
} from '@segundo-cerebro/shared';
import { useState, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { errorMessage, isApiError } from '@/lib/api-client';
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

type FieldErrors = Partial<Record<'name' | 'description' | 'url', string>>;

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
  const [{ name, description, url }, change] = useDraft(key, {
    name: project?.name ?? '',
    description: project?.description ?? '',
    url: project?.url ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const about = description.trim();
    const link = url.trim();
    const result = project
      ? updateProjectSchema.safeParse({ name, description: about || null, url: link || null })
      : createProjectSchema.safeParse({
          name,
          ...(about && { description: about }),
          ...(link && { url: link }),
        });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (key === 'name' || key === 'description' || key === 'url') next[key] ??= issue.message;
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
