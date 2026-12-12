import type { Reference } from '@segundo-cerebro/shared';
import { Icon, IconButton } from '@/components/ui';
import { ThemeTags } from '@/features/themes/theme-tags';
import { REFERENCE_KIND_LABEL } from '@/lib/labels';
import { printUrl } from './api';
import { PrintImage } from './print-image';
import { siteOf, titleOf } from './search';

export const referenceRowId = (id: string) => `referencia-${id}`;

interface ReferenceItemProps {
  reference: Reference;
  onEdit: () => void;
  onDelete: () => void;
}

/** One kept link or print: where it is from, the way to open it, why it was kept, its themes. */
export function ReferenceItem({ reference, onEdit, onDelete }: ReferenceItemProps) {
  const title = titleOf(reference);
  const isPrint = reference.kind === 'PRINT';
  const href = isPrint ? printUrl(reference.id) : (reference.url ?? undefined);
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 border-b border-rule py-4 last:border-b-0 sm:flex-nowrap md:px-2">
      <div className="flex min-w-0 basis-full gap-4 sm:basis-auto">
        {isPrint ? (
          // The title next to it is the same link: the image is only a bigger target for the mouse.
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-hidden
            tabIndex={-1}
            className="shrink-0"
          >
            <PrintImage id={reference.id} className="h-20 w-24 object-cover object-top sm:w-32" />
          </a>
        ) : null}
        <div className="min-w-0">
          <p className="text-footnote text-label-secondary [overflow-wrap:anywhere]">
            {REFERENCE_KIND_LABEL[reference.kind]}
            {reference.url ? ' · ' : null}
            {reference.url && isPrint ? (
              <a
                href={reference.url}
                target="_blank"
                rel="noopener noreferrer"
                className="-my-3 inline-flex min-h-11 items-center underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
              >
                {siteOf(reference.url)}
                <span className="sr-only"> (abre em outra aba)</span>
              </a>
            ) : reference.url ? (
              siteOf(reference.url)
            ) : null}
          </p>
          <a
            id={referenceRowId(reference.id)}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="-mt-1 inline-flex min-h-11 max-w-[34rem] items-center gap-2 py-1.5 text-body font-medium underline decoration-rule-strong underline-offset-4 hover:decoration-ink"
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{title}</span>
            <Icon name="external" size={14} className="shrink-0 text-label-secondary" />
            <span className="sr-only"> (abre em outra aba)</span>
          </a>
          {reference.whyKeep ? (
            <p className="max-w-[34rem] text-pretty text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
              {reference.whyKeep}
            </p>
          ) : null}
          <ThemeTags themes={reference.themes} />
        </div>
      </div>
      <div className="-ml-3 flex shrink-0 sm:ml-0">
        <IconButton icon="edit" label={`Editar ${title}`} onClick={onEdit} />
        <IconButton icon="trash" label={`Apagar ${title}`} onClick={onDelete} />
      </div>
    </li>
  );
}
