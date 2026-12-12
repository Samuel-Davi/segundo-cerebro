import type { Metadata } from 'next';
import { ProjectPage } from '@/features/projects/project-page';

export const metadata: Metadata = { title: 'Projeto' };

export default async function ProjectRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectPage id={id} />;
}
