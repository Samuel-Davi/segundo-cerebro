import { ThemeMapSkeleton } from '@/features/garden/theme-map-screen';

/** Shown as soon as the theme is clicked, while the server prepares the page. */
export default function Loading() {
  return <ThemeMapSkeleton />;
}
