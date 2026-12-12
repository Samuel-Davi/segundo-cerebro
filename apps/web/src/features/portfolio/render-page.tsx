import type { Portfolio } from '@segundo-cerebro/shared';
import { PortfolioPage, type PageFonts } from './page';

/** The text of `index.html`. The preview shows it and the download saves it: the same string. */
export async function renderPage(portfolio: Portfolio, fonts: PageFonts | null): Promise<string> {
  // Loaded only here: no other screen turns React into a file.
  const { renderToStaticMarkup } = await import('react-dom/server');
  return `<!doctype html>${renderToStaticMarkup(<PortfolioPage portfolio={portfolio} fonts={fonts} />)}`;
}

const FONT_FILES = {
  inter: new URL('../../app/fonts/inter-latin.woff2', import.meta.url),
  piazzolla: new URL('../../app/fonts/piazzolla-latin.woff2', import.meta.url),
};

export async function loadPageFonts(): Promise<PageFonts> {
  const [inter, piazzolla] = await Promise.all([
    toBase64(FONT_FILES.inter),
    toBase64(FONT_FILES.piazzolla),
  ]);
  return { inter, piazzolla };
}

async function toBase64(url: URL): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Font not loaded: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
