export interface PageInfo {
  title: string | null;
  description: string | null;
}

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 500;

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  laquo: '«',
  raquo: '»',
  middot: '·',
  bull: '•',
  ordf: 'ª',
  ordm: 'º',
  copy: '©',
  reg: '®',
  trade: '™',
};
const ACCENTS: Record<string, string> = {
  grave: '\u0300',
  acute: '\u0301',
  circ: '\u0302',
  tilde: '\u0303',
  uml: '\u0308',
  cedil: '\u0327',
};

/** The entities titles really use; accented letters are built ("&ccedil;" = c + cedilla). */
function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (dec || hex) {
      const code = dec ? Number(dec) : parseInt(hex as string, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    const accented = /^([a-z])(grave|acute|circ|tilde|uml|cedil)$/i.exec(name as string);
    if (accented) return `${accented[1]}${ACCENTS[accented[2] ?? ''] ?? ''}`.normalize('NFC');
    return NAMED[(name as string).toLowerCase()] ?? whole;
  });
}

/** Entities decoded, whitespace collapsed, cut to what a reference can hold. */
function clean(raw: string | undefined, max: number): string | null {
  const text = decodeEntities(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function attributesOf(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of tag.matchAll(/([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    attributes[(match[1] ?? '').toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attributes;
}

/** Title and description from a page's own markup, the version made for sharing first. */
export function pageInfoOf(html: string): PageInfo {
  const source = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '');
  const meta = new Map<string, string>();
  for (const [tag] of source.matchAll(/<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
    const { property, name, content } = attributesOf(tag);
    const key = (property ?? name)?.toLowerCase();
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(source)?.[1];
  return {
    title:
      clean(meta.get('og:title'), TITLE_MAX) ??
      clean(meta.get('twitter:title'), TITLE_MAX) ??
      clean(title, TITLE_MAX),
    description:
      clean(meta.get('og:description'), DESCRIPTION_MAX) ??
      clean(meta.get('description'), DESCRIPTION_MAX),
  };
}

/**
 * The page's charset: the header wins, then the markup, then UTF-8. Old sites that declare none,
 * or the wrong one, are read as Windows-1252 instead of losing their accents.
 */
export function decodePage(body: Buffer, contentType: string): string {
  const declared =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString('latin1'))?.[1] ??
    'utf-8';
  for (const charset of [declared, 'utf-8']) {
    try {
      // `stream` forgives a last character cut in half by the size cap.
      return new TextDecoder(charset, { fatal: true }).decode(body, { stream: true });
    } catch {
      // unknown charset, or bytes that are not in it
    }
  }
  return new TextDecoder('windows-1252').decode(body);
}
