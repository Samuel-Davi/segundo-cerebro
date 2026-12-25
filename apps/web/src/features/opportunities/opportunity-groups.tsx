'use client';

import {
  groupOpportunities,
  OPPORTUNITY_OUTCOME_TEXT,
  opportunityGroup,
  opportunityText,
  type Opportunity,
  type OpportunityGroup,
  type OpportunityOutcome,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import Link from 'next/link';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { Button, useToast } from '@/components/ui';
import { useAttentionZone } from '@/features/projects/api';
import { errorMessage } from '@/lib/api-client';
import { OPPORTUNITY_GROUP_LABEL } from '@/lib/labels';
import { useNow } from '@/lib/now';
import { useUpdateOpportunity } from './api';
import { ReplySheet } from './reply-sheet';

const CLOSED_LIST = 'vagas-encerradas';
const CLOSED_TOGGLE = 'mostrar-encerradas';
const rowId = (id: string) => `vaga-${id}`;
const undoId = (id: string) => `desfazer-${id}`;

interface RowAction {
  label: string;
  run: () => void;
  /** For "Desfazer", which takes the focus and stays discreet. */
  undoes?: boolean;
}

/** Where the keyboard goes once the list shows a change. */
interface Landing {
  /** The item as it was: the change is in when the list has another one. */
  before: Opportunity;
  /** Set when the row leaves this group: the open rows after it, then the ones before. */
  from?: { group: OpportunityGroup; following: string[] };
  /** Element ids, in order of preference. */
  otherwise: string[];
  /** Asked for by the reply sheet as it closes, with the focus still inside it. */
  leavingSheet?: boolean;
}

/** Every item under what it needs, with the answers that need no page of their own. */
export function OpportunityGroups({ opportunities }: { opportunities: Opportunity[] }) {
  const toast = useToast();
  const update = useUpdateOpportunity();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);
  const [showClosed, setShowClosed] = useState(false);
  /** Items with a change on the way. */
  const [saving, setSaving] = useState<readonly string[]>([]);
  /** Closed on this screen, as they were before: they keep their place until the person leaves. */
  const [closedHere, setClosedHere] = useState<
    Record<string, { before: Opportunity; outcome: OpportunityOutcome }>
  >({});
  const [reply, setReply] = useState<{ item: Opportunity; open: boolean } | null>(null);
  const landing = useRef<Landing | null>(null);
  const [, render] = useReducer((count: number) => count + 1, 0);

  const beforeClosing = (item: Opportunity) => {
    const closed = closedHere[item.id];
    return closed && closed.outcome === item.outcome ? closed.before : null;
  };
  const current = new Map(opportunities.map((item) => [item.id, item]));
  const groups = groupOpportunities(
    opportunities.map((item) => beforeClosing(item) ?? item),
    timeZone,
    now,
  ).map(({ group, items }) => ({
    group,
    items: items.map((item) => current.get(item.id) ?? item),
  }));
  const openRows = (group: OpportunityGroup) =>
    (groups.find((other) => other.group === group)?.items ?? [])
      .filter((item) => !beforeClosing(item))
      .map((item) => item.id);

  useEffect(() => {
    if (!landing.current) return;
    const { before, from, otherwise, leavingSheet } = landing.current;
    if (current.get(before.id) === before) return;
    landing.current = null;
    // Saved behind a sheet opened meanwhile: the focus belongs to the sheet, even if its own save
    // has just disabled the button that held it.
    if (reply?.open) return;
    // The control used is gone; if the focus is somewhere, the person has moved on.
    const active = document.activeElement;
    const free = !active || active === document.body;
    if (!free && !(leavingSheet && active.closest('[role="dialog"]'))) return;
    const rows = from ? openRows(from.group) : [];
    const next = rows.includes(before.id)
      ? []
      : (from?.following ?? []).filter((id) => rows.includes(id)).map(rowId);
    for (const id of [...next, ...otherwise]) {
      const element = document.getElementById(id);
      if (element) return element.focus();
    }
  });

  const land = (target: Landing) => {
    landing.current = target;
    render();
  };
  /** The row left for another group: on to the next one here or, if it was the last, after it. */
  const landAfterMove = (before: Opportunity, group: OpportunityGroup, leavingSheet = false) => {
    const ids = openRows(group);
    const index = ids.indexOf(before.id);
    land({
      before,
      from: { group, following: [...ids.slice(index + 1), ...ids.slice(0, index)] },
      otherwise: [rowId(before.id), CLOSED_TOGGLE],
      leavingSheet,
    });
  };

  const save = async (id: string, input: UpdateOpportunityInput) => {
    setSaving((ids) => [...ids, id]);
    let updated: Opportunity | null = null;
    try {
      updated = await update.mutateAsync({ id, input });
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    }
    setSaving((ids) => ids.filter((other) => other !== id));
    return updated;
  };

  const apply = async (item: Opportunity) => {
    const updated = await save(item.id, { stage: 'APPLIED' });
    if (!updated) return;
    const group = OPPORTUNITY_GROUP_LABEL[opportunityGroup(updated, timeZone, now)];
    toast.success(`${item.organization} agora está em ${group}.`);
    landAfterMove(item, 'TO_DECIDE');
  };
  const close = async (item: Opportunity, outcome: OpportunityOutcome) => {
    setClosedHere((closed) => ({ ...closed, [item.id]: { before: item, outcome } }));
    if (await save(item.id, { outcome })) {
      land({ before: item, otherwise: [undoId(item.id)] });
    }
  };
  const undo = async (item: Opportunity) => {
    if (await save(item.id, { outcome: null })) {
      land({ before: item, otherwise: [rowId(item.id), CLOSED_TOGGLE] });
    }
  };

  const actionsFor = (group: OpportunityGroup, item: Opportunity): RowAction[] => {
    if (beforeClosing(item)) {
      return [{ label: 'Desfazer', run: () => void undo(item), undoes: true }];
    }
    switch (group) {
      case 'SILENT':
        return [
          { label: 'Respondeu', run: () => setReply({ item, open: true }) },
          { label: 'Encerrar', run: () => void close(item, 'NO_REPLY') },
        ];
      case 'TO_DECIDE':
        return [
          {
            label: item.kind === 'JOB' ? 'Me candidatei' : 'Me inscrevi',
            run: () => void apply(item),
          },
          { label: 'Não me interessa', run: () => void close(item, 'NOT_INTERESTED') },
        ];
      default:
        return [];
    }
  };

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      {groups.map(({ group, items }) => {
        const folded = group === 'CLOSED' && !showClosed;
        return (
          <section key={group}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-serif text-title font-semibold">
                {OPPORTUNITY_GROUP_LABEL[group]} ({items.length})
              </h2>
              {group === 'CLOSED' ? (
                <Button
                  id={CLOSED_TOGGLE}
                  variant="ghost"
                  aria-label={showClosed ? 'Esconder encerradas' : 'Mostrar encerradas'}
                  aria-expanded={showClosed}
                  aria-controls={showClosed ? CLOSED_LIST : undefined}
                  onClick={() => setShowClosed(!showClosed)}
                >
                  {showClosed ? 'Esconder' : 'Mostrar'}
                </Button>
              ) : null}
            </div>
            {folded ? null : (
              <ul
                id={group === 'CLOSED' ? CLOSED_LIST : undefined}
                className="border-t border-rule"
              >
                {items.map((item) => (
                  <OpportunityRow
                    key={item.id}
                    opportunity={item}
                    text={
                      item.outcome && beforeClosing(item)
                        ? closedText(item.outcome)
                        : opportunityText(item, timeZone, now)
                    }
                    actions={actionsFor(group, item)}
                    saving={saving.includes(item.id)}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {reply ? (
        <ReplySheet
          opportunity={reply.item}
          open={reply.open}
          onClose={() => setReply({ ...reply, open: false })}
          onSaved={() => landAfterMove(reply.item, 'SILENT', true)}
        />
      ) : null}
    </div>
  );
}

function closedText(outcome: OpportunityOutcome): string {
  const text = OPPORTUNITY_OUTCOME_TEXT[outcome];
  return `Encerrada: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

function OpportunityRow({
  opportunity,
  text,
  actions,
  saving,
}: {
  opportunity: Opportunity;
  text: ReactNode;
  actions: RowAction[];
  saving: boolean;
}) {
  const { id, organization, title } = opportunity;
  return (
    <li className="flex flex-col border-b border-rule sm:flex-row sm:items-center sm:gap-4">
      <Link
        id={rowId(id)}
        href={`/vagas/${id}`}
        className="flex min-w-0 flex-1 flex-col gap-1 py-4 hover:bg-fill md:px-2"
      >
        <span className="text-body [overflow-wrap:anywhere]">
          <span className="font-serif text-title font-semibold">{organization}</span> · {title}
        </span>
        {text ? (
          <span className="text-footnote font-medium text-label-secondary tabular-nums">
            {text}
          </span>
        ) : null}
      </Link>
      {actions.length > 0 ? (
        <div className="flex flex-wrap gap-2 pb-3 sm:pb-0">
          {actions.map(({ label, run, undoes }) => (
            <Button
              key={label}
              id={undoes ? undoId(id) : undefined}
              variant={undoes ? 'ghost' : 'secondary'}
              aria-label={`${label}: ${organization}, ${title}`}
              // Not `disabled`: that would drop keyboard focus, and a failure must leave it here.
              aria-disabled={saving || undefined}
              aria-busy={saving || undefined}
              className="aria-disabled:opacity-50"
              onClick={(event) => {
                // The second half of a double click may fall on what has just taken this place.
                if (!saving && event.detail < 2) run();
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
