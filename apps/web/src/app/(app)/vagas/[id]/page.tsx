import type { Metadata } from 'next';
import { OpportunityPage } from '@/features/opportunities/opportunity-page';

export const metadata: Metadata = { title: 'Vaga' };

export default async function OpportunityRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OpportunityPage id={id} />;
}
