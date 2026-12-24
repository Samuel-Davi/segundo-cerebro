import type { Project, ProjectDetail } from '@segundo-cerebro/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { projectFixture, uuid } from '@/test/fixtures';
import { queryKeys } from '@/lib/query-client';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { ProjectPage } from './project-page';
import { ProjectsScreen } from './projects-screen';

const router = { replace: vi.fn(), push: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/projetos' }));

const NOW = '2026-12-10T12:00:00.000Z';
const ME = { id: uuid(1), email: 'ana@example.com', name: 'Ana', timezone: 'America/Manaus' };

const routinely = projectFixture({
  description: 'Rotina e hábitos',
  url: 'https://github.com/x/routinely',
  plannedCount: 3,
  appliedCount: 5,
});

const planned = {
  id: uuid(11),
  number: 1,
  idea: 'Índices aceleram buscas',
  sourceKind: 'CLASS' as const,
  sourceTitle: 'Banco de Dados, aula 7',
};
const applied = {
  id: uuid(12),
  number: 2,
  idea: 'Dependências apontam para dentro',
  sourceKind: 'BOOK' as const,
  sourceTitle: null,
};

let projects: Project[];
let detail: ProjectDetail;
let posts: unknown[];
let patches: unknown[];
let puts: unknown[];
let deletes: number;
let orders: string[][];

beforeEach(() => {
  router.replace.mockClear();
  projects = [routinely];
  detail = {
    ...routinely,
    steps: [],
    plannedCount: 1,
    appliedCount: 1,
    items: [
      { status: 'PLANNED', appliedAt: null, learning: planned },
      { status: 'APPLIED', appliedAt: '2026-12-05', learning: applied },
    ],
  };
  posts = [];
  patches = [];
  puts = [];
  deletes = 0;
  orders = [];
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(ME)),
    http.get(`${API}/projects`, () => HttpResponse.json(projects)),
    http.get(`${API}/projects/${routinely.id}`, () => HttpResponse.json(detail)),
    http.post(`${API}/projects`, async ({ request }) => {
      const body = (await request.json()) as { name: string };
      posts.push(body);
      if (projects.some((p) => p.name.toLowerCase() === body.name.toLowerCase())) {
        return HttpResponse.json(
          {
            statusCode: 409,
            code: 'PROJECT_NAME_TAKEN',
            message: 'Você já tem um projeto com esse nome.',
          },
          { status: 409 },
        );
      }
      const created = {
        ...routinely,
        description: null,
        url: null,
        ...body,
        id: uuid(31),
        plannedCount: 0,
        appliedCount: 0,
      };
      projects = [...projects, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(`${API}/projects/${routinely.id}`, async ({ request }) => {
      const body = (await request.json()) as Partial<Project>;
      patches.push(body);
      detail = { ...detail, ...body };
      return HttpResponse.json({ ...routinely, ...body });
    }),
    http.put(`${API}/projects/order`, async ({ request }) => {
      const { projectIds } = (await request.json()) as { projectIds: string[] };
      orders.push(projectIds);
      projects = projectIds.map((id) => projects.find((project) => project.id === id)!);
      return HttpResponse.json(projects);
    }),
    http.delete(`${API}/projects/${routinely.id}`, () => {
      deletes += 1;
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(`${API}/learnings/${planned.id}/projects/${routinely.id}`, async ({ request }) => {
      const { status } = (await request.json()) as { status: 'PLANNED' | 'APPLIED' };
      puts.push({ status });
      const appliedAt = status === 'APPLIED' ? '2026-12-10' : null;
      detail = {
        ...detail,
        // Like the API: planned links first, then the applied ones.
        items: detail.items
          .map((item) => (item.learning.id === planned.id ? { ...item, status, appliedAt } : item))
          .sort((a, b) => b.status.localeCompare(a.status)),
      };
      return HttpResponse.json({
        ...planned,
        howToApply: null,
        themes: [],
        projects: [
          {
            projectId: routinely.id,
            projectName: routinely.name,
            status,
            appliedAt,
          },
        ],
        createdAt: NOW,
        updatedAt: NOW,
      });
    }),
  );
});

describe('ProjectsScreen', () => {
  it('shows each project with what is left to apply and what was applied', async () => {
    renderWithProviders(<ProjectsScreen />);
    const link = await screen.findByRole('link', { name: /Routinely/ });
    expect(link).toHaveAttribute('href', `/projetos/${routinely.id}`);
    expect(link).toHaveTextContent('3 para aplicar · 5 aplicados');
    expect(link).not.toHaveTextContent('Rotina e hábitos');
  });

  it('creates a project from "Novo projeto", sending only what was filled', async () => {
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Novo projeto' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nome'), 'Faculdade');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(posts).toEqual([{ name: 'Faculdade', stage: 'ACTIVE' }]));
    expect(await screen.findByRole('link', { name: /Faculdade/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('creates a project with its goal, due date and importance', async () => {
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Novo projeto' }));
    const form = within(await screen.findByRole('dialog'));
    expect(form.getByLabelText('Situação')).toHaveDisplayValue('Ativo');
    expect(form.queryByRole('option', { name: 'A classificar' })).not.toBeInTheDocument();
    await userEvent.type(form.getByLabelText('Nome'), 'Faculdade');
    await userEvent.type(form.getByLabelText('Meta'), 'Entregar o trabalho final');
    await userEvent.type(form.getByLabelText('Prazo'), '2026-12-30');
    await userEvent.click(form.getByRole('checkbox', { name: 'Importante' }));
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(posts).toEqual([
        {
          name: 'Faculdade',
          stage: 'ACTIVE',
          goal: 'Entregar o trabalho final',
          dueOn: '2026-12-30',
          important: true,
        },
      ]),
    );
  });

  it('says so when the name is already taken and keeps the form open', async () => {
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Novo projeto' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nome'), 'routinely');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(
      await within(dialog).findByText('Você já tem um projeto com esse nome.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('projects by stage', () => {
  const project = (seed: number, name: string, overrides: Partial<Project> = {}) =>
    projectFixture({ id: uuid(seed), name, ...overrides });
  const recipes = project(41, 'App de receitas', {
    stage: null,
    progressAt: null,
    description: 'Cardápio da semana',
  });
  const game = project(42, 'Jogo da velha', { stage: null, progressAt: null });
  const bakery = project(43, 'Site da padaria');
  const running = project(44, 'App de treinos');
  const garden = project(45, 'Horta', {
    stage: 'PAUSED',
    description: 'Sensores',
    dueOn: '2026-12-01',
    nextStep: { id: uuid(71), text: 'Comprar terra' },
    openSteps: 1,
    appliedCount: 1,
  });
  const blog = project(46, 'Blog antigo', { stage: 'DONE', doneSteps: 2, plannedCount: 2 });

  const headings = () =>
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
  const group = async (name: string) =>
    (await screen.findByRole('heading', { level: 2, name })).closest('section')!;
  const rowLink = (name: string) => screen.getByRole('link', { name: new RegExp(name) });
  const classify = (name: string, stage: string) =>
    screen.getByRole('button', { name: `Marcar ${name} como ${stage}` });

  /** The API saves the change, and the next read of the list brings it. */
  const savesStages = () =>
    server.use(
      http.patch(`${API}/projects/:id`, async ({ request, params }) => {
        const body = (await request.json()) as Partial<Project>;
        patches.push(body);
        projects = projects.map((item) => (item.id === params.id ? { ...item, ...body } : item));
        return HttpResponse.json(projects.find((item) => item.id === params.id));
      }),
    );

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(NOW));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('groups the projects by stage', async () => {
    projects = [blog, bakery, garden, recipes, running];
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /Horta/ });
    expect(headings()).toEqual([
      'A classificar (1)',
      'Ativos (2)',
      'Pausados (1)',
      'Concluídos (1)',
    ]);
    expect(rowLink('Horta')).toHaveAttribute('id', `projeto-${garden.id}`);
  });

  it('shows no empty group', async () => {
    projects = [bakery];
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /padaria/ });
    expect(headings()).toEqual(['Ativos (1)']);
  });

  it('orders active projects by urgency and says why', async () => {
    const late = { ...running, dueOn: '2026-12-07' };
    projects = [{ ...bakery, pinned: true }, late];
    renderWithProviders(<ProjectsScreen />);
    const rows = within(await group('Ativos (2)')).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('App de treinos');
    expect(within(rows[0]!).getByText('Venceu há 3 dias')).toHaveClass('text-danger');
    expect(rowLink('padaria').textContent).toBe(
      'Site da padariaSem próximo passo0 para aplicar · 0 aplicados',
    );
  });

  it('follows the day when the app comes back the next morning', async () => {
    projects = [
      { ...bakery, important: true },
      { ...running, dueOn: '2026-12-18' },
      { ...project(49, 'Agenda'), dueOn: '2026-12-10' },
    ];
    const { queryClient } = renderWithProviders(<ProjectsScreen />);
    expect(await screen.findByText('Vence hoje')).toBeInTheDocument();
    // The account arriving late would render the list again, whatever the day.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const order = () => screen.getAllByRole('link').map((link) => link.id);
    // Eight days ahead is not near yet: the important one comes first.
    expect(order()).toEqual([49, 43, 44].map((seed) => `projeto-${uuid(seed)}`));
    vi.setSystemTime(new Date('2026-12-11T12:00:00.000Z'));
    act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
    expect(await screen.findByText('Venceu há 1 dia')).toBeInTheDocument();
    expect(order()).toEqual([49, 44, 43].map((seed) => `projeto-${uuid(seed)}`));
  });

  it('colours the reason by how pressing it is', async () => {
    projects = [
      { ...bakery, dueOn: '2026-12-11' },
      { ...running, important: true },
    ];
    renderWithProviders(<ProjectsScreen />);
    expect(await screen.findByText('Vence amanhã')).toHaveClass('text-warning');
    expect(screen.getByText('Importante')).toHaveClass('text-label-secondary');
  });

  it('shows the next step and the progress of each active project', async () => {
    projects = [
      {
        ...bakery,
        nextStep: { id: uuid(72), text: 'Testar no celular' },
        openSteps: 2,
        doneSteps: 3,
        plannedCount: 2,
        appliedCount: 1,
      },
      { ...running, doneSteps: 5 },
      project(47, 'Planilha', { nextStep: { id: uuid(73), text: 'Somar' }, openSteps: 1 }),
      project(48, 'Agenda', { doneSteps: 1 }),
    ];
    renderWithProviders(<ProjectsScreen />);
    const full = await screen.findByRole('link', { name: /padaria/ });
    expect(full).toHaveTextContent('Próximo: Testar no celular');
    expect(full).toHaveTextContent('3 de 5 passos feitos · 2 para aplicar · 1 aplicado');
    expect(rowLink('treinos')).toHaveTextContent('Sem próximo passo5 de 5 passos feitos');
    expect(rowLink('Planilha')).toHaveTextContent('0 de 1 passo feito');
    expect(rowLink('Agenda')).toHaveTextContent('1 de 1 passo feito');
  });

  it('shows only name and learnings for paused and done projects', async () => {
    projects = [garden, blog];
    renderWithProviders(<ProjectsScreen />);
    expect((await screen.findByRole('link', { name: /Horta/ })).textContent).toBe(
      'Horta0 para aplicar · 1 aplicado',
    );
    expect(rowLink('Blog').textContent).toBe('Blog antigo2 para aplicar · 0 aplicados');
    expect(screen.getByRole('button', { name: 'Fixar Horta' })).toBeInTheDocument();
  });

  it('offers the three stages, and no pin, to a project still to classify', async () => {
    projects = [recipes];
    renderWithProviders(<ProjectsScreen />);
    const row = within(await group('A classificar (1)')).getByRole('listitem');
    expect(row).toHaveTextContent('App de receitas');
    expect(row).toHaveTextContent('Cardápio da semana');
    expect(
      within(row)
        .getAllByRole('button')
        .map((button) => [button.textContent, button.getAttribute('aria-label')]),
    ).toEqual([
      ['Ativo', 'Marcar App de receitas como Ativo'],
      ['Pausado', 'Marcar App de receitas como Pausado'],
      ['Concluído', 'Marcar App de receitas como Concluído'],
    ]);
  });

  it('classifies with one tap', async () => {
    projects = [recipes, game];
    savesStages();
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    await userEvent.click(classify('App de receitas', 'Ativo'));
    expect(await screen.findByText('App de receitas agora está em Ativos.')).toBeInTheDocument();
    expect(patches).toEqual([{ stage: 'ACTIVE' }]);
    await waitFor(() => expect(rowLink('Jogo')).toHaveFocus());

    await userEvent.click(classify('Jogo da velha', 'Pausado'));
    expect(await screen.findByText('Jogo da velha agora está em Pausados.')).toBeInTheDocument();
    const paused = await group('Pausados (1)');
    await waitFor(() => expect(within(paused).getByRole('link')).toHaveFocus());
    expect(headings()).toEqual(['Ativos (1)', 'Pausados (1)']);
  });

  // A tap does not focus the button in every browser (Safari), so nothing holds the focus there.
  it('lands on the new row of the last one even when the button never had focus', async () => {
    projects = [recipes];
    savesStages();
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    fireEvent.click(classify('App de receitas', 'Concluído'));
    const done = await group('Concluídos (1)');
    await waitFor(() => expect(within(done).getByRole('link')).toHaveFocus());
  });

  it.each([
    ['middle', 'the one below', 'Jogo da velha', 'Mural'],
    ['bottom', 'an earlier one', 'Mural', 'App de receitas'],
  ])('after the %s one, lands on %s', async (_, __, name, next) => {
    projects = [recipes, game, project(47, 'Mural', { stage: null, progressAt: null })];
    savesStages();
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    await userEvent.click(classify(name, 'Ativo'));
    await group('A classificar (2)');
    await waitFor(() => expect(rowLink(next)).toHaveFocus());
  });

  it('leaves the focus of someone who has moved on', async () => {
    projects = [recipes, game];
    savesStages();
    const { queryClient } = renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    fireEvent.click(classify('App de receitas', 'Ativo'));
    const elsewhere = screen.getByRole('button', { name: 'Novo projeto' });
    elsewhere.focus();
    await screen.findByText('App de receitas agora está em Ativos.');
    await group('Ativos (1)');
    expect(elsewhere).toHaveFocus();
    // Leaving that button later must not send the page to a row either.
    act(() => elsewhere.blur());
    const refreshed = projects.map((item) => ({ ...item, name: `${item.name} 2` }));
    act(() => void queryClient.setQueryData(queryKeys.projects.list, refreshed));
    await screen.findByRole('link', { name: /receitas 2/ });
    expect(document.body).toHaveFocus();
  });

  it('sends one classification at a time for a project', async () => {
    projects = [recipes];
    savesStages();
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    fireEvent.click(classify('App de receitas', 'Ativo'));
    fireEvent.click(classify('App de receitas', 'Ativo'));
    fireEvent.click(classify('App de receitas', 'Pausado'));
    expect(classify('App de receitas', 'Concluído')).toHaveAttribute('aria-disabled', 'true');
    await group('Ativos (1)');
    expect(patches).toEqual([{ stage: 'ACTIVE' }]);
  });

  it('keeps the focus and says why when the classification fails', async () => {
    projects = [recipes, game];
    server.use(
      http.patch(`${API}/projects/${recipes.id}`, () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL', message: 'Algo deu errado no servidor.' },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /receitas/ });
    await userEvent.click(classify('App de receitas', 'Ativo'));
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    const button = classify('App de receitas', 'Ativo');
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute('aria-disabled');
  });

  it.each([
    [4, true],
    [3, false],
  ])('with %i active projects, hints at finishing: %s', async (count, hinted) => {
    projects = Array.from({ length: count }, (_, index) => project(50 + index, `P${index}`));
    renderWithProviders(<ProjectsScreen />);
    await group(`Ativos (${count})`);
    const hint = screen.queryByText(/Com até 3, fica mais fácil terminar\./);
    if (hinted) expect(hint).toHaveTextContent('4 ativos. Com até 3, fica mais fácil terminar.');
    else expect(hint).not.toBeInTheDocument();
  });
});

describe('order of the projects', () => {
  const fluxo: Project = { ...routinely, id: uuid(32), name: 'Fluxo' };
  const jarvis: Project = { ...routinely, id: uuid(33), name: 'Jarvis', pinned: true };
  const names = () =>
    screen
      .getAllByRole('listitem')
      .map((row) => /Routinely|Fluxo|Jarvis/.exec(row.textContent)?.[0]);

  it('pins a project and says so', async () => {
    projects = [fluxo, routinely];
    server.use(
      http.patch(`${API}/projects/${routinely.id}`, async ({ request }) => {
        patches.push(await request.json());
        projects = [{ ...routinely, pinned: true }, fluxo];
        return HttpResponse.json(projects[0]);
      }),
    );
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Fixar Routinely' }));
    expect(await screen.findByText('Routinely fixado.')).toBeInTheDocument();
    expect(patches).toEqual([{ pinned: true }]);
    expect(names()).toEqual(['Routinely', 'Fluxo']);
    expect(screen.getByRole('button', { name: 'Desafixar Routinely' })).toHaveFocus();
  });

  it('moves with the arrows, saving every project, and keeps pinned ones first', async () => {
    projects = [jarvis, fluxo, routinely];
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mudar ordem' }));
    // The first unpinned project cannot go above the pinned ones.
    await userEvent.click(screen.getByRole('button', { name: 'Subir Fluxo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Subir Routinely' }));
    await waitFor(() => expect(orders).toEqual([[jarvis.id, routinely.id, fluxo.id]]));
    expect(screen.getByText('Routinely: posição 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subir Routinely' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    await waitFor(() => expect(names()).toEqual(['Jarvis', 'Routinely', 'Fluxo']));
  });

  it('leaves the arranging mode with the real list when the order cannot be saved', async () => {
    projects = [fluxo, routinely];
    server.use(
      http.put(`${API}/projects/order`, () =>
        HttpResponse.json(
          { statusCode: 409, code: 'PROJECTS_CHANGED', message: 'A lista de projetos mudou.' },
          { status: 409 },
        ),
      ),
    );
    renderWithProviders(<ProjectsScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mudar ordem' }));
    await userEvent.click(screen.getByRole('button', { name: 'Subir Routinely' }));
    expect(await screen.findByText('A lista de projetos mudou.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Mudar ordem' })).toBeInTheDocument();
    expect(names()).toEqual(['Fluxo', 'Routinely']);
  });

  it('offers no ordering for a single project', async () => {
    renderWithProviders(<ProjectsScreen />);
    await screen.findByRole('link', { name: /Routinely/ });
    expect(screen.queryByRole('button', { name: 'Mudar ordem' })).not.toBeInTheDocument();
  });
});

describe('ProjectPage', () => {
  const section = async (name: string) =>
    (await screen.findByRole('heading', { level: 2, name })).closest('section')!;

  it('separates "Quero aplicar" from "Aplicado" and links out safely', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    const todo = await section('Quero aplicar');
    expect(todo).toHaveTextContent('Índices aceleram buscas');
    expect(todo).toHaveTextContent('Aula · Banco de Dados, aula 7');
    const done = await section('Aplicado');
    expect(done).toHaveTextContent('Dependências apontam para dentro');
    expect(
      within(done).getByRole('img', { name: /Aplicado em 5 de dezembro de 2026 no Routinely/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: routinely.url! })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    );
  });

  it('tells the day of the last push to GitHub, in the user time zone', async () => {
    // Already the 22nd in UTC, still the 21st in Manaus.
    detail = { ...detail, pushedAt: '2026-12-22T02:00:00.000Z' };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    expect(await screen.findByText('Último envio ao GitHub: 21/12/2026')).toBeInTheDocument();
  });

  it('says nothing about GitHub without a push', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await section('Aplicado');
    expect(screen.queryByText(/Último envio ao GitHub/)).not.toBeInTheDocument();
  });

  it('stamps in place on "Apliquei", and files it under "Aplicado" on the next visit', async () => {
    const { queryClient, unmount } = renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Apliquei nº 001' }));
    await waitFor(() => expect(puts).toEqual([{ status: 'APPLIED' }]));
    const todo = await section('Quero aplicar');
    const stamp = await within(todo).findByRole('img', {
      name: /Aplicado em 10 de dezembro de 2026/,
    });
    expect(stamp).toHaveClass('stamp-settle');
    expect(todo).toHaveTextContent('Índices aceleram buscas');
    expect(await section('Aplicado')).not.toHaveTextContent('Índices aceleram buscas');

    unmount();
    renderWithProviders(<ProjectPage id={routinely.id} />, { queryClient });
    expect(await section('Aplicado')).toHaveTextContent('Índices aceleram buscas');
    expect(await section('Quero aplicar')).not.toHaveTextContent('Índices aceleram buscas');
  });

  it('keeps the stamped line where it was touched', async () => {
    const third = { ...planned, id: uuid(13), number: 3, idea: 'Testar antes da tela' };
    const waiting = { status: 'PLANNED' as const, appliedAt: null, learning: third };
    detail = { ...detail, items: [detail.items[0]!, waiting, detail.items[1]!] };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Apliquei nº 001' }));
    await screen.findByRole('button', { name: 'Desfazer carimbo nº 001' });
    const lines = within(await section('Quero aplicar')).getAllByRole('listitem');
    expect(lines[0]).toHaveTextContent('Índices aceleram buscas');
    expect(lines[1]).toHaveTextContent('Testar antes da tela');
  });

  it('points an empty project to the learnings', async () => {
    detail = { ...detail, items: [] };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    const todo = await section('Quero aplicar');
    expect(within(todo).getByRole('link', { name: 'Aprendizados' })).toHaveAttribute(
      'href',
      '/aprendizados',
    );
  });

  it('undoes a stamp just made, on its own line', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Apliquei nº 001' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Desfazer carimbo nº 001' }));
    await waitFor(() => expect(puts.at(-1)).toEqual({ status: 'PLANNED' }));
    expect(await screen.findByRole('button', { name: 'Apliquei nº 001' })).toBeInTheDocument();
  });

  it('keeps the keyboard on the stamped line and announces the change', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    (await screen.findByRole('button', { name: 'Apliquei nº 001' })).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Índices aceleram buscas/ })).toHaveFocus(),
    );
    expect(screen.getByRole('status')).toHaveTextContent('nº 001 aplicado em Routinely');
  });

  it('does not bring the form back after leaving the page with it open', async () => {
    const { store, unmount } = renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    await screen.findByRole('dialog');
    unmount(); // the browser's back button
    renderWithProviders(<ProjectsScreen />, { store });
    await screen.findByRole('link', { name: /Routinely/ });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the draft of an edit for that project only', async () => {
    const { store, unmount } = renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    let dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nome'), ' 2');
    unmount(); // the browser's back button

    const list = renderWithProviders(<ProjectsScreen />, { store });
    await userEvent.click(await screen.findByRole('button', { name: 'Novo projeto' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Nome')).toHaveValue('');
    list.unmount();

    renderWithProviders(<ProjectPage id={routinely.id} />, { store });
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Nome')).toHaveValue('Routinely 2');
  });

  it('edits the project, sending null to clear an optional field', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Descrição'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches).toEqual([{ description: null }]));
  });

  it('sends only what was changed, so a rename keeps what another device saved', async () => {
    detail = { ...detail, goal: 'Publicar', dueOn: '2026-12-30' };
    const { queryClient } = renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = within(await screen.findByRole('dialog'));
    const elsewhere = { ...detail, goal: 'Divulgar', dueOn: null, stage: 'PAUSED' as const };
    act(() => void queryClient.setQueryData(queryKeys.projects.detail(routinely.id), elsewhere));
    await userEvent.type(form.getByLabelText('Nome'), ' 2');
    await userEvent.type(form.getByLabelText('Meta'), ' '); // nothing changed for the API
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches).toEqual([{ name: 'Routinely 2' }]));
  });

  it('sends only what was changed in a recovered draft, whatever was saved meanwhile', async () => {
    detail = { ...detail, stage: null, progressAt: null };
    const { store, unmount } = renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    await userEvent.type(within(await screen.findByRole('dialog')).getByLabelText('Nome'), ' 2');
    unmount(); // the browser's back button

    detail = { ...detail, stage: 'PAUSED', goal: 'Divulgar', dueOn: '2026-12-30', important: true };
    renderWithProviders(<ProjectPage id={routinely.id} />, { store });
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = within(await screen.findByRole('dialog'));
    expect(form.getByLabelText('Nome')).toHaveValue('Routinely 2');
    expect(form.getByLabelText('Situação')).toHaveDisplayValue('A classificar');
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches).toEqual([{ name: 'Routinely 2' }]));
  });

  it('closes without a request when nothing was changed', async () => {
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = within(await screen.findByRole('dialog'));
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patches).toEqual([]);
  });

  it('edits the stage, and clears the goal and the due date with null', async () => {
    detail = { ...detail, goal: 'Publicar', dueOn: '2026-12-30', important: true };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = within(await screen.findByRole('dialog'));
    expect(form.getByLabelText('Prazo')).toHaveValue('2026-12-30');
    expect(form.queryByRole('option', { name: 'A classificar' })).not.toBeInTheDocument();
    await userEvent.selectOptions(form.getByLabelText('Situação'), 'Pausado');
    await userEvent.clear(form.getByLabelText('Meta'));
    await userEvent.clear(form.getByLabelText('Prazo'));
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches).toEqual([{ stage: 'PAUSED', goal: null, dueOn: null }]));
  });

  it('does not take a half-typed due date for an empty one', async () => {
    detail = { ...detail, dueOn: '2026-12-30' };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = within(await screen.findByRole('dialog'));
    const due = form.getByLabelText('Prazo');
    await userEvent.clear(due);
    // What a browser reports for "31/02/____"; jsdom has no such state.
    Object.defineProperty(due, 'validity', { value: { badInput: true } });
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    expect(await form.findByText('Data inválida')).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('leaves a project without a stage as it is until one is chosen', async () => {
    detail = { ...detail, stage: null, progressAt: null };
    renderWithProviders(<ProjectPage id={routinely.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    let form = within(await screen.findByRole('dialog'));
    expect(form.getByLabelText('Situação')).toHaveDisplayValue('A classificar');
    await userEvent.type(form.getByLabelText('Meta'), 'Publicar');
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches).toEqual([{ goal: 'Publicar' }]));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    form = within(await screen.findByRole('dialog'));
    await userEvent.selectOptions(form.getByLabelText('Situação'), 'Concluído');
    await userEvent.click(form.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patches[1]).toEqual({ stage: 'DONE' }));
  });

  it('confirms the deletion saying how many stamps go with it', async () => {
    detail = { ...detail, appliedCount: 5 };
    const { store } = renderWithProviders(<ProjectPage id={routinely.id} />, {
      preloadedState: {
        ui: {
          panel: null,
          gardenFilters: {},
          drafts: {},
          learningFilters: { project: routinely.id, status: 'APPLIED' },
        },
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Apagar Routinely?' });
    expect(dialog).toHaveTextContent('5 carimbos somem junto. Os aprendizados continuam.');
    expect(deletes).toBe(0);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/projetos'));
    expect(deletes).toBe(1);
    expect(store.getState().ui.learningFilters).toEqual({ status: 'APPLIED' });
  });
});
