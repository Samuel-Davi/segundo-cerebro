import type { Reference, Theme } from '@segundo-cerebro/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { GardenScreen } from './garden-screen';
import { searchReferences, siteOf, titleOf } from './search';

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

beforeEach(() => {
  items = [video, untitled];
  posts = [];
  patches = [];
  server.use(
    http.get(`${API}/references`, () => HttpResponse.json(items)),
    http.get(`${API}/themes`, () => HttpResponse.json([dados, ux])),
    http.post(`${API}/references`, async ({ request }) => {
      const body = (await request.json()) as { url: string; kind: Reference['kind'] };
      posts.push(body);
      const created = makeReference({ id: uuid(43), url: body.url, kind: body.kind });
      items = [created, ...items];
      return HttpResponse.json(created, { status: 201 });
    }),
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
    expect(siteOf(untitled.url)).toBe('example.com');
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
    expect(screen.getAllByRole('link')).toHaveLength(2);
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
