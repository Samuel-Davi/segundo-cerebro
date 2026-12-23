'use client';

import {
  updateProjectStepSchema,
  type ProjectDetail,
  type ProjectStep,
} from '@segundo-cerebro/shared';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  ConfirmSheet,
  InlineCreate,
  Input,
  Menu,
  MenuItem,
  useToast,
} from '@/components/ui';
import { errorMessage } from '@/lib/api-client';
import { shortDate } from '@/lib/dates';
import { useFocusLanding } from '@/lib/focus-landing';
import { useCreateStep, useDeleteStep, useReorderSteps, useUpdateStep } from './api';

const TITLE_ID = 'o-que-falta';
const NEW_STEP_ID = 'novo-passo';
const STEP_MAX_LENGTH = 200;
const DONE_SHOWN = 5;

/** The line takes focus after an action, not a button in it: a second Enter must do nothing. */
const stepRowId = (id: string) => `passo-${id}`;

/** Whether the person is still at the line, and not somewhere else by the time an answer arrives. */
const stillAt = (rowId: string) => {
  const active = document.activeElement;
  return active === document.body || !!document.getElementById(rowId)?.contains(active);
};

type Move = 'first' | 'up' | 'down';

function moved(ids: string[], id: string, move: Move): string[] {
  const from = ids.indexOf(id);
  const to = move === 'first' ? 0 : Math.max(0, move === 'up' ? from - 1 : from + 1);
  const others = ids.filter((other) => other !== id);
  return [...others.slice(0, to), id, ...others.slice(to)];
}

