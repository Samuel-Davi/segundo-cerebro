import type { Learning, Reference, Theme } from '@segundo-cerebro/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { MapScreen } from './map-screen';
import { buildThemeMap } from './theme-map';
import { ThemeMapScreen } from './theme-map-screen';

const NOW = '2026-12-12T12:00:00.000Z';
const makeTheme = (seed: number, name: string): Theme => ({
  id: uuid(seed),
  name,
  color: 'teal',
  createdAt: NOW,
});
const dados = makeTheme(20, 'Dados');
const ux = makeTheme(21, 'UX');
const api = makeTheme(22, 'API');
const vazio = makeTheme(23, 'Vazio');
const tags = (...themes: Theme[]) => themes.map(({ id, name, color }) => ({ id, name, color }));

const makeLearning = (number: number, overrides: Partial<Learning>): Learning => ({
  id: uuid(100 + number),
  number,
  sourceKind: 'CLASS',
  sourceTitle: null,
  idea: `Ideia ${number}`,
  howToApply: null,
  themes: [],
  projects: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});
const makeReference = (overrides: Partial<Reference>): Reference => ({
  id: uuid(40),
  url: 'https://www.example.com/a',
  kind: 'ARTICLE',
  title: 'Guia',
  whyKeep: null,
  themes: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});
const applied = (seed: number, projectName: string) => ({
  projectId: uuid(seed),
  projectName,
  status: 'APPLIED' as const,
  appliedAt: '2026-12-10',
});
const planned = (seed: number, projectName: string) => ({
  ...applied(seed, projectName),
  status: 'PLANNED' as const,
  appliedAt: null,
});

const learnings = [
  makeLearning(1, { themes: tags(dados, api), projects: [planned(60, 'Fluxo')] }),
  makeLearning(2, { themes: tags(dados), projects: [applied(61, 'Routinely')] }),
  makeLearning(3, { themes: tags(dados, api), projects: [applied(61, 'Routinely')] }),
  makeLearning(4, {}),
];
const references = [
  makeReference({ themes: tags(dados, ux) }),
  makeReference({ id: uuid(41), kind: 'PRINT', url: null, title: null, themes: tags(ux) }),
];
const themes = [api, dados, ux, vazio];

describe('buildThemeMap', () => {
  const map = buildThemeMap(themes, learnings, references);
  const node = (theme: Theme) => map.nodes.find(({ id }) => id === theme.id);

  it('orders themes by how much they hold, keeps the empty ones, counts what has no theme', () => {
    expect(map.nodes.map(({ name }) => name)).toEqual(['Dados', 'API', 'UX', 'Vazio']);
    expect(map.loose).toBe(1);
  });

  it('ties themes by the entries that carry both, most in common first', () => {
    expect(node(dados)?.neighbours.map(({ name, shared }) => [name, shared])).toEqual([
      ['API', 2],
      ['UX', 1],
    ]);
    expect(node(vazio)?.neighbours).toEqual([]);
  });

  it("reaches projects through the theme's learnings only", () => {
    expect(node(dados)?.projects).toEqual([
      { id: uuid(61), name: 'Routinely', applied: 2, planned: 0 },
      { id: uuid(60), name: 'Fluxo', applied: 0, planned: 1 },
    ]);
    expect(node(api)?.projects.map(({ name, applied }) => [name, applied])).toEqual([
      ['Routinely', 1],
      ['Fluxo', 0],
    ]);
    expect(node(ux)?.projects).toEqual([]);
  });
});

describe('the map screens', () => {
  const serve = (some: Learning[] = learnings, kept: Reference[] = references) =>
    server.use(
      http.get(`${API}/themes`, () => HttpResponse.json(themes)),
      http.get(`${API}/learnings`, () => HttpResponse.json(some)),
      http.get(`${API}/references`, () => HttpResponse.json(kept)),
    );

  it('shows every theme in use, leads to its map, and says what stayed out', async () => {
    serve();
    renderWithProviders(<MapScreen />);
    const link = await screen.findByRole('link', { name: /^Dados/ });
    expect(link).toHaveAttribute('href', `/jardim/mapa/${dados.id}`);
    expect(link).toHaveTextContent('3 aprendizados · 1 referência');
    expect(link).toHaveTextContent('Cruza com API e UX');
    expect(screen.queryByRole('link', { name: /Vazio/ })).not.toBeInTheDocument();
    expect(screen.getByText('Sem nada ainda: Vazio.')).toBeInTheDocument();
    expect(screen.getByText('1 item sem tema fica fora do mapa.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mapa' })).toHaveAttribute('aria-current', 'page');
  });

  it('explains itself while there is nothing with a theme', async () => {
    serve([], []);
    renderWithProviders(<MapScreen />);
    expect(await screen.findByText('O mapa ainda está vazio')).toBeInTheDocument();
  });

  it('puts one theme in the middle with links to all it is tied to', async () => {
    serve();
    renderWithProviders(<ThemeMapScreen id={dados.id} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Dados' })).toBeInTheDocument();
    const href = (name: RegExp) => screen.getByRole('link', { name }).getAttribute('href');
    expect(href(/Ideia 2/)).toBe(`/aprendizados/${uuid(102)}`);
    expect(href(/Guia/)).toBe('https://www.example.com/a');
    expect(href(/Routinely/)).toBe(`/projetos/${uuid(61)}`);
    expect(href(/2 em comum/)).toBe(`/jardim/mapa/${api.id}`);
    expect(screen.getByText('nº 002 · aplicado')).toBeInTheDocument();
    expect(screen.getByText('nº 001 · quero aplicar')).toBeInTheDocument();
  });

  it('opens a print by its image, and leaves out the branches with nothing', async () => {
    serve();
    renderWithProviders(<ThemeMapScreen id={ux.id} />);
    const print = await screen.findByRole('link', { name: /Print sem título/ });
    expect(print).toHaveAttribute('href', `${API}/references/${uuid(41)}/image`);
    expect(
      screen.queryByRole('heading', { name: /Aprendizados|Projetos/ }),
    ).not.toBeInTheDocument();
  });

  it('folds what passes six entries', async () => {
    serve(Array.from({ length: 8 }, (_, i) => makeLearning(i + 1, { themes: tags(dados) })));
    renderWithProviders(<ThemeMapScreen id={dados.id} />);
    const more = await screen.findByText('Mais 2');
    const folded = more.closest('details');
    expect(folded).not.toHaveAttribute('open');
    await userEvent.click(more);
    expect(folded).toHaveAttribute('open');
    expect(within(folded as HTMLElement).getAllByRole('link')).toHaveLength(2);
  });

  it('tells an empty theme from one that is gone and from a failure', async () => {
    serve();
    const { unmount } = renderWithProviders(<ThemeMapScreen id={vazio.id} />);
    expect(await screen.findByText('Nada neste tema ainda')).toBeInTheDocument();
    unmount();
    const gone = renderWithProviders(<ThemeMapScreen id={uuid(99)} />);
    expect(await screen.findByText('Tema não encontrado')).toBeInTheDocument();
    gone.unmount();

    server.use(http.get(`${API}/learnings`, () => new HttpResponse(null, { status: 400 })));
    renderWithProviders(<ThemeMapScreen id={dados.id} />);
    const retry = await screen.findByRole('button', { name: 'Tentar novamente' });
    serve();
    await userEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'Dados' })).toBeInTheDocument();
  });
});
