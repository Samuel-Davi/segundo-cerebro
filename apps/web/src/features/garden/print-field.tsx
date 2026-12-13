'use client';

import { PRINT_MIME_TYPES } from '@segundo-cerebro/shared';
import { useEffect, useId, useRef } from 'react';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/cn';

/** Chosen files; bigger than what is sent, because they are shrunk first (`shrinkImage`). */
const CHOSEN_MAX_BYTES = 30 * 1024 * 1024;

/** Why a file cannot be a print, or `null` when it can. The API checks again, by the bytes. */
export function printProblem(file: File): string | null {
  if (!PRINT_MIME_TYPES.some((type) => type === file.type))
    return 'Escolha uma imagem PNG, JPEG ou WebP';
  return file.size > CHOSEN_MAX_BYTES ? 'A imagem passa de 30 MB' : null;
}

/** The first image of a paste or a drop. */
export const imageIn = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].find((file) => file.type.startsWith('image/'));

interface PrintFieldProps {
  image: File | null;
  onChoose: (file: File) => void;
  error?: string;
  /** A recovered draft keeps the words, not the file. */
  lostName?: string;
}

/** Picks the image of a print: choosing, dropping, or pasting (the form listens to the paste). */
export function PrintField({ image, onChoose, error, lostName }: PrintFieldProps) {
  const id = useId();
  const hint = lostName
    ? `“${lostName}” não fica no rascunho. Escolha a imagem de novo.`
    : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-footnote font-medium text-label-secondary">Imagem</span>
      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = imageIn(event.dataTransfer);
          if (file) onChoose(file);
        }}
        className={cn(
          'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-control border border-dashed bg-canvas p-3 text-center hover:border-label-secondary',
          'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]',
          error ? 'border-danger' : 'border-rule-strong',
        )}
      >
        <input
          type="file"
          accept={PRINT_MIME_TYPES.join(',')}
          className="sr-only"
          data-autofocus
          aria-label="Imagem"
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ''; // the same file can be chosen again
            if (file) onChoose(file);
          }}
        />
        {image ? <Preview file={image} /> : null}
        <span className="inline-flex items-center gap-2 text-body font-medium">
          <Icon name="image" size={18} />
          {image ? 'Trocar imagem' : 'Escolher imagem'}
        </span>
        {image ? null : (
          <span className="text-footnote text-label-secondary">
            <span className="hidden md:inline">Ou cole com Ctrl+V. </span>
            PNG, JPEG ou WebP, até 30 MB.
          </span>
        )}
      </label>
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-footnote text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="text-footnote text-label-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Preview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a file still on this device
    <img ref={ref} alt="Prévia do print" className="max-h-56 max-w-full rounded-control" />
  );
}
