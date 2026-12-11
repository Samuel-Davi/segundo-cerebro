import type { Metadata } from 'next';
import { ComingSoon } from '@/features/sections/coming-soon';

export const metadata: Metadata = { title: 'Jardim' };

export default function GardenPage() {
  return (
    <ComingSoon
      title="Jardim"
      description="Guarde links e prints com o porquê de cada um e veja tudo ligado por tema."
    />
  );
}
