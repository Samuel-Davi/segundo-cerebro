import type { Metadata } from 'next';
import { LearningDetail } from '@/features/learnings/learning-detail';

export const metadata: Metadata = { title: 'Aprendizado' };

export default async function LearningPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LearningDetail id={id} />;
}
