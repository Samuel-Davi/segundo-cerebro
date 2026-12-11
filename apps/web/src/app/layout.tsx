import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';

// Inter (SIL OFL): the interface. Variable: one file per subset.
const inter = localFont({
  src: [{ path: './fonts/inter-latin.woff2' }, { path: './fonts/inter-latin-ext.woff2' }],
  weight: '100 900',
  display: 'swap',
  variable: '--font-inter',
});

// Piazzolla (SIL OFL, Huerta Tipográfica): the titles. A compact reading serif made for dense
// text, variable in weight and optical size; fetched from Google Fonts with `impeccable font-fetch`.
const piazzolla = localFont({
  src: [{ path: './fonts/piazzolla-latin.woff2' }, { path: './fonts/piazzolla-latin-ext.woff2' }],
  weight: '100 900',
  display: 'swap',
  variable: '--font-piazzolla',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});

export const metadata: Metadata = {
  title: { default: 'Segundo Cérebro', template: '%s · Segundo Cérebro' },
  description: 'Aprendizados, jardim digital e portfólio de carreira num só lugar.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    // The notebook's paper (--paper) in each theme.
    { media: '(prefers-color-scheme: light)', color: '#f4ede1' },
    { media: '(prefers-color-scheme: dark)', color: '#1d1712' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-theme is set by /theme.js before hydration, so React must not complain about it.
    <html
      lang="pt-BR"
      className={`${inter.variable} ${piazzolla.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Script src="/theme.js" strategy="beforeInteractive" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
