import type { Metadata } from 'next';
import { PreviewScreen } from '@/features/portfolio/preview-screen';

export const metadata: Metadata = { title: 'Prévia do portfólio' };

export default function PortfolioPreviewPage() {
  return <PreviewScreen />;
}
