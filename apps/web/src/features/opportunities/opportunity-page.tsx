'use client';

import {
  OPPORTUNITY_OUTCOME_TEXT,
  opportunityText,
  outcomesFor,
  stagesFor,
  type Opportunity,
  type OpportunityStage,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackLink, PageHeader } from '@/components/shell/app-shell';
import { DetailSkeleton } from '@/components/shell/detail-skeleton';
import {
  Button,
  ConfirmSheet,
  ErrorState,
  Icon,
  Menu,
  MenuItem,
  Sheet,
  useToast,
  type ButtonProps,
} from '@/components/ui';
import { siteOf } from '@/features/garden/search';
import { useAttentionZone } from '@/features/projects/api';
import { errorMessage, isApiError } from '@/lib/api-client';
import { shortDate } from '@/lib/dates';
import { OPPORTUNITY_KIND_LABEL, opportunityStageLabel } from '@/lib/labels';
import { useNow } from '@/lib/now';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { OPPORTUNITY_FORM_PANEL, panelOpened, selectPanel } from '@/lib/store/ui-slice';
import { useDeleteOpportunity, useOpportunity, useUpdateOpportunity } from './api';
import { DATE_LABELS, hasEvent, OpportunityFormPanel } from './opportunity-form';
import { ReplySheet } from './reply-sheet';

const SITUATION_ID = 'situacao';

export function OpportunityPage({ id }: { id: string }) {
  const opportunity = useOpportunity(id);
  if (opportunity.data) return <OpportunityBody opportunity={opportunity.data} />;
  if (opportunity.isError) {
    const missing = isApiError(opportunity.error) && opportunity.error.status === 404;
    return (
      <>
        <PageHeader title="Vaga" />
        <ErrorState
          title={missing ? 'Vaga não encontrada' : undefined}
          message={missing ? 'Ela pode ter sido apagada.' : errorMessage(opportunity.error)}
          onRetry={missing ? undefined : () => void opportunity.refetch()}
        />
      </>
    );
  }
  return <OpportunityPageSkeleton />;
}

export function OpportunityPageSkeleton() {
  return <DetailSkeleton label="Carregando vaga" back={{ href: '/vagas', label: 'Vagas' }} />;
}

/** One sheet at a time, besides the form, which lives in the store. */
type OpenSheet = 'reply' | 'outcome' | 'back-to-decide' | 'delete';

