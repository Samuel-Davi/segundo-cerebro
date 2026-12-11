import type { Metadata } from 'next';
import { ComingSoon } from '@/features/sections/coming-soon';

export const metadata: Metadata = { title: 'Portfólio' };

export default function PortfolioPage() {
  return (
    <ComingSoon
      title="Portfólio"
      description="Junte entregas, resultados, palestras e feedbacks do ano, por mês e por tipo."
    />
  );
}
