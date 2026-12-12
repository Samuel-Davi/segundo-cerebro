import { LearningDetailSkeleton } from '@/features/learnings/learning-detail';

/** Shown as soon as the item is clicked, while the server prepares the page. */
export default function Loading() {
  return <LearningDetailSkeleton />;
}