function OpportunityBody({ opportunity }: { opportunity: Opportunity }) {
  const { id, kind, stage, outcome, organization } = opportunity;
  const dispatch = useAppDispatch();
  const router = useRouter();
  const toast = useToast();
  const update = useUpdateOpportunity();
  const remove = useDeleteOpportunity();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);
  const [saving, setSaving] = useState(false);
  /** Stays on after it works: this page is still here while the list is on its way. */
  const [deleting, setDeleting] = useState(false);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const closeSheet = () => setSheet(null);
  const formOpen = useAppSelector(selectPanel) !== null;
  /** The item as it was before an action that may take its own button away. */
  const landingFrom = useRef<Opportunity | null>(null);

  useEffect(() => {
    if (!landingFrom.current || landingFrom.current === opportunity || sheet || formOpen) return;
    landingFrom.current = null;
    // Nowhere, or in the sheet on its way out: what opened it is gone. To the text, not to the
    // button that took the place: a second Enter must not press it.
    const active = document.activeElement;
    if (!active || active === document.body || active.closest('[role="dialog"]')) {
      document.getElementById(SITUATION_ID)?.focus();
    }
  });
  const land = () => {
    landingFrom.current = opportunity;
  };

  const save = async (input: UpdateOpportunityInput) => {
    setSaving(true);
    try {
      await update.mutateAsync({ id, input });
      land();
      setSheet(null);
      return true;
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
      return false;
    } finally {
      setSaving(false);
    }
  };
  const changeStage = async (next: OpportunityStage) => {
    if (await save({ stage: next })) {
      toast.success(`Etapa: ${opportunityStageLabel(kind, next)}`);
    }
    closeSheet();
  };
  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await remove.mutateAsync(id);
      router.replace('/vagas');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível apagar.'));
      setDeleting(false);
      closeSheet();
    }
  };

  // Each button has a key, so that none turns into another one with the focus still on it.
  const close = (
    <ActionButton key="close" busy={saving} onPress={() => setSheet('outcome')}>
      Encerrar
    </ActionButton>
  );
  const needed = outcome
    ? [
        <ActionButton key="reopen" busy={saving} onPress={() => void save({ outcome: null })}>
          Reabrir
        </ActionButton>,
      ]
    : stage === 'TO_DECIDE'
      ? [
          <ActionButton
            key="apply"
            variant="primary"
            busy={saving}
            onPress={() => void save({ stage: 'APPLIED' })}
          >
            {kind === 'JOB' ? 'Me candidatei' : 'Me inscrevi'}
          </ActionButton>,
          <ActionButton
            key="refuse"
            busy={saving}
            onPress={() => void save({ outcome: 'NOT_INTERESTED' })}
          >
            Não me interessa
          </ActionButton>,
        ]
      : kind === 'JOB' && stage !== 'OFFER'
        ? [
            <ActionButton
              key="reply"
              variant="primary"
              busy={saving}
              onPress={() => setSheet('reply')}
            >
              Respondeu
            </ActionButton>,
            close,
          ]
        : [close];

  return (
    <>
      <BackLink href="/vagas">Vagas</BackLink>
      <PageHeader
        title={organization}
        actions={
          <>
            {needed}
            <ActionButton
              icon="edit"
              busy={saving}
              onPress={() => dispatch(panelOpened({ type: OPPORTUNITY_FORM_PANEL }))}
            >
              Editar
            </ActionButton>
            {opportunity.imported ? null : (
              <ActionButton
                variant="danger"
                icon="trash"
                busy={saving}
                onPress={() => setSheet('delete')}
              >
                Apagar
              </ActionButton>
            )}
          </>
        }
      />
      <div className="flex max-w-3xl flex-col gap-8">
        <div className="-mt-4">
          <p className="max-w-[34rem] text-headline font-semibold [overflow-wrap:anywhere]">
            {opportunity.title}
          </p>
          <p
            id={SITUATION_ID}
            tabIndex={-1}
            className="mt-1 text-body text-label-secondary tabular-nums"
          >
            {OPPORTUNITY_KIND_LABEL[kind]} ·{' '}
            {opportunityText(opportunity, timeZone, now) ?? opportunityStageLabel(kind, stage)}
          </p>
          {opportunity.url ? (
            <a
              href={opportunity.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-footnote text-accent-text underline underline-offset-4"
            >
              <span className="[overflow-wrap:anywhere]">Ver em {siteOf(opportunity.url)}</span>
              <Icon name="external" size={14} className="shrink-0" />
              <span className="sr-only"> (abre em outra aba)</span>
            </a>
          ) : null}
        </div>
        <Details
          opportunity={opportunity}
          stageMenu={
            outcome ? null : (
              <Menu label="Trocar etapa" icon="chevron-down">
                {(closeMenu) =>
                  stagesFor(kind).map((option) => (
                    <MenuItem
                      key={option}
                      checked={option === stage}
                      disabled={saving}
                      onSelect={() => {
                        closeMenu();
                        if (option === stage) return;
                        if (option === 'TO_DECIDE') setSheet('back-to-decide');
                        else void changeStage(option);
                      }}
                    >
                      {opportunityStageLabel(kind, option)}
                    </MenuItem>
                  ))
                }
              </Menu>
            )
          }
        />
        {opportunity.summary ? (
          <TextBlock title="Por que a busca indicou">{opportunity.summary}</TextBlock>
        ) : null}
        {opportunity.notes ? <TextBlock title="Anotações">{opportunity.notes}</TextBlock> : null}
      </div>
      <ReplySheet
        opportunity={opportunity}
        open={sheet === 'reply'}
        onClose={closeSheet}
        onSaved={land}
      />
      <Sheet
        open={sheet === 'outcome'}
        onClose={() => {
          if (!saving) closeSheet();
        }}
        title="Como terminou?"
        footer={
          <ActionButton variant="ghost" busy={saving} onPress={closeSheet}>
            Cancelar
          </ActionButton>
        }
      >
        <ul className="flex flex-col gap-2">
          {outcomesFor(kind, stage).map((option) => (
            <li key={option}>
              <ActionButton
                className="w-full"
                busy={saving}
                onPress={() => void save({ outcome: option })}
              >
                {OPPORTUNITY_OUTCOME_TEXT[option]}
              </ActionButton>
            </li>
          ))}
        </ul>
      </Sheet>
      <ConfirmSheet
        open={sheet === 'back-to-decide'}
        title="Voltar para Para decidir?"
        description={
          kind === 'JOB'
            ? 'As datas da candidatura e da última resposta serão apagadas.'
            : 'A data da inscrição será apagada.'
        }
        confirmLabel="Voltar"
        loading={saving}
        onConfirm={() => void changeStage('TO_DECIDE')}
        onCancel={closeSheet}
      />
      <ConfirmSheet
        open={sheet === 'delete'}
        title={`Apagar ${organization}?`}
        description="Não dá para desfazer."
        confirmLabel="Apagar"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={closeSheet}
      />
      <OpportunityFormPanel opportunity={opportunity} />
    </>
  );
}

