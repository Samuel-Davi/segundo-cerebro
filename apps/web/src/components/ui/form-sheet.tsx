'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './button';
import { Sheet } from './sheet';

interface FormSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** The `id` of the <form> inside, so "Salvar" in the footer submits it. */
  formId: string;
  /** The form is not ready to be saved (still loading what it edits). */
  disabled?: boolean;
  children: (form: FormSheetControls) => ReactNode;
}

export interface FormSheetControls {
  /** Blocks "Salvar" and closing while the request runs, so nothing is saved twice. */
  setSaving: (saving: boolean) => void;
  /** Saved: closes without asking. */
  done: () => void;
}

/** A form in a side sheet: one save at a time, and it asks before throwing away what was typed. */
export function FormSheet({ open, onClose, title, formId, disabled, children }: FormSheetProps) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);

  const close = () => {
    setDirty(false);
    setAsking(false);
    onClose();
  };
  const requestClose = () => {
    if (saving) return;
    if (dirty) setAsking(true);
    else close();
  };
  const keepWriting = () => {
    setAsking(false);
    document.getElementById(formId)?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  };

  return (
    <Sheet
      open={open}
      onClose={requestClose}
      placement="side"
      title={title}
      footer={
        asking ? (
          <>
            <p role="status" className="mr-auto text-body">
              Descartar o que você escreveu?
            </p>
            <Button variant="danger" onClick={close}>
              Descartar
            </Button>
            <Button autoFocus onClick={keepWriting}>
              Continuar escrevendo
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={requestClose} disabled={saving}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              type="submit"
              form={formId}
              disabled={disabled}
              loading={saving}
            >
              Salvar
            </Button>
          </>
        )
      }
    >
      <div onChange={() => setDirty(true)}>{children({ setSaving, done: close })}</div>
    </Sheet>
  );
}

/** Puts the cursor on the first field the last submit refused, wherever the form is scrolled. */
export function useFocusFirstInvalid(errors: Partial<Record<string, string>>) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (Object.values(errors).some(Boolean))
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  return form;
}
