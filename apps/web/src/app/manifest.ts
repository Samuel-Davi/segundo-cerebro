import type { MetadataRoute } from 'next';

/** What a phone reads to install the app: its icon, and a window of its own, without the browser's bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Segundo Cérebro',
    short_name: 'Cérebro',
    description: 'Aprendizados, jardim digital e portfólio de carreira num só lugar.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // The notebook's paper (--paper, light). Once open, the page's own theme-color takes over.
    background_color: '#f4ede1',
    theme_color: '#f4ede1',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Android only: "Compartilhar → Segundo Cérebro" opens the garden's form (see features/garden/shared.ts).
    share_target: {
      action: '/jardim',
      method: 'get',
      enctype: 'application/x-www-form-urlencoded',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  };
}
