'use client';

import {
  updateProjectStepSchema,
  type ProjectDetail,
  type ProjectStep,
} from '@segundo-cerebro/shared';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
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
const unsavedRowId = (key: number) => `nao-salvo-${key}`;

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
   * For when `step` leaves the open list. Asked once the change is in: a failure moves nothing, and
   * whoever has moved on by then keeps their focus.
   */
  const landAfter = (step: ProjectStep) => {
    if (!stillAt(stepRowId(step.id))) return;
    const following = open.slice(open.indexOf(step) + 1);
    landFocus(...following.map(({ id }) => stepRowId(id)), TITLE_ID);
  };

  const complete = (step: ProjectStep) => {
    void send(
      step,
      async () => {
        await update.mutateAsync({ stepId: step.id, input: { done: true } });
        landAfter(step);
      },
      'Não foi possível concluir o passo.',
    );
  };

  const reopen = (step: ProjectStep) => {
    void send(
      step,
      async () => {
        await update.mutateAsync({ stepId: step.id, input: { done: false } });
        if (stillAt(stepRowId(step.id))) landFocus(stepRowId(step.id));
      },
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
        landAfter(step);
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

/** "Feito", "Reabrir" and the like: the line leaves when they work, and the next one moves up. */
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
                  <MenuItem icon="edit" disabled={saving} onSelect={item(() => setEditing(true))}>
                    Editar
                  </MenuItem>
                  <MenuItem disabled={saving || isFirst} onSelect={item(() => onMove('first'))}>
                    Fazer primeiro
                  </MenuItem>
                  <MenuItem
                    icon="chevron-up"
                    disabled={saving || isFirst}
                    onSelect={item(() => onMove('up'))}
                  >
                    Subir
                  </MenuItem>
                  <MenuItem
                    icon="chevron-down"
                    disabled={saving || isLast}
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

/** A text on its way to the API, or that did not get there. */
interface TypedStep {
  key: number;
  text: string;
  /** `queued`: behind another change, or waiting for the connection. None after a failure. */
  request: 'queued' | 'sending' | null;
  /** Whether its line shows: once the connection dropped before it was sent, or once it failed. */
  unsaved: false | 'waiting' | 'failed';
}

function NewStep({ projectId }: { projectId: string }) {
  const toast = useToast();
  const create = useCreateStep(projectId);
  const landFocus = useFocusLanding();
  const [text, setText] = useState('');
  /** In typing order. A text leaves when it is saved or discarded. */
  const [typed, setTyped] = useState<readonly TypedStep[]>([]);
  const nextKey = useRef(1);
  const discarded = useRef(new Set<number>());
  const unsaved = typed.filter((step) => step.unsaved);

  useEffect(() => {
    // Whatever was not sent yet now waits for the connection, for as long as it takes.
    const onOffline = () =>
      setTyped((steps) =>
        steps.map((step) =>
          step.request === 'queued' && !step.unsaved ? { ...step, unsaved: 'waiting' } : step,
        ),
      );
    window.addEventListener('offline', onOffline);
    return () => window.removeEventListener('offline', onOffline);
  }, []);

  const patch = (key: number, change: Partial<TypedStep>) =>
    setTyped((steps) => steps.map((step) => (step.key === key ? { ...step, ...change } : step)));

  const remove = (key: number) => {
    const row = document.getElementById(unsavedRowId(key));
    // Not `stillAt`: a line that leaves by itself must not call whoever is only reading.
    if (row?.contains(document.activeElement)) {
      const neighbour = row.nextElementSibling ?? row.previousElementSibling;
      landFocus(...(neighbour ? [neighbour.id] : []), NEW_STEP_ID);
    }
    setTyped((steps) => steps.filter((step) => step.key !== key));
  };

  const send = async (key: number, typedText: string) => {
    try {
      await create.mutateAsync(() => {
        if (discarded.current.has(key)) throw new Error('Discarded before it was sent');
        patch(key, { request: 'sending' });
        return typedText;
      });
      remove(key);
    } catch (error) {
      if (discarded.current.has(key)) return;
      toast.error(errorMessage(error, 'Não foi possível adicionar o passo.'));
      patch(key, { request: null, unsaved: 'failed' });
    }
  };

  /** Without internet the request would wait out of sight, so nothing is sent. */
  const isOffline = () => {
    if (navigator.onLine) return false;
    toast.error('Sem internet: o passo não foi salvo.');
    return true;
  };

  const add = () => {
    const newText = text.trim();
    if (!newText || isOffline()) return;
    // The field is ready for the next step at once; the requests wait for one another.
    setText('');
    document.getElementById(NEW_STEP_ID)?.focus();
    const key = nextKey.current++;
    setTyped((steps) => [...steps, { key, text: newText, request: 'queued', unsaved: false }]);
    void send(key, newText);
  };

  const retry = (step: TypedStep) => {
    if (isOffline()) return;
    patch(step.key, { request: 'queued' });
    void send(step.key, step.text);
  };

  const discard = (key: number) => {
    discarded.current.add(key);
    remove(key);
  };

  return (
    <div className="mt-4">
      <InlineCreate
        inputId={NEW_STEP_ID}
        label="Novo passo"
        action="Adicionar"
        value={text}
        onChange={setText}
        onCreate={add}
        busy={typed.length > unsaved.length}
        maxLength={STEP_MAX_LENGTH}
      />
      {unsaved.length > 0 ? (
        <ul className="mt-4 border-t border-rule">
          {unsaved.map((step) => (
            <li
              key={step.key}
              id={unsavedRowId(step.key)}
              tabIndex={-1}
              className="flex flex-col gap-2 border-b border-rule py-3 sm:flex-row sm:items-center md:px-2"
            >
              <p className="min-w-0 flex-1 text-body [overflow-wrap:anywhere]">
                {step.text}
                <span className="block text-footnote font-medium text-danger">Não salvo</span>
              </p>
              <div className="flex gap-2">
                {step.unsaved === 'failed' ? (
                  <StepButton
                    label={`Tentar de novo: ${step.text}`}
                    saving={step.request !== null}
                    onPress={() => retry(step)}
                  >
                    Tentar de novo
                  </StepButton>
                ) : null}
                <StepButton
                  variant="ghost"
                  label={`Descartar: ${step.text}`}
                  // Too late to take it back once it is on its way.
                  saving={step.request === 'sending'}
                  onPress={() => discard(step.key)}
                >
                  Descartar
                </StepButton>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
