'use client';

import {
  PRINT_MAX_BYTES,
  completeUrl,
  createPrintSchema,
  createReferenceSchema,
  LINK_KINDS,
  updateReferenceSchema,
  type CreatePrintInput,
  type CreateReferenceInput,
  type LinkKind,
  type Reference,
  type ReferenceSuggestion,
} from '@segundo-cerebro/shared';
import { useEffect, useState, type ClipboardEvent, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  SegmentedControl,
  Select,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { useThemes } from '@/features/themes/api';
import { stillThere, ThemePicker } from '@/features/themes/theme-picker';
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
import { useCreatePrint, useCreateReference, useUpdateReference } from './api';
import { imageIn, PrintField, printProblem } from './print-field';
import { shrinkImage } from './shrink-image';
import { PrintImage } from './print-image';
import { newReferenceDraft, type ReferenceDraft } from './reference-draft';
import { Suggestion } from './suggestion';
import { useLinkTitle } from './use-link-title';

const FORM_ID = 'reference-form';

/** Keeps a new link or print, or edits the one the panel names. */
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
      recoveredNotice={panel?.shared ? 'Compartilhado de outro app.' : undefined}
      onDrop={draft.drop}
    >
      {(form) => <ReferenceFormBody reference={editing} form={form} draftKey={key} />}
    </FormSheet>
  );
}

const WHAT = [
  { value: 'link', label: 'Link' },
  { value: 'print', label: 'Print' },
] as const;

const TITLE_HINT = {
  idle: 'Em branco, vale o título da página.',
  looking: 'Buscando o título da página…',
  found: 'Veio da página. Você pode mudar.',
  missing: 'A página não informou o título. Sem ele, a lista mostra o endereço.',
};

