'use client';

import {
  createOpportunitySchema,
  localToday,
  OPPORTUNITY_KINDS,
  opportunityGroup,
  updateOpportunitySchema,
  type CreateOpportunityInput,
  type Opportunity,
  type OpportunityKind,
} from '@segundo-cerebro/shared';
import { useState, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  Select,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { useAttentionZone } from '@/features/projects/api';
import { errorMessage, isApiError } from '@/lib/api-client';
import { OPPORTUNITY_GROUP_LABEL, OPPORTUNITY_KIND_LABEL } from '@/lib/labels';
import { useNow } from '@/lib/now';
import {
  useAppDispatch,
  useAppSelector,
  useClosePanelOnLeave,
  useDraft,
  useDraftStatus,
} from '@/lib/store/hooks';
import { draftKey, OPPORTUNITY_FORM_PANEL, panelClosed, selectPanel } from '@/lib/store/ui-slice';
import { useCreateOpportunity, useUpdateOpportunity } from './api';

const FORM_ID = 'opportunity-form';

/** The names of the dates, in the form and on the page. */
export const DATE_LABELS: Record<
  OpportunityKind,
  { closesOn: string; appliedOn: string; event: string }
> = {
  JOB: { closesOn: 'Fim da candidatura', appliedOn: 'Data da candidatura', event: 'Entrevista' },
  EXAM: { closesOn: 'Fim da inscrição', appliedOn: 'Data da inscrição', event: 'Prova' },
};

/** An exam always has its day; a job has an interview only in that stage. */
export const hasEvent = ({ kind, stage }: Pick<Opportunity, 'kind' | 'stage'>) =>
  kind === 'EXAM' || stage === 'INTERVIEW';

/** The sheet that adds one or, with `opportunity`, edits the one on screen. */
export function OpportunityFormPanel({ opportunity }: { opportunity?: Opportunity }) {
  const dispatch = useAppDispatch();
  const panel = useAppSelector(selectPanel);
  const key = draftKey(OPPORTUNITY_FORM_PANEL, opportunity?.id);
  const draft = useDraftStatus(key);
  useClosePanelOnLeave();

  return (
    <FormSheet
      open={panel?.type === OPPORTUNITY_FORM_PANEL}
      onClose={() => dispatch(panelClosed())}
      title={
        opportunity
          ? `Editar ${OPPORTUNITY_KIND_LABEL[opportunity.kind].toLowerCase()}`
          : 'Adicionar vaga ou concurso'
      }
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
    >
      {(form) => (
        <OpportunityFormBody key={key} opportunity={opportunity} form={form} draftKey={key} />
      )}
    </FormSheet>
  );
}

const CHECKED_FIELDS = [
  'organization',
  'title',
  'url',
  'place',
  'source',
  'closesOn',
  'appliedOn',
  'eventOn',
  'eventTime',
  'notes',
] as const;
type CheckedField = (typeof CHECKED_FIELDS)[number];
type FieldErrors = Partial<Record<CheckedField, string>>;

interface OpportunityValues extends Record<CheckedField, string> {
  kind: OpportunityKind;
  /** "Já me candidatei", only when adding. */
  applied: boolean;
}

const valuesOf = (opportunity?: Opportunity): OpportunityValues => ({
  kind: opportunity?.kind ?? 'JOB',
  organization: opportunity?.organization ?? '',
  title: opportunity?.title ?? '',
  url: opportunity?.url ?? '',
  place: opportunity?.place ?? '',
  source: opportunity?.source ?? '',
  applied: false,
  appliedOn: opportunity?.appliedOn ?? '',
  closesOn: opportunity?.closesOn ?? '',
  eventOn: opportunity?.eventOn ?? '',
  eventTime: opportunity?.eventTime ?? '',
  notes: opportunity?.notes ?? '',
});

/** Which of the dates that come and go are on screen: the others are not sent. */
interface Shown {
  appliedOn: boolean;
  event: boolean;
}

const toInput = (from: OpportunityValues, shown: Shown): Record<string, string | null> => ({
  organization: from.organization.trim(),
  title: from.title.trim(),
  url: from.url.trim() || null,
  place: from.place.trim() || null,
  source: from.source.trim() || null,
  closesOn: from.closesOn || null,
  ...(shown.appliedOn && { appliedOn: from.appliedOn }),
  ...(shown.event && { eventOn: from.eventOn || null, eventTime: from.eventTime || null }),
  notes: from.notes.trim() || null,
});

function OpportunityFormBody({
  opportunity,
  form,
  draftKey: key,
}: {
  opportunity?: Opportunity;
  form: FormSheetControls;
  draftKey: string;
}) {
  const toast = useToast();
  const create = useCreateOpportunity();
  const update = useUpdateOpportunity();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);
  const today = localToday(timeZone, now);
  // `opened` goes with the draft: a recovered one is compared with what the person saw back then.
  const [{ opened, ...values }, change] = useDraft(key, {
    ...valuesOf(opportunity),
    opened: valuesOf(opportunity),
  });
  const { kind, applied } = values;
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);

  const shown: Shown = {
    appliedOn: opportunity ? opportunity.appliedOn !== null : applied,
    event: hasEvent(opportunity ?? { kind, stage: 'TO_DECIDE' }),
  };
  const labels = DATE_LABELS[kind];
  const isExam = kind === 'EXAM';

  /** What an edit sends is only what differs from `opened`, so it undoes nothing saved elsewhere. */
  const inputToSend = (): Record<string, unknown> => {
    const input = Object.entries(toInput(values, shown));
    if (opportunity) {
      const before = toInput(opened, shown);
      return Object.fromEntries(input.filter(([field, value]) => value !== before[field]));
    }
    return {
      kind,
      ...Object.fromEntries(input.filter(([, value]) => value !== null)),
      ...(applied && { stage: 'APPLIED' }),
    };
  };

  /** What the schemas cannot tell. */
  const problemsOnScreen = (element: HTMLFormElement, input: Record<string, unknown>) => {
    const problems: FieldErrors = {};
    if (input.appliedOn === '') problems.appliedOn = 'Informe a data';
    if (shown.event && values.eventTime && !values.eventOn) {
      problems.eventOn = 'Informe a data para usar a hora';
    }
    // What is half typed reads as empty: saving it would erase the date without a word.
    for (const field of element.querySelectorAll('input')) {
      const known = CHECKED_FIELDS.find((name) => name === field.name);
      if (known && field.validity.badInput) {
        problems[known] = field.type === 'time' ? 'Hora inválida' : 'Data inválida';
      }
    }
    return problems;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = inputToSend();
    const problems = problemsOnScreen(event.currentTarget, input);
    const valid = Object.keys(problems).length === 0;
    const saved = isExam ? 'Concurso salvo' : 'Vaga salva';
    if (opportunity && valid && Object.keys(input).length === 0) {
      toast.success(saved);
      return form.done();
    }
    const result = (opportunity ? updateOpportunitySchema : createOpportunitySchema).safeParse(
      input,
    );
    if (!result.success || !valid) {
      for (const issue of result.error?.issues ?? []) {
        const field = CHECKED_FIELDS.find((known) => known === issue.path[0]);
        if (field) problems[field] ??= issue.message;
      }
      return setErrors(problems);
    }
    setErrors({});
    form.setSaving(true);
    try {
      if (opportunity) {
        await update.mutateAsync({ id: opportunity.id, input: result.data });
        toast.success(saved);
      } else {
        // Parsed by createOpportunitySchema when not editing.
        const created = await create.mutateAsync(result.data as CreateOpportunityInput);
        const group = OPPORTUNITY_GROUP_LABEL[opportunityGroup(created, timeZone, now)];
        toast.success(`${isExam ? 'Concurso adicionado' : 'Vaga adicionada'} em ${group}.`);
      }
      form.done();
    } catch (error) {
      if (isApiError(error, 'INVALID_DATE')) return setErrors({ appliedOn: error.message });
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    } finally {
      form.setSaving(false);
    }
  };

  /** What every text and date field has in common. */
  const field = (name: CheckedField) => ({
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) => change({ [name]: event.target.value }),
    error: errors[name],
  });

  return (
    <form
      ref={formRef}
      id={FORM_ID}
      onSubmit={submit}
      onChange={() => setErrors({})} // typing answers the error; the next save checks again
      noValidate
      className="flex flex-col gap-4"
    >
      {opportunity ? null : (
        <Select
          label="Tipo"
          data-autofocus
          value={kind}
          onChange={(event) => change({ kind: event.target.value as OpportunityKind })}
        >
          {OPPORTUNITY_KINDS.map((option) => (
            <option key={option} value={option}>
              {OPPORTUNITY_KIND_LABEL[option]}
            </option>
          ))}
        </Select>
      )}
      <Input
        label={isExam ? 'Órgão' : 'Empresa'}
        data-autofocus={opportunity ? true : undefined}
        maxLength={120}
        {...field('organization')}
      />
      <Input label="Cargo" maxLength={200} {...field('title')} />
      <Input
        label="Link"
        hint="Opcional. Ex.: https://exemplo.com/vaga"
        type="url"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={2000}
        {...field('url')}
      />
      <Input
        label="Local"
        hint="Opcional. Ex.: Manaus/AM ou remoto"
        maxLength={120}
        {...field('place')}
      />
      <Input
        label="Origem"
        hint="Opcional. Onde você encontrou."
        maxLength={60}
        {...field('source')}
      />
      {opportunity ? null : (
        <label className="flex min-h-11 items-center gap-3 self-start text-body">
          <input
            type="checkbox"
            className="size-4 shrink-0"
            checked={applied}
            onChange={({ target: { checked } }) =>
              change({ applied: checked, appliedOn: checked ? today : '' })
            }
          />
          {isExam ? 'Já me inscrevi' : 'Já me candidatei'}
        </label>
      )}
      {shown.appliedOn ? (
        <Input label={labels.appliedOn} type="date" max={today} {...field('appliedOn')} />
      ) : null}
      <Input
        label={labels.closesOn}
        hint={`Opcional. O último dia para se ${isExam ? 'inscrever' : 'candidatar'}.`}
        type="date"
        {...field('closesOn')}
      />
      {shown.event ? (
        <>
          <Input
            label={`Data da ${labels.event.toLowerCase()}`}
            hint="Opcional."
            type="date"
            {...field('eventOn')}
          />
          <Input
            label={`Hora da ${labels.event.toLowerCase()}`}
            hint="Opcional."
            type="time"
            {...field('eventTime')}
          />
        </>
      ) : null}
      <Textarea
        label="Anotações"
        hint="Opcional."
        rows={4}
        maxLength={1000}
        className="[overflow-wrap:anywhere]"
        {...field('notes')}
      />
    </form>
  );
}