function ActionButton({
  busy,
  onPress,
  className = '',
  ...props
}: Omit<ButtonProps, 'onClick'> & { busy: boolean; onPress: () => void }) {
  return (
    <Button
      // Not `disabled`: that would drop keyboard focus, and a failure must leave it here.
      aria-disabled={busy || undefined}
      className={`aria-disabled:opacity-50 ${className}`}
      onClick={(event) => {
        // The second half of a double click may fall on what has just taken this place.
        if (!busy && event.detail < 2) onPress();
      }}
      {...props}
    />
  );
}

/** What is known, without the empty fields. */
function Details({ opportunity, stageMenu }: { opportunity: Opportunity; stageMenu: ReactNode }) {
  const { kind, stage, score, eventOn, eventTime } = opportunity;
  const labels = DATE_LABELS[kind];
  const date = (value: string | null) => value && shortDate(value);
  const rows: [string, string | null][] = [
    ['Local', opportunity.place],
    ['Origem', opportunity.source],
    ['Nota', score === null ? null : String(score)],
    [labels.closesOn, date(opportunity.closesOn)],
    [labels.appliedOn, date(opportunity.appliedOn)],
    ['Última resposta', date(opportunity.repliedOn)],
    [
      labels.event,
      hasEvent(opportunity) && eventOn
        ? [shortDate(eventOn), eventTime].filter(Boolean).join(', ')
        : null,
    ],
    ['Encerrada em', date(opportunity.closedOn)],
  ];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-body">
      <dt className="self-center text-label-secondary">Etapa</dt>
      {/* The menu hangs to the left of its button: this width keeps it on the screen. */}
      <dd className="flex min-h-11 max-w-60 items-center justify-between gap-2">
        {opportunityStageLabel(kind, stage)}
        {stageMenu}
      </dd>
      {rows.map(([label, value]) =>
        value ? (
          <div key={label} className="contents">
            <dt className="text-label-secondary">{label}</dt>
            <dd className="tabular-nums [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function TextBlock({ title, children }: { title: string; children: string }) {
  return (
    <section>
      <h2 className="mb-2 font-serif text-title font-semibold">{title}</h2>
      <p className="max-w-[34rem] text-pretty text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
        {children}
      </p>
    </section>
  );
}
