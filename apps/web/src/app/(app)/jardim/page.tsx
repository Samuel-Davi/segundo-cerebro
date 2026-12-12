import type { Metadata } from 'next';
import { GardenScreen } from '@/features/garden/garden-screen';

export const metadata: Metadata = { title: 'Jardim' };

export default function GardenPage() {
  return <GardenScreen />;
}
