'use client';

import {
  PORTFOLIO_MAX_LEARNINGS,
  PORTFOLIO_MAX_TECHNOLOGIES,
  setPortfolioProjectSchema,
  type PortfolioProject,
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
import { catalogNumber } from '@/components/ui/catalog-number';
import { useProject } from '@/features/projects/api';
import { errorMessage } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { useAppDispatch, useAppSelector, useDraft, useDraftStatus } from '@/lib/store/hooks';
import { draftKey, panelClosed, PORTFOLIO_PROJECT_PANEL, selectPanel } from '@/lib/store/ui-slice';
import { useSetPortfolioProject } from './api';

const FORM_ID = 'portfolio-project-form';

/** What one chosen project tells. Its name, description and link are edited in Projetos. */
export function PortfolioProjectPanel({ projects }: { projects: PortfolioProject[] }) {
  const dispatch = useAppDispatch();
  const panel = useAppSelector(selectPanel);
  const project = projects.find((item) => item.projectId === panel?.id);
  const open = panel?.type === PORTFOLIO_PROJECT_PANEL && project !== undefined;
  const key = draftKey(PORTFOLIO_PROJECT_PANEL, panel?.id);
  const draft = useDraftStatus(key);
  return (
    <FormSheet
      open={open}
      onClose={() => dispatch(panelClosed())}
      title={project?.name ?? 'Projeto'}
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
    >
      {(form) =>
        project ? <ProjectFormBody key={key} project={project} form={form} draftKey={key} /> : null
      }
    </FormSheet>
  );
}

const splitTechnologies = (value: string) => [
  ...new Set(
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  ),
];

type Field = 'problem' | 'contribution' | 'result' | 'technologies';

function ProjectFormBody({
  project,
  form,
  draftKey: key,
}: {
  project: PortfolioProject;
  form: FormSheetControls;
  draftKey: string;
}) {
  const toast = useToast();
  const save = useSetPortfolioProject();
  const detail = useProject(project.projectId);
  const applied = detail.data?.items.filter((item) => item.status === 'APPLIED');
  const [values, change] = useDraft(key, {
    problem: project.problem ?? '',
    contribution: project.contribution ?? '',
    result: project.result ?? '',
    technologies: project.technologies.join(', '),
    learningIds: project.learnings.map((learning) => learning.id),
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const formRef = useFocusFirstInvalid(errors);
  // A draft may name a learning whose stamp was undone since: only what is still applied counts.
  const chosen = applied
    ? values.learningIds.filter((id) => applied.some((item) => item.learning.id === id))
    : values.learningIds;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = setPortfolioProjectSchema.safeParse({
      problem: values.problem.trim() || null,
      contribution: values.contribution.trim() || null,
      result: values.result.trim() || null,
      technologies: splitTechnologies(values.technologies),
      learningIds: chosen,
    });
    if (!result.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const { path, message } of result.error.issues) {
        const field = path[0];
        if (field === 'problem' || field === 'contribution' || field === 'result')
          next[field] ??= message;
        if (field === 'technologies')
          next.technologies ??=
            path.length > 1 ? `Cada tecnologia: ${message.toLowerCase()}` : message;
      }
      return setErrors(next);
    }
    form.setSaving(true);
    try {
      await save.mutateAsync({ id: project.projectId, input: result.data });
      toast.success('Projeto salvo no portfólio');
      form.done();
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    } finally {
      form.setSaving(false);
    }
  };

  const bind = (field: Field) => ({
    value: values[field],
    error: errors[field],
    onChange: (event: { target: { value: string } }) => change({ [field]: event.target.value }),
  });

  return (
    <form
      ref={formRef}
      id={FORM_ID}
      onSubmit={submit}
      onChange={() => setErrors({})}
      noValidate
      className="flex flex-col gap-4"
    >
      <Textarea
        label="O problema"
        hint="O que não funcionava, e para quem."
        data-autofocus
        rows={3}
        maxLength={400}
        {...bind('problem')}
      />
      <Textarea
        label="O que você fez"
        hint="A sua parte, principalmente se foi em grupo."
        rows={4}
        maxLength={600}
        {...bind('contribution')}
      />
      <Textarea
        label="O resultado"
        hint="O que mudou. Use número só se for real."
        rows={3}
        maxLength={400}
        {...bind('result')}
      />
      <Input
        label="Tecnologias"
        hint={`Separadas por vírgula, até ${PORTFOLIO_MAX_TECHNOLOGIES}. Ex.: NestJS, PostgreSQL`}
        {...bind('technologies')}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-footnote font-medium text-label-secondary">
          Aprendizados para mostrar
        </legend>
        {applied ? (
          applied.length > 0 ? (
            <>
              <p className="text-footnote text-label-secondary">
                Até {PORTFOLIO_MAX_LEARNINGS}. A página mostra a ideia e a data; a fonte e o “como
                aplicar” ficam só com você.
              </p>
              <ul className="border-t border-rule">
                {applied.map(({ learning }) => {
                  const checked = chosen.includes(learning.id);
                  const blocked = !checked && chosen.length >= PORTFOLIO_MAX_LEARNINGS;
                  return (
                    <li key={learning.id} className="border-b border-rule">
                      <label
                        className={cn(
                          'flex min-h-11 items-start gap-3 py-3 text-body',
                          blocked && 'opacity-50',
                        )}
                      >
                        <input
                          type="checkbox"
                          className="mt-1 size-4 shrink-0"
                          checked={checked}
                          disabled={blocked}
                          onChange={() =>
                            change({
                              learningIds: checked
                                ? chosen.filter((id) => id !== learning.id)
                                : [...chosen, learning.id],
                            })
                          }
                        />
                        <span className="min-w-0">
                          <span className="block text-footnote text-label-secondary tabular-nums">
                            {catalogNumber(learning.number)}
                          </span>
                          <span className="line-clamp-3 [overflow-wrap:anywhere]">
                            {learning.idea}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="text-footnote text-label-secondary">
              Nenhum aprendizado aplicado neste projeto ainda.
            </p>
          )
        ) : (
          <p role="status" className="text-footnote text-label-secondary">
            {detail.isError
              ? 'Não foi possível carregar os aprendizados. Os já escolhidos continuam.'
              : 'Carregando aprendizados…'}
          </p>
        )}
      </fieldset>
    </form>
  );
}
