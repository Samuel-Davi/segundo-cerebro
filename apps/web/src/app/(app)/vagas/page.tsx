import type { Metadata } from 'next';
import { OpportunitiesScreen } from '@/features/opportunities/opportunities-screen';

export const metadata: Metadata = { title: 'Vagas' };

export default function OpportunitiesPage() {
  return <OpportunitiesScreen />;
}
