import { ProjectPageSkeleton } from '@/features/projects/project-page';

/** Shown as soon as the item is clicked, while the server prepares the page. */
export default function Loading() {
  return <ProjectPageSkeleton />;
}
