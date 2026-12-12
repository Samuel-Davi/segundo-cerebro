'use client';

import {
  createLearningSchema,
  type CreateLearningInput,
  SOURCE_KINDS,
  THEME_COLORS,
  updateLearningSchema,
  type Learning,
  type SourceKind,
} from '@segundo-cerebro/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  FormSheet,
  Icon,
  Input,
  Select,
  Spinner,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { useCreateProject, useProjects } from '@/features/projects/api';
import { useCreateTheme, useThemes } from '@/features/themes/api';
import { ThemeDot } from '@/features/themes/theme-dot';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { SOURCE_KIND_LABEL } from '@/lib/labels';
import { useAppDispatch, useAppSelector, useClosePanelOnLeave } from '@/lib/store/hooks';
import { LEARNING_FORM_PANEL, panelClosed, selectPanel } from '@/lib/store/ui-slice';
import { useCreateLearning, useLearning, useUpdateLearning } from './api';

const FORM_ID = 'learning-form';

/** The register/edit form, hosted by whichever learnings screen is on show. */
export function LearningFormPanel() {
  const dispatch = useAppDispatch();
  const panel = useAppSelector(selectPanel);
  const open = panel?.type === LEARNING_FORM_PANEL;
  const editingId = open ? panel.id : undefined;
  const existing = useLearning(editingId);
  useClosePanelOnLeave();
  const loading = Boolean(editingId) && !existing.data;

  return (
    <FormSheet
      open={open}
      onClose={() => dispatch(panelClosed())}
      title={editingId ? 'Editar aprendizado' : 'Registrar aprendizado'}
      formId={FORM_ID}
      disabled={loading}
    >
      {(form) =>
        loading ? (
          <div className="flex justify-center py-10">
            <Spinner size={24} />
          </div>
        ) : (
          <LearningFormBody learning={existing.data} form={form} />
        )
      }
    </FormSheet>
  );
}

type FieldErrors = Partial<Record<'idea' | 'sourceTitle' | 'howToApply', string>>;

