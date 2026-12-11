import type { Metadata } from 'next';
import { ComingSoon } from '@/features/sections/coming-soon';

export const metadata: Metadata = { title: 'Projetos' };

// Temporary: Task 5 replaces this with the projects list and each project's page.
export default function ProjectsPage() {
  return (
    <ComingSoon
      title="Projetos"
      description="Cada projeto terá uma página com o que você quer aplicar nele e os carimbos do que já aplicou."
    />
  );
}
