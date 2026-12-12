import { LoadingRegion, Skeleton } from '@/components/ui/feedback';
import { BackLink } from './app-shell';

interface DetailSkeletonProps {
  label: string;
  back: { href: string; label: string };
}

/**
 * Stand-in for a learning or project page: the route's `loading.tsx` shows it on click, and the
 * screen keeps the same one while its data arrives, so the two waits read as one.
 */
export function DetailSkeleton({ label, back }: DetailSkeletonProps) {
  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <LoadingRegion label={label}>
        <Skeleton className="mb-8 h-10 w-full max-w-md" />
        <div className="flex max-w-[34rem] flex-col gap-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4" />
          <Skeleton className="h-4" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-6 h-5 w-40" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      </LoadingRegion>
    </>
  );
}
