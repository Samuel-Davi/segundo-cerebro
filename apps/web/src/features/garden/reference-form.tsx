'use client';

import {
  completeUrl,
  createReferenceSchema,
  REFERENCE_KINDS,
  updateReferenceSchema,
  type CreateReferenceInput,
  type Reference,
  type ReferenceKind,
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
import { useThemes } from '@/features/themes/api';
import { stillThere, ThemePicker, type ThemeChoice } from '@/features/themes/theme-picker';
import { errorMessage } from '@/lib/api-client';
import { REFERENCE_KIND_LABEL } from '@/lib/labels';
import {
  useAppDispatch,
  useAppSelector,
  useClosePanelOnLeave,
  useDraft,
  useDraftStatus,
} from '@/lib/store/hooks';
import { draftKey, panelClosed, REFERENCE_FORM_PANEL, selectPanel } from '@/lib/store/ui-slice';
import { useCreateReference, useUpdateReference } from './api';

const FORM_ID = 'reference-form';

/** Keeps a new link, or edits the one the panel names. */
export function ReferenceFormPanel({ references }: { references: Reference[] }) {
  const dispatch = useAppDispatch();
  const panel = useAppSelector(selectPanel);
  const editing =
    panel?.type === REFERENCE_FORM_PANEL && panel.id
      ? references.find((reference) => reference.id === panel.id)
      : undefined;
  // An edit whose reference is gone has nothing to show.
  const open = panel?.type === REFERENCE_FORM_PANEL && (!panel.id || Boolean(editing));
  const key = draftKey(REFERENCE_FORM_PANEL, editing?.id);
  const draft = useDraftStatus(key);
  useClosePanelOnLeave();

  return (
    <FormSheet
      open={open}
      onClose={() => dispatch(panelClosed())}
      title={editing ? 'Editar referência' : 'Guardar referência'}
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
    >
      {(form) => <ReferenceFormBody reference={editing} form={form} draftKey={key} />}
    </FormSheet>
  );
}

interface ReferenceDraft extends ThemeChoice {
  url: string;
  kind: ReferenceKind;
  title: string;
  whyKeep: string;
}

type FieldErrors = Partial<Record<'url' | 'title' | 'whyKeep', string>>;

function ReferenceFormBody({
  reference,
  form,
  draftKey: key,
}: {
  reference?: Reference;
  form: FormSheetControls;
  draftKey: string;
}) {
  const toast = useToast();
  const themes = useThemes();
  const create = useCreateReference();
  const update = useUpdateReference();
  const [values, change] = useDraft<ReferenceDraft>(key, {
    url: reference?.url ?? '',
    kind: reference?.kind ?? 'ARTICLE',
    title: reference?.title ?? '',
    whyKeep: reference?.whyKeep ?? '',
    themeIds: reference?.themes.map((theme) => theme.id) ?? [],
    newTheme: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const url = completeUrl(values.url);
    const title = values.title.trim();
    const whyKeep = values.whyKeep.trim();
    const { kind } = values;
    const themeIds = stillThere(values.themeIds, themes.data);
    const result = reference
      ? updateReferenceSchema.safeParse({
          url,
          kind,
          title: title || null,
          whyKeep: whyKeep || null,
          themeIds,
        })
      : createReferenceSchema.safeParse({
          url,
          kind,
          ...(title && { title }),
          ...(whyKeep && { whyKeep }),
          ...(themeIds.length > 0 && { themeIds }),
        });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (field === 'url') next.url ??= url ? issue.message : 'Cole o link';
        if (field === 'title' || field === 'whyKeep') next[field] ??= issue.message;
        if (field === 'themeIds') toast.error('Escolha até 10 temas.');
      }
      return setErrors(next);
    }
    setErrors({});
    form.setSaving(true);
    try {
      if (reference) await update.mutateAsync({ id: reference.id, input: result.data });
      else await create.mutateAsync(result.data as CreateReferenceInput); // parsed by createReferenceSchema when not editing
      toast.success(reference ? 'Referência salva' : 'Referência guardada');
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
      <Input
        label="Link"
        data-autofocus
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={2000}
        value={values.url}
        onChange={(event) => change({ url: event.target.value })}
        error={errors.url}
      />
      <Textarea
        label="Por que guardei"
        hint="O que você quer lembrar quando voltar aqui."
        rows={3}
        maxLength={500}
        value={values.whyKeep}
        onChange={(event) => change({ whyKeep: event.target.value })}
        error={errors.whyKeep}
        className="[overflow-wrap:anywhere]"
      />
      <Input
        label="Título"
        hint="Sem título, a lista mostra o endereço."
        maxLength={200}
        value={values.title}
        onChange={(event) => change({ title: event.target.value })}
        error={errors.title}
      />
      <Select
        label="Tipo"
        value={values.kind}
        onChange={(event) => change({ kind: event.target.value as ReferenceKind })}
      >
        {REFERENCE_KINDS.map((option) => (
          <option key={option} value={option}>
            {REFERENCE_KIND_LABEL[option]}
          </option>
        ))}
      </Select>
      <ThemePicker value={values} onChange={change} />
    </form>
  );
}
