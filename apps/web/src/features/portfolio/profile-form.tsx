'use client';

import { updatePortfolioSchema, type Portfolio } from '@segundo-cerebro/shared';
import { useState, type FormEvent } from 'react';
import {
  FormSheet,
  Input,
  Textarea,
  useFocusFirstInvalid,
  useToast,
  type FormSheetControls,
} from '@/components/ui';
import { useMe } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-client';
import { useAppDispatch, useAppSelector, useDraft, useDraftStatus } from '@/lib/store/hooks';
import { draftKey, panelClosed, PORTFOLIO_PROFILE_PANEL, selectPanel } from '@/lib/store/ui-slice';
import { useUpdatePortfolio } from './api';

const FORM_ID = 'portfolio-profile-form';
const KEY = draftKey(PORTFOLIO_PROFILE_PANEL);
const FIELDS = [
  'displayName',
  'headline',
  'about',
  'email',
  'linkedinUrl',
  'githubUrl',
  'resumeUrl',
] as const;
type Field = (typeof FIELDS)[number];

export function ProfileFormPanel({ portfolio }: { portfolio: Portfolio }) {
  const dispatch = useAppDispatch();
  const open = useAppSelector(selectPanel)?.type === PORTFOLIO_PROFILE_PANEL;
  const draft = useDraftStatus(KEY);
  return (
    <FormSheet
      open={open}
      onClose={() => dispatch(panelClosed())}
      title="Apresentação"
      formId={FORM_ID}
      dirty={draft.dirty}
      onDrop={draft.drop}
    >
      {(form) => <ProfileFormBody portfolio={portfolio} form={form} />}
    </FormSheet>
  );
}

function ProfileFormBody({ portfolio, form }: { portfolio: Portfolio; form: FormSheetControls }) {
  const toast = useToast();
  const me = useMe();
  const update = useUpdatePortfolio();
  const [values, change] = useDraft<Record<Field, string>>(KEY, {
    // The account's name is a start to look at and change; its e-mail is never offered.
    displayName: portfolio.displayName ?? me.data?.name ?? '',
    headline: portfolio.headline ?? '',
    about: portfolio.about ?? '',
    email: portfolio.email ?? '',
    linkedinUrl: portfolio.linkedinUrl ?? '',
    githubUrl: portfolio.githubUrl ?? '',
    resumeUrl: portfolio.resumeUrl ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const formRef = useFocusFirstInvalid(errors);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = updatePortfolioSchema.safeParse(
      Object.fromEntries(FIELDS.map((field) => [field, values[field].trim() || null])),
    );
    if (!result.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of result.error.issues) {
        const field = FIELDS.find((name) => name === issue.path[0]);
        if (field) next[field] ??= issue.message;
      }
      return setErrors(next);
    }
    form.setSaving(true);
    try {
      await update.mutateAsync(result.data);
      toast.success('Apresentação salva');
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
  const link = { type: 'url', autoCapitalize: 'none', spellCheck: false, maxLength: 300 } as const;

  return (
    <form
      ref={formRef}
      id={FORM_ID}
      onSubmit={submit}
      onChange={() => setErrors({})} // typing answers the error; the next save checks again
      noValidate
      className="flex flex-col gap-4"
    >
      <p className="text-footnote text-label-secondary">
        O que você escrever aqui fica público quando a página for publicada. Campo vazio não
        aparece.
      </p>
      <Input label="Nome" data-autofocus maxLength={80} {...bind('displayName')} />
      <Textarea
        label="Frase de apresentação"
        hint="O que você faz e o que procura. É a primeira coisa que o recrutador lê."
        rows={2}
        maxLength={160}
        {...bind('headline')}
      />
      <Textarea label="Sobre você" rows={5} maxLength={1200} {...bind('about')} />
      <Input
        label="E-mail para contato"
        hint="Recebe o botão “Falar comigo”. Sem ele, o botão abre o LinkedIn."
        type="email"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        {...bind('email')}
      />
      <Input
        label="LinkedIn"
        hint="Ex.: https://www.linkedin.com/in/voce"
        {...link}
        {...bind('linkedinUrl')}
      />
      <Input label="GitHub" hint="Ex.: https://github.com/voce" {...link} {...bind('githubUrl')} />
      <Input
        label="Link do currículo"
        hint="Confira antes se o arquivo mostra telefone ou endereço."
        {...link}
        {...bind('resumeUrl')}
      />
    </form>
  );
}
