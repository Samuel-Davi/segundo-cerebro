import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/feedback';

/** A section that exists in the navigation but has nothing in it yet. */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="flex max-w-2xl flex-col items-center gap-4 rounded-card bg-surface px-6 py-14 text-center shadow-card">
        <Badge tone="purple">Em breve</Badge>
        <p className="max-w-sm text-body text-label-secondary">{description}</p>
      </div>
    </>
  );
}
