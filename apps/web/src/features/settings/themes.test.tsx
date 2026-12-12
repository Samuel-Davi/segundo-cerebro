import { THEME_COLORS, type Theme } from '@segundo-cerebro/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { ThemesSection } from './themes-section';

const NOW = '2026-12-10T12:00:00.000Z';
const dados: Theme = { id: uuid(20), name: 'Dados', color: 'teal', createdAt: NOW };
const ux: Theme = { id: uuid(21), name: 'UX', color: 'rose', createdAt: NOW };

let themes: Theme[];
let patches: unknown[];
let posts: unknown[];
let deletes: string[];

beforeEach(() => {
  themes = [dados, ux];
  patches = [];
  posts = [];
  deletes = [];
  server.use(
    http.get(`${API}/themes`, () => HttpResponse.json(themes)),
    http.post(`${API}/themes`, async ({ request }) => {
      const body = (await request.json()) as Pick<Theme, 'name' | 'color'>;
      posts.push(body);
      const created = { id: uuid(22), createdAt: NOW, ...body };
      themes = [...themes, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(`${API}/themes/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Partial<Theme>;
      patches.push(body);
      if (body.name === 'UX') {
        return HttpResponse.json(
          {
            statusCode: 409,
            code: 'THEME_NAME_TAKEN',
            message: 'Você já tem um tema com esse nome.',
          },
          { status: 409 },
        );
      }
      themes = themes.map((t) => (t.id === params.id ? { ...t, ...body } : t));
      return HttpResponse.json(themes.find((t) => t.id === params.id));
    }),
    http.delete(`${API}/themes/:id`, ({ params }) => {
      deletes.push(params.id as string);
      themes = themes.filter((t) => t.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

const editDados = async () =>
  userEvent.click(await screen.findByRole('button', { name: 'Editar tema Dados' }));

describe('ThemesSection', () => {
  it('lists the themes', async () => {
    renderWithProviders(<ThemesSection />);
    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Dados'),
      expect.stringContaining('UX'),
    ]);
  });

  it('renames a theme and changes its colour among 8 named options', async () => {
    renderWithProviders(<ThemesSection />);
    await editDados();
    const colors = screen.getByRole('group', { name: 'Cor' });
    expect(within(colors).getAllByRole('radio')).toHaveLength(THEME_COLORS.length);
    expect(within(colors).getByRole('radio', { name: 'Verde-azulado' })).toBeChecked();
    const name = screen.getByLabelText('Nome do tema');
    await userEvent.clear(name);
    await userEvent.type(name, 'Banco de dados');
    await userEvent.click(within(colors).getByRole('radio', { name: 'Violeta' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar tema' }));
    await waitFor(() => expect(patches).toEqual([{ name: 'Banco de dados', color: 'violet' }]));
    expect(await screen.findByText('Banco de dados')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome do tema')).not.toBeInTheDocument();
  });

  it('shows the duplicate name message and keeps editing', async () => {
    renderWithProviders(<ThemesSection />);
    await editDados();
    const name = screen.getByLabelText('Nome do tema');
    await userEvent.clear(name);
    await userEvent.type(name, 'UX');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar tema' }));
    expect(await screen.findByText('Você já tem um tema com esse nome.')).toBeInTheDocument();
    expect(name).toBeInTheDocument();
  });

  it('creates a theme', async () => {
    renderWithProviders(<ThemesSection />);
    await screen.findByText('Dados');
    await userEvent.type(screen.getByLabelText('Novo tema'), 'Redes');
    await userEvent.click(screen.getByRole('button', { name: 'Criar tema' }));
    await waitFor(() => expect(posts).toEqual([{ name: 'Redes', color: 'teal' }]));
    expect(await screen.findByText('Redes')).toBeInTheDocument();
  });

  it('deletes only after confirming, and drops the filter that pointed at it', async () => {
    const { store } = renderWithProviders(<ThemesSection />, {
      preloadedState: {
        ui: {
          panel: null,
          gardenFilters: { theme: dados.id },
          drafts: {},
          learningFilters: { theme: dados.id },
        },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar tema Dados' }));
    const dialog = await screen.findByRole('dialog', { name: 'Apagar o tema Dados?' });
    expect(deletes).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(deletes).toEqual([dados.id]));
    await waitFor(() => expect(screen.queryByText('Dados')).not.toBeInTheDocument());
    expect(store.getState().ui.learningFilters).toEqual({});
    expect(store.getState().ui.gardenFilters).toEqual({});
  });
});
