import type { Metadata } from 'next';
import { MapScreen } from '@/features/garden/map-screen';

export const metadata: Metadata = { title: 'Mapa do jardim' };

export default function GardenMapPage() {
  return <MapScreen />;
}
