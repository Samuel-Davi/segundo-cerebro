import type { Learning } from '@segundo-cerebro/shared';
import Link from 'next/link';
import { CatalogNumber } from '@/components/ui/catalog-number';
import { Stamp } from '@/components/ui/stamp';
import { ThemeDot } from '@/features/themes/theme-dot';
import { LINK_STATUS_LABEL, SOURCE_KIND_LABEL } from '@/lib/labels';

export function sourceLine(learning: Pick<Learning, 'sourceKind' | 'sourceTitle'>): string {
  const kind = SOURCE_KIND_LABEL[learning.sourceKind];
  return learning.sourceTitle ? `${kind} · ${learning.sourceTitle}` : kind;
}

/** One entry of the catalogue: number, source, idea, themes, and what each project did with it. */
export function LearningItem({ learning }: { learning: Learning }) {
  return (
    <li className="border-b border-rule last:border-b-0">
      <Link
        href={`/aprendizados/${learning.id}`}
        className="grid gap-x-6 gap-y-3 py-4 hover:bg-fill md:grid-cols-[5rem_minmax(0,1fr)_auto] md:px-2"
      >
        <CatalogNumber value={learning.number} className="text-footnote text-label-secondary" />
        <div className="min-w-0">
          <p className="text-footnote text-label-secondary [overflow-wrap:anywhere]">
            {sourceLine(learning)}
          </p>
          <p className="mt-0.5 text-body [overflow-wrap:anywhere] line-clamp-3">{learning.idea}</p>
          {learning.themes.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {learning.themes.map((theme) => (
                <li
                  key={theme.id}
                  className="inline-flex items-center gap-1.5 text-caption text-label-secondary"
                >
                  <ThemeDot color={theme.color} />
                  {theme.name}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {learning.projects.length > 0 ? (
          <ul className="flex flex-wrap items-start gap-3 md:max-w-64 md:justify-end">
            {learning.projects.map((link) => (
              <li key={link.projectId} className="flex flex-col items-start gap-1 md:items-end">
                {link.status === 'APPLIED' && link.appliedAt ? (
                  <Stamp date={link.appliedAt} project={link.projectName} size="sm" />
                ) : (
                  <span className="inline-flex h-7 items-center rounded-full border border-dashed border-rule-strong px-3 text-caption text-label-secondary">
                    {LINK_STATUS_LABEL.PLANNED}
                  </span>
                )}
                <span className="text-caption text-label-secondary [overflow-wrap:anywhere]">
                  {link.projectName}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Link>
    </li>
  );
}
