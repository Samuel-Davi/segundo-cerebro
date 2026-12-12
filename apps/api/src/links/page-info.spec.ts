import { decodePage, pageInfoOf } from './page-info';

describe('pageInfoOf', () => {
  it('prefers the sharing title, whatever the order and quotes of its attributes', () => {
    const html = `<title>Guia | Site</title><meta content='Guia de "índices"' property=og:title>
      <meta name="description" content="Como o banco escolhe.">`;
    expect(pageInfoOf(html)).toEqual({
      title: 'Guia de "índices"',
      description: 'Como o banco escolhe.',
    });
  });

  it('falls back to <title>, decoding entities and collapsing lines', () => {
    expect(
      pageInfoOf('<TITLE data-x>\n Fun&ccedil;&otilde;es &amp;\n R&#233;gua &#x1F331; </TITLE>')
        .title,
    ).toBe('Funções & Régua 🌱');
  });

  it('decodes once: an escaped tag stays text', () => {
    expect(pageInfoOf('<title>A tag &amp;lt;b&amp;gt;</title>').title).toBe('A tag &lt;b&gt;');
  });

  it('ignores titles inside comments, scripts and drawings', () => {
    const html = `<!-- <title>não</title> --><script>"<title>não</title>"</script>
      <svg><title>ícone</title></svg><title>sim</title>`;
    expect(pageInfoOf(html).title).toBe('sim');
  });

  it('has nothing to say about a page without title', () => {
    expect(pageInfoOf('<title>  </title><p>oi</p>')).toEqual({ title: null, description: null });
  });

  it('cuts what a reference cannot hold', () => {
    expect(pageInfoOf(`<title>${'a'.repeat(500)}</title>`).title).toHaveLength(200);
  });
});

describe('decodePage', () => {
  const latin = Buffer.from('<meta charset="iso-8859-1"><title>Ação</title>', 'latin1');
  it('reads the charset from the header or from the page', () => {
    expect(decodePage(latin, 'text/html')).toContain('Ação');
    expect(decodePage(Buffer.from('Ação', 'latin1'), 'text/html; charset=ISO-8859-1')).toBe('Ação');
    expect(decodePage(Buffer.from('Ação'), 'text/html; charset=nada')).toBe('Ação');
  });

  it('keeps the accents of old pages that declare no charset, or the wrong one', () => {
    const body = Buffer.from('Constituição', 'latin1');
    expect(decodePage(body, 'text/html')).toBe('Constituição');
    expect(decodePage(body, 'text/html; charset=utf-8')).toBe('Constituição');
  });

  it('forgives a last character cut by the size cap', () => {
    expect(decodePage(Buffer.from('Ação ç').subarray(0, -1), 'text/html')).toBe('Ação ');
  });
});
