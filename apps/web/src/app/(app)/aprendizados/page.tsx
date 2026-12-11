import type { Metadata } from 'next';
import { ComingSoon } from '@/features/sections/coming-soon';

export const metadata: Metadata = { title: 'Aprendizados' };

export default function LearningsPage() {
  return (
    <ComingSoon
      title="Aprendizados"
      description="Registre o que aprendeu, a fonte e como aplicar. Uma revisão por semana mostra o que ainda falta pôr em prática."
    />
  );
}
