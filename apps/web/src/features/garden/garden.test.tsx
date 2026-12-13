import type { Reference, Theme } from '@segundo-cerebro/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { GardenScreen } from './garden-screen';
import { searchReferences, siteOf, titleOf } from './search';
import { readShared } from './shared';

const NOW = '2026-12-12T12:00:00.000Z';
const dados: Theme = { id: uuid(20), name: 'Dados', color: 'teal', createdAt: NOW };
const ux: Theme = { id: uuid(21), name: 'UX', color: 'rose', createdAt: NOW };

const makeReference = (overrides: Partial<Reference>): Reference => ({
  id: uuid(40),
  url: 'https://www.example.com/a/',
  kind: 'ARTICLE',
  title: null,
  whyKeep: null,
  themes: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

const video = makeReference({
  id: uuid(41),
  kind: 'VIDEO',
  url: 'https://video.example.com/1',
  title: 'Índices na prática',
  whyKeep: 'Mostra quando o banco ignora o índice.',
  themes: [{ id: dados.id, name: dados.name, color: dados.color }],
});
const untitled = makeReference({ id: uuid(42) });

let items: Reference[];
let posts: unknown[];
let patches: unknown[];
let looked: string[];
let titles: Record<string, string>;
let ai: boolean;

beforeEach(() => {
  items = [video, untitled];
  posts = [];
  patches = [];
  looked = [];
  titles = {};
  ai = false;
  server.use(
    http.get(`${API}/references`, () => HttpResponse.json(items)),
    http.get(`${API}/themes`, () => HttpResponse.json([dados, ux])),
    http.post(`${API}/references`, async ({ request }) => {
      const body = (await request.json()) as {
        url: string;
        title?: string;
        kind: Reference['kind'];
      };
      posts.push(body);
      const created = makeReference({ id: uuid(43), ...body });
      items = [created, ...items];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.post(`${API}/references/preview`, async ({ request }) => {
      const { url } = (await request.json()) as { url: string };
      looked.push(url);
      return HttpResponse.json({ title: titles[url] ?? null });
    }),
    http.get(`${API}/references/suggestion`, () => HttpResponse.json({ available: ai })),
    http.patch(`${API}/references/:id`, async ({ request, params }) => {
      patches.push(await request.json());
      return HttpResponse.json(items.find((item) => item.id === params.id));
    }),
    http.delete(`${API}/references/:id`, ({ params }) => {
      items = items.filter((item) => item.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

describe('searching the garden', () => {
  const found = (filters: Parameters<typeof searchReferences>[1]) =>
    searchReferences([video, untitled], filters).map((reference) => reference.id);

  it('ignores case and accents, in any field, and needs every word', () => {
    expect(found({ text: 'INDICES pratica' })).toEqual([video.id]);
    expect(found({ text: 'ignora dados' })).toEqual([video.id]);
    expect(found({ text: 'www.example.com' })).toEqual([untitled.id]);
    expect(found({ text: 'índices receita' })).toEqual([]);
    expect(found({ text: '  ' })).toEqual([video.id, untitled.id]);
  });

  it('combines theme and kind', () => {
    expect(found({ theme: dados.id })).toEqual([video.id]);
    expect(found({ theme: dados.id, kind: 'ARTICLE' })).toEqual([]);
  });

  it('names a link by its title, or by its address', () => {
    expect(titleOf(video)).toBe('Índices na prática');
    expect(titleOf(untitled)).toBe('example.com/a');
    expect(siteOf('https://www.example.com/a/')).toBe('example.com');
    expect(titleOf({ title: null, url: null })).toBe('Print sem título');
  });
});

describe('GardenScreen', () => {
  it('shows each link with its reason and opens it in another tab', async () => {
    renderWithProviders(<GardenScreen />);
    const link = await screen.findByRole('link', { name: /Índices na prática/ });
    expect(link).toHaveAttribute('href', video.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('Mostra quando o banco ignora o índice.')).toBeInTheDocument();
    expect(screen.getByText('Vídeo · video.example.com')).toBeInTheDocument();
    expect(screen.getByText('2 referências')).toBeInTheDocument();
  });

  it('searches as you type, says how many, and clears', async () => {
    renderWithProviders(<GardenScreen />);
    await userEvent.type(await screen.findByLabelText('Buscar'), 'indices');
    expect(screen.getByText('1 de 2 referências')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /example.com\/a/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Buscar'), ' nada disso');
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getAllByRole('link', { name: /abre em outra aba/ })).toHaveLength(2);
  });

  it('keeps a link with nothing else, completing the https', async () => {
    renderWithProviders(<GardenScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Guardar referência' });
    await userEvent.type(within(dialog).getByLabelText('Link'), 'example.com/novo');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(posts).toEqual([{ url: 'https://example.com/novo', kind: 'ARTICLE' }]);
    expect(await screen.findByRole('link', { name: /example.com\/novo/ })).toBeInTheDocument();
  });

  it('asks for the link before sending anything', async () => {
    renderWithProviders(<GardenScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await within(dialog).findByText('Cole o link')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Link')).toHaveFocus();
    await userEvent.type(within(dialog).getByLabelText('Link'), 'javascript:alert(1)');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await within(dialog).findByText('Use um link http(s)')).toBeInTheDocument();
    expect(posts).toEqual([]);
  });

  it('edits, clearing what was emptied', async () => {
    renderWithProviders(<GardenScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Índices na prática' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar referência' });
    await userEvent.clear(within(dialog).getByLabelText('Por que guardei'));
    await userEvent.click(await within(dialog).findByRole('checkbox', { name: 'UX' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(patches).toEqual([
        {
          url: video.url,
          kind: 'VIDEO',
          title: video.title,
          whyKeep: null,
          themeIds: [dados.id, ux.id],
        },
      ]),
    );
  });

  it('deletes after confirming and moves the keyboard to the next line', async () => {
    renderWithProviders(<GardenScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar Índices na prática' }));
    let dialog = await screen.findByRole('dialog', { name: 'Apagar esta referência?' });
    expect(items).toHaveLength(2);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(screen.getByRole('link', { name: /example.com\/a/ })).toHaveFocus());
    expect(screen.queryByRole('link', { name: /Índices/ })).not.toBeInTheDocument();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Apagar example.com/a' }));
    dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Guardar o primeiro' })).toHaveFocus(),
    );
  });
});

const openForm = async () => {
  renderWithProviders(<GardenScreen />);
  await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }));
  return within(await screen.findByRole('dialog', { name: 'Guardar referência' }));
};
const save = async (form: Awaited<ReturnType<typeof openForm>>) => {
  await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
};

describe('title of the page', () => {
  const url = 'https://example.com/novo';

  it('comes by itself when a link is pasted, and follows the link until it is changed', async () => {
    titles = { [url]: 'Guia novo', 'https://example.com/2': 'Outro guia' };
    const form = await openForm();
    const link = form.getByLabelText('Link');
    const title = form.getByLabelText('Título');
    await userEvent.click(link);
    await userEvent.paste(url);
    await waitFor(() => expect(title).toHaveValue('Guia novo'));
    await userEvent.clear(link);
    await userEvent.paste('example.com/2');
    await waitFor(() => expect(title).toHaveValue('Outro guia'));

    await userEvent.clear(title);
    await userEvent.type(title, 'Meu nome');
    await userEvent.clear(link);
    await userEvent.paste(url);
    await userEvent.tab();
    expect(title).toHaveValue('Meu nome');
    expect(looked).toEqual([url, 'https://example.com/2']);
    await save(form);
    expect(posts).toEqual([{ url, kind: 'ARTICLE', title: 'Meu nome' }]);
  });

  it('is waited for when saving right after typing the link', async () => {
    server.use(
      http.post(`${API}/references/preview`, async () => {
        await delay(100);
        return HttpResponse.json({ title: 'Guia novo' });
      }),
    );
    const form = await openForm();
    await userEvent.type(form.getByLabelText('Link'), 'example.com/novo');
    await save(form);
    expect(posts).toEqual([{ url, kind: 'ARTICLE', title: 'Guia novo' }]);
  });

  it('stays blank when the person cleared it', async () => {
    titles = { [url]: 'Guia novo' };
    const form = await openForm();
    await userEvent.click(form.getByLabelText('Link'));
    await userEvent.paste(url);
    await waitFor(() => expect(form.getByLabelText('Título')).toHaveValue('Guia novo'));
    await userEvent.clear(form.getByLabelText('Título'));
    await save(form);
    expect(posts).toEqual([{ url, kind: 'ARTICLE' }]);
  });

  it('leaves no draft behind when it arrives after the form is gone', async () => {
    let answer = () => {};
    const waiting = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.post(`${API}/references/preview`, async () => {
        await waiting;
        return HttpResponse.json({ title: 'Tarde demais' });
      }),
    );
    const form = await openForm();
    await userEvent.click(form.getByLabelText('Link'));
    await userEvent.paste(url);
    await userEvent.click(form.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(form.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    answer();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByLabelText('Link')).toHaveValue('');
    expect(screen.queryByText('Rascunho recuperado.')).not.toBeInTheDocument();
  });
});

describe('prints', () => {
  const png = new File(['x'], 'tela.png', { type: 'image/png' });
  let sent: FormData[];
  // jsdom's FormData is not the one Node's fetch can send: it is read before it gets there.
  beforeEach(() => {
    sent = [];
    const realFetch = globalThis.fetch;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (input !== `${API}/references/prints`) return realFetch(input, init);
      sent.push(init?.body as FormData);
      return Response.json(makeReference({ kind: 'PRINT', url: null }), { status: 201 });
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps an image with what was written about it', async () => {
    const form = await openForm();
    await userEvent.click(form.getByRole('radio', { name: 'Print' }));
    expect(form.queryByLabelText('Tipo')).not.toBeInTheDocument();
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    expect(await form.findByText('Escolha a imagem')).toBeInTheDocument();
    expect(form.getByLabelText('Imagem')).toHaveFocus();

    await userEvent.upload(form.getByLabelText('Imagem'), png);
    expect(form.getByAltText('Prévia do print')).toBeInTheDocument();
    await userEvent.type(form.getByLabelText('Título'), 'Tela de login');
    await save(form);
    expect(sent).toHaveLength(1);
    expect(JSON.parse(String(sent[0]?.get('data')))).toEqual({ title: 'Tela de login' });
    expect((sent[0]?.get('image') as File).name).toBe('tela.png');
    expect(looked).toEqual([]);
  });

  it('says so when a big image cannot be opened, and sends nothing', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('broken')));
    const form = await openForm();
    await userEvent.click(form.getByRole('radio', { name: 'Print' }));
    const big = new File([new Uint8Array(1024 * 1024 + 1)], 'foto.jpg', { type: 'image/jpeg' });
    await userEvent.upload(form.getByLabelText('Imagem'), big);
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    expect(await form.findByText(/Não consegui abrir essa imagem/)).toBeInTheDocument();
    expect(sent).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('takes a pasted image from any field, but not a file that is no image', async () => {
    const form = await openForm();
    await userEvent.click(form.getByLabelText('Link'));
    const files = (file: File) =>
      ({ files: [file], types: ['Files'], getData: () => '' }) as unknown as DataTransfer;
    await userEvent.paste(files(new File(['x'], 'a.gif', { type: 'image/gif' })));
    expect(form.queryByAltText('Prévia do print')).not.toBeInTheDocument();
    await userEvent.paste(files(png));
    expect(await form.findByAltText('Prévia do print')).toBeInTheDocument();
    expect(form.getByRole('radio', { name: 'Print' })).toBeChecked();
  });

  it('shows in the list, opens the image, and is edited without type', async () => {
    const print = makeReference({ id: uuid(44), kind: 'PRINT', url: null });
    items = [print];
    renderWithProviders(<GardenScreen />);
    const link = await screen.findByRole('link', { name: /Print sem título/ });
    expect(link).toHaveAttribute('href', `${API}/references/${print.id}/image`);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Print sem título' }));
    const form = within(await screen.findByRole('dialog'));
    await userEvent.type(form.getByLabelText('Título'), 'Tela');
    await save(form);
    expect(patches).toEqual([{ url: null, title: 'Tela', whyKeep: null, themeIds: [] }]);
  });
});

describe('suggestion of the AI', () => {
  it('is not offered without AI', async () => {
    const form = await openForm();
    expect(form.queryByRole('button', { name: /Sugerir/ })).not.toBeInTheDocument();
  });

  it('fills type and themes, keeping the ones already ticked, and saves nothing', async () => {
    ai = true;
    const asked: unknown[] = [];
    server.use(
      http.post(`${API}/references/suggestion`, async ({ request }) => {
        asked.push(await request.json());
        return HttpResponse.json({ kind: 'VIDEO', themeIds: [dados.id], newTheme: null });
      }),
    );
    const form = await openForm();
    const suggest = await form.findByRole('button', { name: 'Sugerir tipo e temas' });
    await userEvent.click(suggest);
    expect(form.getByText('Cole antes um link válido.')).toBeInTheDocument();
    await userEvent.type(form.getByLabelText('Link'), 'example.com/novo');
    await userEvent.click(await form.findByRole('checkbox', { name: 'UX' }));
    await userEvent.click(suggest);
    expect(await form.findByText(/Sugestão: Vídeo, Dados\./)).toBeInTheDocument();
    expect(form.getByLabelText('Tipo')).toHaveValue('VIDEO');
    expect(form.getByRole('checkbox', { name: 'Dados' })).toBeChecked();
    expect(form.getByRole('checkbox', { name: 'UX' })).toBeChecked();
    expect(asked).toEqual([{ url: 'https://example.com/novo' }]);
    expect(posts).toEqual([]);
  });

  it('offers a new theme to create, and says why when it fails', async () => {
    ai = true;
    const form = await openForm();
    await userEvent.type(form.getByLabelText('Link'), 'example.com/novo');
    server.use(
      http.post(`${API}/references/suggestion`, () =>
        HttpResponse.json(
          { statusCode: 503, code: 'AI_UNAVAILABLE', message: 'A IA não respondeu.' },
          { status: 503 },
        ),
      ),
    );
    const suggest = await form.findByRole('button', { name: 'Sugerir tipo e temas' });
    await userEvent.click(suggest);
    expect(await form.findByText('A IA não respondeu.')).toBeInTheDocument();
    server.use(
      http.post(`${API}/references/suggestion`, () =>
        HttpResponse.json({ kind: 'OTHER', themeIds: [], newTheme: 'Tipografia' }),
      ),
    );
    await userEvent.click(suggest);
    await waitFor(() => expect(form.getByLabelText('Novo tema')).toHaveValue('Tipografia'));
  });
});

describe('sharing from another app (Android)', () => {
  const shared = (params: Record<string, string>) =>
    readShared(`?${new URLSearchParams(params).toString()}`);
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('finds the link wherever the other app put it', () => {
    const link = 'https://example.com/a?b=1';
    expect(shared({ url: link, title: 'Um artigo' })).toMatchObject({
      url: link,
      title: 'Um artigo',
    });
    expect(shared({ text: `Olha isso: ${link}.` })).toEqual({ url: link, title: '', whyKeep: '' });
    expect(shared({ title: link, text: link })).toMatchObject({ url: link, title: '' });
  });

  it('keeps the words when there is no link, and never a dangerous address', () => {
    expect(shared({ text: 'Uma frase boa' })).toEqual({
      url: '',
      title: '',
      whyKeep: 'Uma frase boa',
    });
    expect(shared({ url: 'javascript:alert(1)' })?.url).toBe('');
    expect(readShared('')).toBeNull();
    expect(readShared('?outra=coisa')).toBeNull();
  });

  it('opens the form filled, looks for the title and cleans the address', async () => {
    const link = 'https://example.com/novo';
    titles[link] = 'Título da página';
    window.history.replaceState(null, '', `/jardim?text=${encodeURIComponent(link)}`);
    renderWithProviders(<GardenScreen />);
    const form = within(await screen.findByRole('dialog', { name: 'Guardar referência' }));
    expect(form.getByLabelText('Link')).toHaveValue(link);
    expect(form.getByText('Compartilhado de outro app.')).toBeInTheDocument();
    await waitFor(() => expect(form.getByLabelText(/^Título/)).toHaveValue('Título da página'));
    expect(looked).toEqual([link]);
    expect(window.location.search).toBe('');

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ url: link, title: 'Título da página' });
  });
});
