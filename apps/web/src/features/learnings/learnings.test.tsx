import type { Learning, Theme } from '@segundo-cerebro/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { todayIn } from '@/lib/dates';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { LearningDetail } from './learning-detail';
import { LearningsScreen } from './learnings-screen';

const router = { replace: vi.fn(), push: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/aprendizados' }));

const ME = { id: uuid(1), email: 'ana@example.com', name: 'Ana', timezone: 'America/Sao_Paulo' };
const NOW = '2026-12-10T12:00:00.000Z';

const themeDados: Theme = { id: uuid(20), name: 'Dados', color: 'teal', createdAt: NOW };
const themeUx: Theme = { id: uuid(21), name: 'UX', color: 'rose', createdAt: NOW };
const projectA = { id: uuid(30), name: 'Routinely' };
const projectB = { id: uuid(31), name: 'Segundo Cérebro' };

function makeLearning(overrides: Partial<Learning>): Learning {
  return {
    id: uuid(10),
    number: 1,
    sourceKind: 'CLASS',
    sourceTitle: null,
    idea: 'Uma ideia',
    howToApply: null,
    themes: [],
    projects: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

const second = makeLearning({
  id: uuid(12),
  number: 2,
  sourceTitle: 'Banco de Dados, aula 7',
  idea: 'Índices aceleram buscas',
  themes: [{ id: themeDados.id, name: themeDados.name, color: themeDados.color }],
  projects: [
    {
      projectId: projectA.id,
      projectName: projectA.name,
      status: 'APPLIED',
      appliedAt: '2026-12-05',
    },
    { projectId: projectB.id, projectName: projectB.name, status: 'PLANNED', appliedAt: null },
  ],
});
const first = makeLearning({ id: uuid(11), number: 1, sourceKind: 'BOOK', idea: 'Ler devagar' });

const stats = { total: 24, applied: 9, appliedPercent: 38, thisWeek: 3 };

let listUrls: URL[] = [];
let posts: { learning: unknown[]; theme: unknown[] };
let items: Learning[];
let themeList: Theme[];

beforeEach(() => {
  listUrls = [];
  posts = { learning: [], theme: [] };
  items = [second, first];
  themeList = [themeDados, themeUx];
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(ME)),
    http.get(`${API}/learnings/stats`, () => HttpResponse.json(stats)),
    http.get(`${API}/learnings`, ({ request }) => {
      listUrls.push(new URL(request.url));
      return HttpResponse.json(items);
    }),
    http.get(`${API}/themes`, () => HttpResponse.json(themeList)),
    http.get(`${API}/projects`, () =>
      HttpResponse.json(
        [projectA, projectB].map((p) => ({
          ...p,
          description: null,
          url: null,
          pinned: false,
          plannedCount: 0,
          appliedCount: 0,
          createdAt: NOW,
        })),
      ),
    ),
    http.post(`${API}/themes`, async ({ request }) => {
      const body = (await request.json()) as { name: string; color: string };
      posts.theme.push(body);
      const created = { id: uuid(22), createdAt: NOW, ...body } as Theme;
      themeList = [...themeList, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.post(`${API}/learnings`, async ({ request }) => {
      const body = (await request.json()) as { idea: string; sourceKind: Learning['sourceKind'] };
      posts.learning.push(body);
      const created = makeLearning({ id: uuid(13), number: 3, ...body });
      items = [created, ...items];
      return HttpResponse.json(created, { status: 201 });
    }),
  );
});

describe('LearningsScreen', () => {
  it('lists the newest first with source, stamp and "quero aplicar"', async () => {
    renderWithProviders(<LearningsScreen />);
    const links = await screen.findAllByRole('link', { name: /nº 00/ });
    expect(links[0]).toHaveTextContent('nº 002');
    expect(links[1]).toHaveTextContent('nº 001');
    expect(links[0]).toHaveTextContent('Aula · Banco de Dados, aula 7');
    expect(links[0]).toHaveTextContent('Índices aceleram buscas');
    expect(
      within(links[0]!).getByRole('img', {
        name: /Aplicado em 5 de dezembro de 2026 no Routinely/,
      }),
    ).toBeInTheDocument();
    expect(within(links[0]!).getByText('quero aplicar')).toBeInTheDocument();
    expect(within(links[0]!).getByText('Segundo Cérebro')).toBeInTheDocument();
  });

  it('shows the counters from /learnings/stats', async () => {
    renderWithProviders(<LearningsScreen />);
    const region = await screen.findByRole('group', { name: 'Contadores' });
    await waitFor(() => expect(within(region).getByText('24')).toBeInTheDocument());
    expect(within(region).getByText('9')).toBeInTheDocument();
    expect(within(region).getByText('38%')).toBeInTheDocument();
    expect(within(region).getByText('3')).toBeInTheDocument();
  });

  it('registers with only the idea, defaulting the source to Aula', async () => {
    renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache invalida por chave');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(posts.learning).toEqual([{ sourceKind: 'CLASS', idea: 'Cache invalida por chave' }]),
    );
    expect(await screen.findByText('Cache invalida por chave')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows an error and sends nothing when the idea is empty', async () => {
    renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await within(dialog).findByText('Escreva a ideia')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Ideia')).toHaveFocus();
    expect(posts.learning).toEqual([]);
    await userEvent.keyboard('C');
    expect(within(dialog).queryByText('Escreva a ideia')).not.toBeInTheDocument();
  });

  it('registers once even when "Salvar" is pressed twice', async () => {
    server.use(
      http.post(`${API}/learnings`, async ({ request }) => {
        posts.learning.push(await request.json());
        await delay(50);
        return HttpResponse.json(makeLearning({ id: uuid(13), number: 3 }), { status: 201 });
      }),
    );
    renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache');
    await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(posts.learning).toHaveLength(1);
  });

  it('asks before throwing away what was typed', async () => {
    renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache');
    await userEvent.keyboard('{Escape}');
    expect(within(dialog).getByText('Descartar o que você escreveu?')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuar escrevendo' }));
    expect(within(dialog).getByLabelText('Ideia')).toHaveValue('Cache');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the draft when the screen is left, and drops it once discarded', async () => {
    const open = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
      return screen.findByRole('dialog');
    };
    const { store, unmount } = renderWithProviders(<LearningsScreen />);
    let dialog = await open();
    expect(within(dialog).queryByText('Rascunho recuperado.')).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache');
    await userEvent.type(within(dialog).getByLabelText('Nome da fonte'), 'Redes, aula 2');
    unmount(); // the browser's back button

    renderWithProviders(<LearningsScreen />, { store });
    dialog = await open();
    expect(within(dialog).getByText('Rascunho recuperado.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Ideia')).toHaveValue('Cache');
    expect(within(dialog).getByLabelText('Nome da fonte')).toHaveValue('Redes, aula 2');

    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    dialog = await open();
    expect(within(dialog).getByLabelText('Ideia')).toHaveValue('');
  });

  it('drops the draft once it is saved', async () => {
    const { store } = renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache');
    expect(Object.keys(store.getState().ui.drafts)).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.getState().ui.drafts).toEqual({});
  });

  it('does not send a theme deleted after the draft was written', async () => {
    const { store, unmount } = renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    let dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Ideia'), 'Cache');
    const [theme] = await within(dialog).findAllByRole('checkbox');
    await userEvent.click(theme!);
    unmount();

    server.use(http.get(`${API}/themes`, () => HttpResponse.json([])));
    renderWithProviders(<LearningsScreen />, { store });
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(posts.learning).toHaveLength(1));
    expect(posts.learning[0]).not.toHaveProperty('themeIds');
  });

  it('creates a theme on the spot and ticks it in the form', async () => {
    renderWithProviders(<LearningsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Registrar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Novo tema'), 'Redes');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Criar tema' }));
    await waitFor(() => expect(posts.theme).toHaveLength(1));
    expect(posts.theme[0]).toMatchObject({ name: 'Redes' });
    expect(await within(dialog).findByRole('checkbox', { name: 'Redes' })).toBeChecked();
  });

  it('counts one learning in the singular', async () => {
    server.use(
      http.get(`${API}/learnings/stats`, () =>
        HttpResponse.json({ total: 1, applied: 1, appliedPercent: 100, thisWeek: 1 }),
      ),
    );
    renderWithProviders(<LearningsScreen />);
    const region = await screen.findByRole('group', { name: 'Contadores' });
    expect(await within(region).findByText('aprendizado')).toBeInTheDocument();
    expect(within(region).queryByText('aprendizados')).not.toBeInTheDocument();
    expect(within(region).queryByText('aplicados')).not.toBeInTheDocument();
  });

  it('filters by theme through the query string', async () => {
    renderWithProviders(<LearningsScreen />);
    const select = await screen.findByLabelText('Tema');
    await screen.findByRole('option', { name: 'Dados' });
    await userEvent.selectOptions(select, themeDados.id);
    await waitFor(() => expect(listUrls.at(-1)?.searchParams.get('theme')).toBe(themeDados.id));
  });

  it('invites to register the first learning when there is none', async () => {
    items = [];
    server.use(
      http.get(`${API}/learnings/stats`, () =>
        HttpResponse.json({ total: 0, applied: 0, appliedPercent: 0, thisWeek: 0 }),
      ),
    );
    renderWithProviders(<LearningsScreen />);
    expect(await screen.findByText('Nenhum aprendizado ainda')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar o primeiro' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('LearningDetail', () => {
  let current: Learning;
  let puts: unknown[];

  beforeEach(() => {
    current = makeLearning({
      ...second,
      projects: [
        { projectId: projectA.id, projectName: projectA.name, status: 'PLANNED', appliedAt: null },
      ],
    });
    puts = [];
    server.use(
      http.get(`${API}/learnings/${second.id}`, () => HttpResponse.json(current)),
      http.put(`${API}/learnings/${second.id}/projects/:projectId`, async ({ request, params }) => {
        const body = (await request.json()) as {
          status: 'PLANNED' | 'APPLIED';
          appliedAt?: string;
        };
        puts.push(body);
        current = {
          ...current,
          projects: current.projects.map((link) =>
            link.projectId === params.projectId
              ? {
                  ...link,
                  status: body.status,
                  appliedAt: body.status === 'APPLIED' ? (body.appliedAt ?? '2026-12-10') : null,
                }
              : link,
          ),
        };
        return HttpResponse.json(current);
      }),
    );
  });

  it('stamps a project on "Apliquei" and undoes it on "Desfazer"', async () => {
    renderWithProviders(<LearningDetail id={second.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Apliquei em Routinely' }));
    await waitFor(() => expect(puts).toEqual([{ status: 'APPLIED' }]));
    expect(
      await screen.findByRole('img', { name: /Aplicado em 10 de dezembro de 2026/ }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Desfazer carimbo de Routinely' }));
    await waitFor(() => expect(puts.at(-1)).toEqual({ status: 'PLANNED' }));
    expect(
      await screen.findByRole('button', { name: 'Apliquei em Routinely' }),
    ).toBeInTheDocument();
  });

  it('keeps the keyboard on the project line after stamping and undoing', async () => {
    renderWithProviders(<LearningDetail id={second.id} />);
    (await screen.findByRole('button', { name: 'Apliquei em Routinely' })).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Routinely' })).toHaveFocus());
    expect(screen.getByText('Aplicado em Routinely')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Desfazer carimbo de Routinely' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Routinely' })).toHaveFocus());
    expect(screen.getByText('Carimbo de Routinely desfeito')).toBeInTheDocument();
  });

  it('moves the keyboard to "Ligar a um projeto" after "Desligar"', async () => {
    server.use(
      http.delete(`${API}/learnings/${second.id}/projects/${projectA.id}`, () => {
        current = { ...current, projects: [] };
        return HttpResponse.json(current);
      }),
    );
    renderWithProviders(<LearningDetail id={second.id} />);
    (await screen.findByRole('button', { name: 'Desligar de Routinely' })).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByLabelText('Ligar a um projeto')).toHaveFocus());
    expect(screen.getByText('Desligado de Routinely')).toBeInTheDocument();
  });

  it('does not bring the form back on the list after leaving with it open', async () => {
    const { store, unmount } = renderWithProviders(<LearningDetail id={second.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    await screen.findByRole('dialog');
    unmount(); // the browser's back button
    renderWithProviders(<LearningsScreen />, { store });
    await screen.findAllByRole('link', { name: /nº 00/ });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('changes the stamp date, never offering days after today', async () => {
    current = {
      ...current,
      projects: [
        {
          projectId: projectA.id,
          projectName: projectA.name,
          status: 'APPLIED',
          appliedAt: '2026-12-05',
        },
      ],
    };
    renderWithProviders(<LearningDetail id={second.id} />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Trocar data do carimbo de Routinely' }),
    );
    const input = await screen.findByLabelText('Data do carimbo');
    await waitFor(() => expect(input).toHaveAttribute('max', todayIn(ME.timezone)));
    fireEvent.change(input, { target: { value: '2026-12-01' } });
    await userEvent.click(screen.getByRole('button', { name: 'Salvar data' }));
    await waitFor(() => expect(puts).toEqual([{ status: 'APPLIED', appliedAt: '2026-12-01' }]));
    expect(
      await screen.findByRole('img', { name: /Aplicado em 1 de dezembro de 2026/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Data do carimbo de Routinely trocada')).toBeInTheDocument();
  });

  it('leaves the date alone on "Cancelar" and stays open when saving fails', async () => {
    current = {
      ...current,
      projects: [{ ...current.projects[0]!, status: 'APPLIED', appliedAt: '2026-12-05' }],
    };
    renderWithProviders(<LearningDetail id={second.id} />);
    const change = { name: 'Trocar data do carimbo de Routinely' };
    await userEvent.click(await screen.findByRole('button', change));
    await waitFor(() => expect(screen.getByLabelText('Data do carimbo')).toHaveFocus());
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.getByRole('button', change)).toHaveFocus());
    expect(puts).toEqual([]);

    server.use(
      http.put(`${API}/learnings/${second.id}/projects/:projectId`, () =>
        HttpResponse.json({ statusCode: 500, code: 'X', message: 'Falhou' }, { status: 500 }),
      ),
    );
    await userEvent.click(screen.getByRole('button', change));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar data' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText('Data do carimbo')).toBeInTheDocument();
  });
});
