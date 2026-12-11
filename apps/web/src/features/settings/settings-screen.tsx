'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { updateMeSchema, type User } from '@segundo-cerebro/shared';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { PageHeader } from '@/components/shell/app-shell';
import { ThemeSwitch } from '@/components/shell/theme-switch';
import {
  Button,
  ErrorState,
  Input,
  LoadingRegion,
  Select,
  Skeleton,
  useToast,
} from '@/components/ui';
import { useLogout, useMe } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-client';
import { useUpdateMe } from './api';

const TIMEZONES = [
  ['America/Manaus', 'Manaus (UTC−4)'],
  ['America/Sao_Paulo', 'Brasília / São Paulo (UTC−3)'],
  ['America/Belem', 'Belém (UTC−3)'],
  ['America/Fortaleza', 'Fortaleza (UTC−3)'],
  ['America/Recife', 'Recife (UTC−3)'],
  ['America/Cuiaba', 'Cuiabá (UTC−4)'],
  ['America/Porto_Velho', 'Porto Velho (UTC−4)'],
  ['America/Boa_Vista', 'Boa Vista (UTC−4)'],
  ['America/Rio_Branco', 'Rio Branco (UTC−5)'],
  ['America/Noronha', 'Fernando de Noronha (UTC−2)'],
] as const;

/** Select value that reveals the free field; not a zone name. */
const OTHER = 'other';
const isListed = (zone: string) => TIMEZONES.some(([listed]) => listed === zone);

const schema = updateMeSchema.required();

export function SettingsScreen() {
  const me = useMe();
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex max-w-2xl flex-col gap-4">
        {me.data ? (
          <ProfileForm user={me.data} />
        ) : me.isError ? (
          <ErrorState message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
        ) : (
          <LoadingRegion label="Carregando seus dados">
            <Skeleton className="h-64 rounded-card" />
          </LoadingRegion>
        )}
        <Section title="Aparência">
          <ThemeSwitch className="max-w-xs" />
        </Section>
        <LogoutSection />
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card bg-surface p-5 shadow-card">
      <h2 className="mb-4 font-serif text-title font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function ProfileForm({ user }: { user: User }) {
  const update = useUpdateMe();
  const toast = useToast();
  const [custom, setCustom] = useState(() => !isListed(user.timezone));
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, timezone: user.timezone },
  });
  const timezone = useWatch({ control, name: 'timezone' });

  const onSubmit = handleSubmit(async (input) => {
    try {
      const saved = await update.mutateAsync(input);
      reset({ name: saved.name, timezone: saved.timezone });
      toast.success('Ajustes salvos');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível salvar.'));
    }
  });

  return (
    <Section title="Perfil">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Input
          label="Nome"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Select
          label="Fuso horário"
          value={custom ? OTHER : timezone}
          onChange={(event) => {
            const other = event.target.value === OTHER;
            setCustom(other);
            if (!other) {
              setValue('timezone', event.target.value, { shouldDirty: true, shouldValidate: true });
            }
          }}
        >
          {TIMEZONES.map(([zone, label]) => (
            <option key={zone} value={zone}>
              {label}
            </option>
          ))}
          <option value={OTHER}>Outro fuso…</option>
        </Select>
        {custom ? (
          <Input
            label="Nome do fuso"
            hint="Nome IANA, como Europe/Lisbon."
            autoCapitalize="none"
            spellCheck={false}
            error={errors.timezone?.message}
            {...register('timezone')}
          />
        ) : null}
        <div className="flex items-center justify-end gap-3">
          {isDirty ? (
            <span className="text-footnote text-label-secondary">Alterações não salvas</span>
          ) : null}
          <Button variant="primary" type="submit" loading={update.isPending} disabled={!isDirty}>
            Salvar
          </Button>
        </div>
      </form>
    </Section>
  );
}

function LogoutSection() {
  const logout = useLogout();
  return (
    <Section title="Conta">
      <Button
        variant="danger"
        icon="logout"
        loading={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Sair
      </Button>
    </Section>
  );
}
