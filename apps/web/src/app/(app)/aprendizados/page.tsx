import type { Metadata } from 'next';
import { LearningsScreen } from '@/features/learnings/learnings-screen';

export const metadata: Metadata = { title: 'Aprendizados' };

export default function LearningsPage() {
  return <LearningsScreen />;
}