/** What is left to do, in order (the first open step is the next one), and what is done. */
export function ProjectSteps({ project }: { project: ProjectDetail }) {
  const toast = useToast();
  const update = useUpdateStep(project.id);
  const reorder = useReorderSteps(project.id);
  const remove = useDeleteStep(project.id);
  const landFocus = useFocusLanding();
  /** Steps with a request on the way. */
  const [saving, setSaving] = useState<readonly string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /** A ref: the sheet still takes clicks while it closes, and only the first may delete. */
  const toDelete = useRef<ProjectStep | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const open = project.steps.filter((step) => !step.doneOn);
  const done = project.steps.filter((step) => step.doneOn);
  const firstHidden = showAll ? undefined : done[DONE_SHOWN];

  const send = async (step: ProjectStep, request: () => Promise<unknown>, failure: string) => {
    setSaving((ids) => [...ids, step.id]);
    try {
      await request();
    } catch (error) {
      toast.error(errorMessage(error, failure));
    }
    setSaving((ids) => ids.filter((id) => id !== step.id));
  };

  /**
   * For when `step` leaves the open list. Asked before the request, so whoever has moved on by the
   * time it is answered keeps their focus.
   */
  const landAfter = (step: ProjectStep) => {
    const following = open.slice(open.indexOf(step) + 1);
    landFocus(...following.map(({ id }) => stepRowId(id)), TITLE_ID);
  };

  const complete = (step: ProjectStep) => {
    landAfter(step);
    void send(
      step,
      () => update.mutateAsync({ stepId: step.id, input: { done: true } }),
      'Não foi possível concluir o passo.',
    );
  };

  const reopen = (step: ProjectStep) => {
    landFocus(stepRowId(step.id));
    void send(
      step,
      () => update.mutateAsync({ stepId: step.id, input: { done: false } }),
      'Não foi possível reabrir o passo.',
    );
  };

  const move = async (step: ProjectStep, to: Move) => {
    try {
      const { steps } = await reorder.mutateAsync((ids) => moved(ids, step.id, to));
      const position = steps.findIndex(({ id }) => id === step.id) + 1;
      const total = steps.filter(({ doneOn }) => !doneOn).length;
      setAnnouncement(`${step.text}: posição ${position} de ${total}`);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível mudar a ordem.'));
    }
  };

  const askDelete = (step: ProjectStep) => {
    toDelete.current = step;
    setConfirming(true);
  };
  const closeConfirm = () => {
    toDelete.current = null;
    setConfirming(false);
  };
  const confirmDelete = () => {
    const step = toDelete.current;
    if (!step) return;
    closeConfirm();
    void send(
      step,
      async () => {
        await remove.mutateAsync(step.id);
        if (stillAt(stepRowId(step.id))) landAfter(step);
      },
      'Não foi possível apagar o passo.',
    );
  };

  return (
    <>
      <section>
        <h2 id={TITLE_ID} tabIndex={-1} className="mb-3 w-fit font-serif text-title font-semibold">
          O que falta
        </h2>
        {open.length > 0 ? (
          <ul className="border-t border-rule">
            {open.map((step, index) => (
              <OpenStep
                key={step.id}
                projectId={project.id}
                step={step}
                isFirst={index === 0}
                isLast={index === open.length - 1}
                saving={saving.includes(step.id)}
                onDone={() => complete(step)}
                onMove={(to) => void move(step, to)}
                onDelete={() => askDelete(step)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-body text-label-secondary">Nada na lista. Qual é o próximo passo?</p>
        )}
        <NewStep projectId={project.id} />
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </section>
      {done.length > 0 ? (
        <section>
          <h2 className="mb-3 font-serif text-title font-semibold">Feito ({done.length})</h2>
          <ul className="border-t border-rule">
            {(showAll ? done : done.slice(0, DONE_SHOWN)).map((step) => (
              <li
                key={step.id}
                id={stepRowId(step.id)}
                tabIndex={-1}
                className="flex items-center gap-2 border-b border-rule py-1 md:px-2"
              >
                <p className="min-w-0 flex-1 py-2 text-body text-label-secondary tabular-nums [overflow-wrap:anywhere]">
                  {step.text}
                  {step.doneOn ? ` · ${shortDate(step.doneOn)}` : null}
                </p>
                <StepButton
                  variant="ghost"
                  label={`Reabrir: ${step.text}`}
                  saving={saving.includes(step.id)}
                  onPress={() => reopen(step)}
                >
                  Reabrir
                </StepButton>
              </li>
            ))}
          </ul>
          {firstHidden ? (
            <Button
              variant="ghost"
              className="mt-2"
              onClick={() => {
                setShowAll(true);
                landFocus(stepRowId(firstHidden.id));
              }}
            >
              Ver todos ({done.length})
            </Button>
          ) : null}
        </section>
      ) : null}
      <ConfirmSheet
        open={confirming}
        title="Apagar este passo?"
        description="Não dá para desfazer."
        confirmLabel="Apagar"
        onConfirm={confirmDelete}
        onCancel={closeConfirm}
      />
    </>
  );
}

/** "Feito" and "Reabrir": the line leaves when they work, and the next one takes its place. */
function StepButton({
  label,
  saving,
  onPress,
  variant,
  children,
}: {
  label: string;
  saving: boolean;
  onPress: () => void;
  variant?: 'ghost';
  children: ReactNode;
}) {
  return (
    <Button
      variant={variant}
      aria-label={label}
      // Not `disabled`: that would drop keyboard focus before there is somewhere to land.
      aria-disabled={saving || undefined}
      aria-busy={saving || undefined}
      className="aria-disabled:opacity-50"
      onClick={(event) => {
        // The second half of a double click may fall on the line that has just moved up.
        if (!saving && event.detail < 2) onPress();
      }}
    >
      {children}
    </Button>
  );
}

function OpenStep({
  projectId,
  step,
  isFirst,
  isLast,
  saving,
  onDone,
  onMove,
  onDelete,
}: {
  projectId: string;
  step: ProjectStep;
  isFirst: boolean;
  isLast: boolean;
  saving: boolean;
  onDone: () => void;
  onMove: (to: Move) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const landFocus = useFocusLanding();
  const rowId = stepRowId(step.id);

  return (
    <li
      id={rowId}
      tabIndex={-1}
      className="flex items-center gap-2 border-b border-rule py-1 md:px-2"
    >
      {editing ? (
        <StepEditor
          projectId={projectId}
          step={step}
          onClose={() => {
            const land = stillAt(rowId);
            setEditing(false);
            if (land) landFocus(rowId);
          }}
        />
      ) : (
        <>
          <p className="min-w-0 flex-1 py-2 text-body sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)]">
            {isFirst ? <span className="font-semibold">Próximo </span> : null}
            <span className="[overflow-wrap:anywhere] sm:col-start-2">{step.text}</span>
          </p>
          <StepButton label={`Feito: ${step.text}`} saving={saving} onPress={onDone}>
            Feito
          </StepButton>
          <Menu label={`Mais ações: ${step.text}`}>
            {(close) => {
              const item = (action: () => void) => () => {
                close();
                action();
              };
              return (
                <>
                  <MenuItem icon="edit" onSelect={item(() => setEditing(true))}>
                    Editar
                  </MenuItem>
                  <MenuItem disabled={isFirst} onSelect={item(() => onMove('first'))}>
                    Fazer primeiro
                  </MenuItem>
                  <MenuItem
                    icon="chevron-up"
                    disabled={isFirst}
                    onSelect={item(() => onMove('up'))}
                  >
                    Subir
                  </MenuItem>
                  <MenuItem
                    icon="chevron-down"
                    disabled={isLast}
                    onSelect={item(() => onMove('down'))}
                  >
                    Descer
                  </MenuItem>
                  <MenuItem icon="trash" disabled={saving} onSelect={item(onDelete)}>
                    Apagar
                  </MenuItem>
                </>
              );
            }}
          </Menu>
        </>
      )}
    </li>
  );
}

function StepEditor({
  projectId,
  step,
  onClose,
}: {
  projectId: string;
  step: ProjectStep;
  onClose: () => void;
}) {
  const update = useUpdateStep(projectId);
  const [text, setText] = useState(step.text);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (update.isPending) return;
    if (text.trim() === step.text) return onClose();
    const result = updateProjectStepSchema.safeParse({ text });
    if (!result.success) return setError(result.error.issues[0]?.message);
    setError(undefined);
    try {
      await update.mutateAsync({ stepId: step.id, input: result.data });
      onClose();
    } catch (failure) {
      setError(errorMessage(failure, 'Não foi possível salvar o passo.'));
    }
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !update.isPending) onClose();
      }}
      noValidate
      className="flex min-w-0 flex-1 flex-col gap-3 py-2"
    >
      <Input
        label="Texto do passo"
        autoFocus
        maxLength={STEP_MAX_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={error}
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={update.isPending} onClick={onClose}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" loading={update.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

function NewStep({ projectId }: { projectId: string }) {
  const toast = useToast();
  const create = useCreateStep(projectId);
  const [text, setText] = useState('');

  const add = async () => {
    const typed = text.trim();
    if (!typed) return;
    // The field is ready for the next step at once; the requests wait for one another.
    setText('');
    document.getElementById(NEW_STEP_ID)?.focus();
    try {
      await create.mutateAsync(typed);
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível adicionar o passo.'));
      setText((current) => current || typed);
    }
  };

  return (
    <div className="mt-4">
      <InlineCreate
        inputId={NEW_STEP_ID}
        label="Novo passo"
        action="Adicionar"
        value={text}
        onChange={setText}
        onCreate={() => void add()}
        busy={create.isPending}
        maxLength={STEP_MAX_LENGTH}
      />
    </div>
  );
}