function LearningFormBody({ learning, form }: { learning?: Learning; form: FormSheetControls }) {
  const toast = useToast();
  const themes = useThemes();
  const projects = useProjects();
  const createTheme = useCreateTheme();
  const createProject = useCreateProject();
  const create = useCreateLearning();
  const update = useUpdateLearning();

  const [sourceKind, setSourceKind] = useState<SourceKind>(learning?.sourceKind ?? 'CLASS');
  const [idea, setIdea] = useState(learning?.idea ?? '');
  const [sourceTitle, setSourceTitle] = useState(learning?.sourceTitle ?? '');
  const [howToApply, setHowToApply] = useState(learning?.howToApply ?? '');
  const [themeIds, setThemeIds] = useState<string[]>(learning?.themes.map((t) => t.id) ?? []);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [newTheme, setNewTheme] = useState('');
  const [newProject, setNewProject] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);
  // Phone: only kind + idea show until asked. Desktop shows everything (CSS: `md:flex`).
  const [moreOpen, setMoreOpen] = useState(Boolean(learning));

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const addTheme = async () => {
    const name = newTheme.trim();
    if (!name) return;
    try {
      const color = THEME_COLORS[(themes.data?.length ?? 0) % THEME_COLORS.length] ?? 'teal';
      const theme = await createTheme.mutateAsync({ name, color });
      setThemeIds((ids) => (ids.includes(theme.id) ? ids : [...ids, theme.id]));
      setNewTheme('');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível criar o tema.'));
    }
  };

  const addProject = async () => {
    const name = newProject.trim();
    if (!name) return;
    try {
      const project = await createProject.mutateAsync({ name });
      setProjectIds((ids) => (ids.includes(project.id) ? ids : [...ids, project.id]));
      setNewProject('');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível criar o projeto.'));
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const title = sourceTitle.trim();
    const how = howToApply.trim();
    const result = learning
      ? updateLearningSchema.safeParse({
          sourceKind,
          idea,
          sourceTitle: title || null,
          howToApply: how || null,
          themeIds,
        })
      : createLearningSchema.safeParse({
          sourceKind,
          idea,
          ...(title && { sourceTitle: title }),
          ...(how && { howToApply: how }),
          ...(themeIds.length > 0 && { themeIds }),
          ...(projectIds.length > 0 && { projectIds }),
        });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0];
        if (key === 'idea' || key === 'sourceTitle' || key === 'howToApply')
          next[key] ??= issue.message;
      }
      setErrors(next);
      if (next.sourceTitle || next.howToApply) setMoreOpen(true);
      return;
    }
    setErrors({});
    form.setSaving(true);
    try {
      if (learning) await update.mutateAsync({ id: learning.id, input: result.data });
      else await create.mutateAsync(result.data as CreateLearningInput); // parsed by createLearningSchema when not editing
      toast.success(learning ? 'Aprendizado salvo' : 'Aprendizado registrado');
      form.done();
    } catch (error) {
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
      <Select
        label="Tipo de fonte"
        value={sourceKind}
        onChange={(event) => setSourceKind(event.target.value as SourceKind)}
      >
        {SOURCE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {SOURCE_KIND_LABEL[kind]}
          </option>
        ))}
      </Select>
      <Textarea
        label="Ideia"
        data-autofocus
        rows={4}
        maxLength={2000}
        value={idea}
        onChange={(event) => setIdea(event.target.value)}
        error={errors.idea}
        className="[overflow-wrap:anywhere]"
      />
      <button
        type="button"
        aria-expanded={moreOpen}
        aria-controls="learning-more"
        onClick={() => setMoreOpen((value) => !value)}
        className="inline-flex h-11 items-center self-start text-footnote font-medium text-label underline underline-offset-4 md:hidden"
      >
        {moreOpen ? 'Menos detalhes' : 'Mais detalhes'}
      </button>
      <div
        id="learning-more"
        className={cn('flex-col gap-4', moreOpen ? 'flex' : 'hidden md:flex')}
      >
        <Input
          label="Nome da fonte"
          hint="Ex.: Banco de Dados, aula 7"
          maxLength={120}
          value={sourceTitle}
          onChange={(event) => setSourceTitle(event.target.value)}
          error={errors.sourceTitle}
        />
        <Textarea
          label="Como aplicar"
          rows={3}
          maxLength={2000}
          value={howToApply}
          onChange={(event) => setHowToApply(event.target.value)}
          error={errors.howToApply}
          className="[overflow-wrap:anywhere]"
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-footnote font-medium text-label-secondary">Temas</legend>
          <div className="flex flex-wrap gap-2">
            {themes.data?.map((theme) => (
              <ChoiceChip
                key={theme.id}
                label={theme.name}
                checked={themeIds.includes(theme.id)}
                onChange={() => setThemeIds((ids) => toggle(ids, theme.id))}
                dot={<ThemeDot color={theme.color} />}
              />
            ))}
          </div>
          <InlineCreate
            label="Novo tema"
            action="Criar tema"
            value={newTheme}
            onChange={setNewTheme}
            onCreate={addTheme}
            busy={createTheme.isPending}
            maxLength={40}
          />
        </fieldset>
        {learning ? null : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-footnote font-medium text-label-secondary">
              Projetos (entram como “quero aplicar”)
            </legend>
            <div className="flex flex-wrap gap-2">
              {projects.data?.map((project) => (
                <ChoiceChip
                  key={project.id}
                  label={project.name}
                  checked={projectIds.includes(project.id)}
                  onChange={() => setProjectIds((ids) => toggle(ids, project.id))}
                />
              ))}
            </div>
            <InlineCreate
              label="Novo projeto"
              action="Criar projeto"
              value={newProject}
              onChange={setNewProject}
              onCreate={addProject}
              busy={createProject.isPending}
              maxLength={60}
            />
          </fieldset>
        )}
      </div>
    </form>
  );
}

function ChoiceChip({
  label,
  checked,
  onChange,
  dot,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  dot?: ReactNode;
}) {
  return (
    <label className="relative inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border border-rule-strong px-3 text-footnote has-[:checked]:border-ink has-[:checked]:bg-fill has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]">
      <input type="checkbox" className="sr-only" checked={checked} onChange={onChange} />
      {dot}
      <span className="[overflow-wrap:anywhere]">{label}</span>
      {checked ? <Icon name="check" size={14} aria-hidden="true" /> : null}
    </label>
  );
}

function InlineCreate({
  label,
  action,
  value,
  onChange,
  onCreate,
  busy,
  maxLength,
}: {
  label: string;
  action: string;
  value: string;
  onChange: (value: string) => void;
  onCreate: () => void;
  busy: boolean;
  maxLength: number;
}) {
  return (
    <div className="flex items-end gap-2">
      <Input
        label={label}
        containerClassName="min-w-0 flex-1"
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onCreate();
          }
        }}
      />
      <Button onClick={onCreate} loading={busy} disabled={!value.trim()}>
        {action}
      </Button>
    </div>
  );
}
