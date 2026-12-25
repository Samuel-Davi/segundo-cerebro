'use client';

import {
  opportunityGroup,
  type Opportunity,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import { useRef, useState, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { useAttentionZone } from '@/features/projects/api';
import { errorMessage } from '@/lib/api-client';
import { OPPORTUNITY_GROUP_LABEL } from '@/lib/labels';
import { useNow } from '@/lib/now';
import { useDraft, useDraftStatus } from '@/lib/store/hooks';
import { draftKey } from '@/lib/store/ui-slice';
import { useUpdateOpportunity } from './api';

const FORM_ID = 'opportunity-reply';

const ANSWERS = [
  { value: 'INTERVIEW', label: 'Entrevista' },
  { value: 'OFFER', label: 'Proposta' },
  { value: 'REJECTED', label: 'Recusada' },
  { value: 'OTHER', label: 'Outra resposta' },
] as const;

interface ReplyValues {
  answer: (typeof ANSWERS)[number]['value'] | '';
  eventOn: string;
  eventTime: string;
}

function toInput({ answer, eventOn, eventTime }: ReplyValues): UpdateOpportunityInput {
  switch (answer) {
    case 'INTERVIEW':
      // `replied` for a second interview, which changes no stage; `null`, not left out, because the
      // date of the first is not the date of this one.
      return {
        replied: true,
        stage: 'INTERVIEW',
        eventOn: eventOn || null,
        eventTime: eventTime || null,
      };
    case 'OFFER':
      return { stage: 'OFFER' };
    case 'REJECTED':
      return { replied: true, outcome: 'REJECTED' };
    default:
      return { replied: true };
  }
}

interface ReplySheetProps {
  opportunity: Opportunity;
  open: boolean;
  onClose: () => void;
  /** Called just before closing. For a list, where the row that opened the sheet may move. */
  onSaved?: () => void;
}

/** What a company answered. */
export function ReplySheet({ opportunity, open, onClose, onSaved }: ReplySheetProps) {
  const key = draftKey(FORM_ID, opportunity.id);
  const draft = useDraftStatus(key);
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={`Resposta de ${opportunity.organization}`}
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
      // The first change is always the answer: the other fields only show up after it.
      disabled={!draft.dirty}
    >
      {(form) => (
        <ReplyFormBody
          key={key}
          opportunity={opportunity}
          form={form}
          draftKey={key}
          onSaved={onSaved}
        />
      )}
    </FormSheet>
  );
}

function ReplyFormBody({
  opportunity,
  form,
  draftKey: key,
  onSaved,
}: {
  opportunity: Opportunity;
  form: FormSheetControls;
  draftKey: string;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const update = useUpdateOpportunity();
  const timeZone = useAttentionZone();
  const now = useNow(timeZone);
  const [values, change] = useDraft<ReplyValues>(key, { answer: '', eventOn: '', eventTime: '' });
  const { answer, eventOn, eventTime } = values;
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<{ eventOn?: string; eventTime?: string }>({});
  const formRef = useFocusFirstInvalid(errors);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (answer === 'INTERVIEW') {
      // What is half typed reads as empty: saving it would lose it without a word.
      if (dateRef.current?.validity.badInput) return setErrors({ eventOn: 'Data inválida' });
      if (timeRef.current?.validity.badInput) return setErrors({ eventTime: 'Hora inválida' });
      if (eventTime && !eventOn) return setErrors({ eventOn: 'Informe a data para usar a hora' });
    }
    form.setSaving(true);
    try {
      const updated = await update.mutateAsync({ id: opportunity.id, input: toInput(values) });
      const group = OPPORTUNITY_GROUP_LABEL[opportunityGroup(updated, timeZone, now)];
      toast.success(`${updated.organization} agora está em ${group}.`);
      onSaved?.();
      form.done();
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar a resposta.'));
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
      <fieldset>
        <legend className="mb-1.5 text-footnote font-medium text-label-secondary">
          O que veio?
        </legend>
        {ANSWERS.map(({ value, label }, index) => (
          <label key={value} className="flex min-h-11 items-center gap-3 text-body">
            <input
              type="radio"
              name="answer"
              className="size-4 shrink-0"
              data-autofocus={index === 0 || undefined}
              checked={answer === value}
              onChange={() => change({ answer: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {answer === 'INTERVIEW' ? (
        <>
          <Input
            ref={dateRef}
            label="Data"
            hint="Opcional."
            type="date"
            value={eventOn}
            onChange={(event) => change({ eventOn: event.target.value })}
            error={errors.eventOn}
          />
          <Input
            ref={timeRef}
            label="Hora"
            hint="Opcional."
            type="time"
            value={eventTime}
            onChange={(event) => change({ eventTime: event.target.value })}
            error={errors.eventTime}
          />
        </>
      ) : null}
    </form>
  );
}
