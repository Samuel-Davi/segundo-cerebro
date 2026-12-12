import type { Metadata } from 'next';
import { ThemeMapScreen } from '@/features/garden/theme-map-screen';

export const metadata: Metadata = { title: 'Mapa do tema' };

export default async function ThemeMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ThemeMapScreen id={id} />;
}
