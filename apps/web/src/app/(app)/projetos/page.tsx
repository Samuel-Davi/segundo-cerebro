import type { Metadata } from 'next';
import { ProjectsScreen } from '@/features/projects/projects-screen';

export const metadata: Metadata = { title: 'Projetos' };

export default function ProjectsPage() {
  return <ProjectsScreen />;
}