type FieldErrors = Partial<Record<'image' | 'url' | 'title' | 'whyKeep', string>>;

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
  const createPrint = useCreatePrint();
  const update = useUpdateReference();
  const [image, setImage] = useState<File | null>(null);
  const [values, change] = useDraft<ReferenceDraft>(key, {
    ...newReferenceDraft,
    ...(reference && {
      what: reference.kind === 'PRINT' ? 'print' : 'link',
      url: reference.url ?? '',
      kind: reference.kind === 'PRINT' ? 'ARTICLE' : reference.kind,
      title: reference.title ?? '',
      whyKeep: reference.whyKeep ?? '',
      themeIds: reference.themes.map((theme) => theme.id),
    }),
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const formRef = useFocusFirstInvalid(errors);
  const isPrint = values.what === 'print';

  const linkTitle = useLinkTitle(reference?.url ?? '', (title, previous) => {
    if (title || previous)
      change((current) => (current.title.trim() && current.title !== previous ? {} : { title }));
  });
  /** A title the person wrote is theirs: nothing to look for, nothing to say about it. */
  const ownTitle = Boolean(values.title.trim()) && values.title !== linkTitle.found;

  // A link shared from another app is already there when the form opens: nobody pastes it.
  useEffect(() => {
    if (!isPrint && values.url && !values.title.trim()) linkTitle.look(values.url);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only what the form opened with
  }, []);

  const chooseImage = (file: File) => {
    const problem = printProblem(file);
    if (problem) return setErrors({ image: problem });
    setErrors({});
    setImage(file);
    change({ what: 'print', imageName: file.name });
  };
  const paste = (event: ClipboardEvent) => {
    const file = reference ? undefined : imageIn(event.clipboardData);
    if (!file) return;
    event.preventDefault();
    chooseImage(file);
  };

  const applySuggestion = (suggestion: ReferenceSuggestion): string => {
    const { kind, newTheme } = suggestion;
    const suggested = (themes.data ?? []).filter((theme) => suggestion.themeIds.includes(theme.id));
    change((current) => ({
      ...(!isPrint && { kind }),
      themeIds: [...new Set([...current.themeIds, ...suggested.map((theme) => theme.id)])],
      ...(newTheme && !current.newTheme.trim() && { newTheme }),
    }));
    const parts = [
      ...(isPrint ? [] : [REFERENCE_KIND_LABEL[kind]]),
      ...suggested.map((theme) => theme.name),
    ];
    if (newTheme)
      return `${parts.length ? `Sugestão: ${parts.join(', ')}. ` : ''}Nenhum tema seu combina; “${newTheme}” pode ser um novo.`;
    return parts.length
      ? `Sugestão: ${parts.join(', ')}. Confira antes de salvar.`
      : 'Nenhum tema combina.';
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const url = completeUrl(values.url);
    const title = values.title.trim();
    const whyKeep = values.whyKeep.trim();
    const { kind } = values;
    const themeIds = stillThere(values.themeIds, themes.data);
    const words = {
      ...(url && { url }),
      ...(title && { title }),
      ...(whyKeep && { whyKeep }),
      ...(themeIds.length > 0 && { themeIds }),
    };
    const result = reference
      ? updateReferenceSchema.safeParse({
          url: isPrint ? url || null : url,
          ...(!isPrint && { kind }),
          title: title || null,
          whyKeep: whyKeep || null,
          themeIds,
        })
      : isPrint
        ? createPrintSchema.safeParse(words)
        : createReferenceSchema.safeParse({ ...words, kind });
    if (!reference && isPrint && !image) return setErrors({ image: 'Escolha a imagem' });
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
      const found = title || isPrint ? null : await linkTitle.waitFor(url);
      const input = { ...result.data, ...(found && { title: found }) };
      if (reference) await update.mutateAsync({ id: reference.id, input });
      else if (isPrint && image) {
        const small = await shrinkImage(image).catch(() => null);
        if (!small) return setErrors({ image: 'Não consegui abrir essa imagem. Escolha outra.' });
        if (small.size > PRINT_MAX_BYTES)
          return setErrors({ image: 'A imagem é grande demais. Escolha uma menor.' });
        await createPrint.mutateAsync({ image: small, input: result.data as CreatePrintInput });
      } else await create.mutateAsync(input as CreateReferenceInput); // parsed by createReferenceSchema above
      toast.success(
        reference ? 'Referência salva' : isPrint ? 'Print guardado' : 'Referência guardada',
      );
      form.done();
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    } finally {
      form.setSaving(false);
    }
  };

  const link = (
    <Input
      label={isPrint ? 'Link de onde veio' : 'Link'}
      hint={isPrint ? 'Opcional.' : undefined}
      data-autofocus={isPrint && !reference ? undefined : true}
      inputMode="url"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      maxLength={2000}
      value={values.url}
      onChange={(event) => {
        change({ url: event.target.value });
        const { inputType } = event.nativeEvent as InputEvent;
        if (!isPrint && !ownTitle && inputType === 'insertFromPaste')
          linkTitle.look(event.target.value);
      }}
      onBlur={() => {
        if (!isPrint && !ownTitle) linkTitle.look(values.url);
      }}
      error={errors.url}
    />
  );

  return (
    <form
      ref={formRef}
      id={FORM_ID}
      onSubmit={submit}
      onChange={() => setErrors({})} // typing answers the error; the next save checks again
      onPaste={paste}
      noValidate
      className="flex flex-col gap-4"
    >
      {reference ? null : (
        <SegmentedControl
          label="O que guardar"
          options={WHAT}
          value={values.what}
          onChange={(what) => {
            setErrors({});
            change({ what });
          }}
          className="self-start"
        />
      )}
      {!isPrint ? null : reference ? (
        <PrintImage id={reference.id} className="max-h-56 max-w-full self-start" />
      ) : (
        <PrintField
          image={image}
          onChoose={chooseImage}
          error={errors.image}
          lostName={image ? undefined : values.imageName || undefined}
        />
      )}
      {isPrint ? null : link}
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
        hint={
          isPrint
            ? 'Ajuda a achar o print na busca.'
            : ownTitle
              ? undefined
              : TITLE_HINT[linkTitle.status]
        }
        maxLength={200}
        value={values.title}
        onChange={(event) => change({ title: event.target.value })}
        error={errors.title}
      />
      {isPrint ? link : null}
      <Suggestion
        isPrint={isPrint}
        read={() => ({
          ...(values.url.trim() && { url: completeUrl(values.url) }),
          ...(values.title.trim() && { title: values.title }),
          ...(values.whyKeep.trim() && { whyKeep: values.whyKeep }),
        })}
        onSuggestion={applySuggestion}
      />
      {isPrint ? null : (
        <Select
          label="Tipo"
          value={values.kind}
          onChange={(event) => change({ kind: event.target.value as LinkKind })}
        >
          {LINK_KINDS.map((option) => (
            <option key={option} value={option}>
              {REFERENCE_KIND_LABEL[option]}
            </option>
          ))}
        </Select>
      )}
      <ThemePicker value={values} onChange={change} />
    </form>
  );
}
