'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema, PASSWORD_MIN_LENGTH } from '@segundo-cerebro/shared';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Input, useToast } from '@/components/ui';
import { errorMessage, isApiError } from '@/lib/api-client';
import { useChangePassword } from './api';
import { Section } from './section';

/** Typed twice: a typo in a hidden field would lock the person out. */
const schema = changePasswordSchema
  .safeExtend({ confirmation: z.string() })
  .refine((input) => input.confirmation === input.newPassword, {
    path: ['confirmation'],
    message: 'As duas senhas estão diferentes',
  });
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = { currentPassword: '', newPassword: '', confirmation: '' };

export function PasswordSection({ email }: { email: string }) {
  const change = useChangePassword();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  const onSubmit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await change.mutateAsync({ currentPassword, newPassword });
      reset(EMPTY);
      toast.success('Senha trocada');
    } catch (error) {
      if (isApiError(error, 'WRONG_PASSWORD')) {
        setError('currentPassword', { message: error.message }, { shouldFocus: true });
      } else toast.error(errorMessage(error, 'Não foi possível trocar a senha.'));
    }
  });

  return (
    <Section title="Senha">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {/* Tells password managers which account the new password belongs to. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <Input
          label="Senha atual"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Input
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres, com letras e números.`}
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label="Repita a nova senha"
          type="password"
          autoComplete="new-password"
          error={errors.confirmation?.message}
          {...register('confirmation')}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-footnote text-label-secondary">
            Os outros aparelhos vão precisar entrar de novo.
          </p>
          <Button variant="primary" type="submit" loading={change.isPending}>
            Trocar senha
          </Button>
        </div>
      </form>
    </Section>
  );
}
