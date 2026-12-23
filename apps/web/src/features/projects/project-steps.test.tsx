import type { ProjectDetail, ProjectStep } from '@segundo-cerebro/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { projectFixture, uuid } from '@/test/fixtures';
import { queryKeys } from '@/lib/query-client';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { ProjectPage } from './project-page';

const router = { replace: vi.fn(), push: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/projetos' }));

const ME = { id: uuid(1), email: 'ana@example.com', name: 'Ana', timezone: 'America/Manaus' };
const bakery = projectFixture({ name: 'Site da padaria' });
const PROJECT_URL = `${API}/projects/${bakery.id}`;

const open = (seed: number, text: string): ProjectStep => ({ id: uuid(seed), text, doneOn: null });
const done = (seed: number, text: string, doneOn = '2026-12-20'): ProjectStep => ({
  id: uuid(seed),
  text,
  doneOn,
});
const form = open(41, 'Testar no celular');
const photos = open(42, 'Trocar as fotos');
const menuPage = open(43, 'Escrever o cardápio');

let project: ProjectDetail;
/** What the page asked for, in order: `[method, step id or 'order' or '', body]`. */
let sent: [string, string, unknown][];
/** Set to make every change wait, as on a slow connection. */
let hold: Promise<void> | undefined;

const slowly = () => {
  let release = () => {};
  hold = new Promise((resolve) => (release = resolve));
  return () => release();
};
const setSteps = (steps: ProjectStep[]) => {
  project = { ...project, steps };
};
/** Like the API: open ones in order, then the done ones. */
const answer = (steps: ProjectStep[]) => {
  setSteps([...steps.filter((step) => !step.doneOn), ...steps.filter((step) => step.doneOn)]);
  return HttpResponse.json(project);
};
const failure = (status: number, code: string, message: string) =>
  HttpResponse.json({ statusCode: status, code, message }, { status });
const refusesNewSteps = () =>
  server.use(
    http.post(`${PROJECT_URL}/steps`, async ({ request }) => {
      sent.push(['POST', '', await request.json()]);
      await hold;
      return failure(500, 'INTERNAL_ERROR', 'Algo deu errado.');
    }),
  );
const setOnline = (online: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
};

const handlers = () => [
  http.get(`${API}/auth/me`, () => HttpResponse.json(ME)),
  http.get(PROJECT_URL, () => HttpResponse.json(project)),
  http.post(`${PROJECT_URL}/steps`, async ({ request }) => {
    const body = (await request.json()) as { text: string };
    sent.push(['POST', '', body]);
    await hold;
    return answer([...project.steps, open(60 + sent.length, body.text)]);
  }),
  http.put(`${PROJECT_URL}/steps/order`, async ({ request }) => {
    const body = (await request.json()) as { stepIds: string[] };
    sent.push(['PUT', 'order', body]);
    await hold;
    return answer([
      ...body.stepIds.map((id) => project.steps.find((step) => step.id === id)!),
      ...project.steps.filter((step) => step.doneOn),
    ]);
  }),
  http.patch(`${PROJECT_URL}/steps/:id`, async ({ request, params }) => {
    const body = (await request.json()) as { text?: string; done?: boolean };
    const id = String(params.id);
    sent.push(['PATCH', id, body]);
    await hold;
    const step = project.steps.find((item) => item.id === id)!;
    const others = project.steps.filter((item) => item !== step);
    if (body.done === undefined) {
      return answer(
        project.steps.map((item) => (item === step ? { ...item, text: body.text! } : item)),
      );
    }
    return answer([{ ...step, doneOn: body.done ? '2026-12-23' : null }, ...others]);
  }),
  http.delete(`${PROJECT_URL}/steps/:id`, async ({ params }) => {
    sent.push(['DELETE', String(params.id), null]);
    await hold;
    return answer(project.steps.filter((step) => step.id !== params.id));
  }),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T15:00:00.000Z') });
  project = { ...bakery, steps: [form, photos, menuPage], items: [] };
  sent = [];
  hold = undefined;
  server.use(...handlers());
});

afterEach(() => {
  setOnline(true); // TanStack Query remembers it from one test to the next
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const renderPage = async () => {
  const view = renderWithProviders(<ProjectPage id={bakery.id} />);
  await screen.findByRole('heading', { level: 2, name: 'O que falta' });
  return view;
};
const section = (name: string | RegExp) =>
  screen.getByRole('heading', { level: 2, name }).closest('section')!;
const rows = (name: string | RegExp) => within(section(name)).queryAllByRole('listitem');
const texts = () => rows('O que falta').map((row) => row.querySelector('p')?.textContent);
/** The lines under the field with a text that was not saved. */
const unsaved = () => screen.queryAllByText('Não salvo').map((mark) => mark.closest('li')!);
const rowOf = (step: ProjectStep) => screen.getByText(step.text).closest('li')!;
const openMenu = async (step: ProjectStep) => {
  await userEvent.click(screen.getByRole('button', { name: `Mais ações: ${step.text}` }));
  return within(screen.getByRole('menu'));
};
const choose = async (step: ProjectStep, action: string) =>
  userEvent.click((await openMenu(step)).getByRole('menuitem', { name: action }));

describe('header of the project', () => {
  it('says the stage, the importance, the due date with its urgency, and the goal', async () => {
    project = {
      ...project,
      important: true,
      dueOn: '2026-12-30',
      goal: 'Publicar a primeira versão',
    };
    await renderPage();
    expect(
      await screen.findByText('Ativo · Importante · Prazo: 30/12/2026 (vence em 7 dias)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Meta: Publicar a primeira versão')).toBeInTheDocument();
  });

  it('counts the days in the time zone of the account', async () => {
    // Already the 24th there, still the 23rd in most of the world.
    server.use(
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json({ ...ME, timezone: 'Pacific/Kiritimati' }),
      ),
    );
    project = { ...project, dueOn: '2026-12-30' };
    await renderPage();
    expect(
      await screen.findByText('Ativo · Prazo: 30/12/2026 (vence em 6 dias)'),
    ).toBeInTheDocument();
  });

  it('follows the day when the app comes back the next morning', async () => {
    project = { ...project, dueOn: '2026-12-23' };
    const { queryClient } = await renderPage();
    expect(await screen.findByText(/vence hoje/)).toBeInTheDocument();
    // The account arriving late would render the page again, whatever the day.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    vi.setSystemTime(new Date('2026-12-24T12:00:00.000Z'));
    act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
    expect(
      await screen.findByText('Ativo · Prazo: 23/12/2026 (venceu há 1 dia)'),
    ).toBeInTheDocument();
  });

  it.each<[string, Partial<ProjectDetail>, string]>([
    ['overdue', { dueOn: '2026-12-20' }, 'Ativo · Prazo: 20/12/2026 (venceu há 3 dias)'],
    ['far away', { dueOn: '2027-03-01' }, 'Ativo · Prazo: 01/03/2027'],
    [
      'far away and important',
      { dueOn: '2027-03-01', important: true },
      'Ativo · Importante · Prazo: 01/03/2027',
    ],
    ['paused', { stage: 'PAUSED', dueOn: '2026-12-24' }, 'Pausado · Prazo: 24/12/2026'],
    ['without a stage', { stage: null, progressAt: null }, 'A classificar'],
  ])('%s', async (_, fields, line) => {
    project = { ...project, ...fields };
    await renderPage();
    expect(screen.getByText(line)).toBeInTheDocument();
    expect(screen.queryByText(/^Meta:/)).not.toBeInTheDocument();
  });
});

describe('what is left to do', () => {
  it('marks only the first open step as the next one', async () => {
    await renderPage();
    const [first, ...others] = rows('O que falta');
    expect(first).toHaveTextContent('Próximo Testar no celular');
    expect(others).toHaveLength(2);
    for (const row of others) expect(row).not.toHaveTextContent('Próximo');
    expect(screen.queryByRole('heading', { name: /^Feito/ })).not.toBeInTheDocument();
  });

  it('asks for the next step when there is none', async () => {
    setSteps([]);
    await renderPage();
    expect(screen.getByText('Nada na lista. Qual é o próximo passo?')).toBeInTheDocument();
  });

  it('completes a step and moves the keyboard to the following one', async () => {
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Feito: Testar no celular' }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(sent).toEqual([['PATCH', form.id, { done: true }]]);
    expect(rowOf(photos)).toHaveFocus();
    expect(rowOf(photos)).toHaveTextContent('Próximo');
    expect(rows('Feito (1)')[0]).toHaveTextContent('Testar no celular · 23/12/2026');
  });

  it('moves the keyboard to the title after the last step', async () => {
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: `Feito: ${menuPage.text}` }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(screen.getByRole('heading', { name: 'O que falta' })).toHaveFocus();
  });

  it('leaves the keyboard alone when the person has already moved on', async () => {
    const release = slowly();
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Feito: Testar no celular' }));
    await userEvent.click(screen.getByLabelText('Novo passo'));
    release();
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(screen.getByLabelText('Novo passo')).toHaveFocus();
  });

  it('a double click completes one step', async () => {
    const release = slowly();
    await renderPage();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Feito: Testar no celular' }));
    // Slower than a double click: still the same request.
    await userEvent.click(screen.getByRole('button', { name: 'Feito: Testar no celular' }));
    release();
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(sent).toEqual([['PATCH', form.id, { done: true }]]);
    expect(rowOf(photos)).toHaveTextContent('Próximo');
  });

  it('ignores the second half of a double click that falls on the line that moved up', async () => {
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: `Feito: ${photos.text}` }), { detail: 2 });
    fireEvent.click(screen.getByRole('button', { name: `Feito: ${menuPage.text}` }), { detail: 1 });
    await waitFor(() => expect(rows('Feito (1)')).toHaveLength(1));
    expect(sent).toEqual([['PATCH', menuPage.id, { done: true }]]);
  });

  it('does not let a slower read bring the old steps back, and refreshes the list', async () => {
    const { queryClient } = await renderPage();
    queryClient.setQueryData(queryKeys.projects.list, [bakery]);
    const old = project;
    let reading = false;
    let answerRead = () => {};
    server.use(
      http.get(PROJECT_URL, async () => {
        reading = true;
        await new Promise<void>((resolve) => (answerRead = resolve));
        return HttpResponse.json(old);
      }),
    );
    void queryClient.invalidateQueries({ queryKey: queryKeys.projects.detail(bakery.id) });
    await waitFor(() => expect(reading).toBe(true));
    await userEvent.click(screen.getByRole('button', { name: 'Feito: Testar no celular' }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    await act(async () => {
      answerRead();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(rows('O que falta')).toHaveLength(2);
    expect(queryClient.getQueryState(queryKeys.projects.list)?.isInvalidated).toBe(true);
  });

  it('says so when a step cannot be completed, and lets try again', async () => {
    server.use(
      http.patch(
        `${PROJECT_URL}/steps/:id`,
        () => failure(500, 'INTERNAL_ERROR', 'Algo deu errado.'),
        {
          once: true,
        },
      ),
    );
    await renderPage();
    const button = screen.getByRole('button', { name: 'Feito: Testar no celular' });
    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado.');
    await userEvent.click(button);
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
  });

  it.each([
    ['Feito', 'Testar no celular'],
    ['Reabrir', 'Montar a página inicial'],
  ])('a failed "%s" never moves the keyboard', async (action, text) => {
    setSteps([form, photos, done(51, 'Montar a página inicial')]);
    server.use(
      http.patch(`${PROJECT_URL}/steps/:id`, () =>
        failure(500, 'INTERNAL_ERROR', 'Algo deu errado.'),
      ),
    );
    const { queryClient } = await renderPage();
    const button = screen.getByRole('button', { name: `${action}: ${text}` });
    await userEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado.');
    expect(button).toHaveFocus();
    // Leaving the button later must not send the page to a line either.
    act(() => button.blur());
    const refreshed = { ...project, goal: 'Abrir em janeiro' };
    act(() => void queryClient.setQueryData(queryKeys.projects.detail(bakery.id), refreshed));
    await screen.findByText('Meta: Abrir em janeiro');
    expect(document.body).toHaveFocus();
  });
});

describe('new step', () => {
  it('adds with Enter and leaves the field ready for the next', async () => {
    await renderPage();
    const field = screen.getByLabelText('Novo passo');
    await userEvent.type(field, ' Comprar o domínio {Enter}');
    await waitFor(() => expect(texts()).toContain('Comprar o domínio'));
    expect(sent).toEqual([['POST', '', { text: 'Comprar o domínio' }]]);
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    await userEvent.type(field, '  {Enter}');
    expect(sent).toHaveLength(1);
  });

  it('goes back to the field after "Adicionar"', async () => {
    await renderPage();
    await userEvent.type(screen.getByLabelText('Novo passo'), 'Comprar o domínio');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(screen.getByLabelText('Novo passo')).toHaveFocus();
    await waitFor(() => expect(texts()).toContain('Comprar o domínio'));
  });

  it('keeps what is typed while the previous step is saving', async () => {
    const release = slowly();
    await renderPage();
    const field = screen.getByLabelText('Novo passo');
    await userEvent.type(field, 'Passo A{Enter}');
    await userEvent.type(field, 'Passo B');
    release();
    await waitFor(() => expect(texts()).toContain('Passo A'));
    expect(field).toHaveValue('Passo B');
  });

  it('keeps every text that cannot be saved, in typing order, and the field free', async () => {
    const release = slowly();
    refusesNewSteps();
    await renderPage();
    const field = screen.getByLabelText('Novo passo');
    await userEvent.type(field, 'Passo A{Enter}Passo B{Enter}Passo C{Enter}Passo D');
    expect(unsaved()).toHaveLength(0); // still on the way
    release();
    await waitFor(() => expect(unsaved()).toHaveLength(3));
    ['Passo A', 'Passo B', 'Passo C'].forEach((text, index) =>
      expect(unsaved()[index]).toHaveTextContent(text),
    );
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Algo deu errado.');
    expect(field).toHaveValue('Passo D');
    expect(field).toHaveFocus();
  });

  it('sends a kept text again, once, and removes its line', async () => {
    refusesNewSteps();
    await renderPage();
    await userEvent.type(screen.getByLabelText('Novo passo'), 'Passo A{Enter}Passo B{Enter}');
    await waitFor(() => expect(unsaved()).toHaveLength(2));
    server.resetHandlers();
    server.use(...handlers());
    sent = [];
    const release = slowly();
    const retry = screen.getByRole('button', { name: 'Tentar de novo: Passo A' });
    await userEvent.dblClick(retry);
    await userEvent.click(retry);
    expect(retry).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Descartar: Passo A' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    release();
    await waitFor(() => expect(unsaved()).toHaveLength(1));
    expect(sent).toEqual([['POST', '', { text: 'Passo A' }]]);
    expect(texts()).toContain('Passo A');
    expect(unsaved()[0]).toHaveTextContent('Passo B');
    expect(unsaved()[0]).toHaveFocus();
  });

  it('forgets a kept text on "Descartar" and does not lose the keyboard', async () => {
    refusesNewSteps();
    await renderPage();
    await userEvent.type(screen.getByLabelText('Novo passo'), 'Passo A{Enter}Passo B{Enter}');
    await waitFor(() => expect(unsaved()).toHaveLength(2));
    await userEvent.click(screen.getByRole('button', { name: 'Descartar: Passo A' }));
    expect(unsaved()).toHaveLength(1);
    expect(unsaved()[0]).toHaveTextContent('Passo B');
    expect(unsaved()[0]).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Descartar: Passo B' }));
    expect(unsaved()).toHaveLength(0);
    expect(screen.getByLabelText('Novo passo')).toHaveFocus();
    expect(sent).toHaveLength(2);
  });

  it('sends nothing without internet and leaves the text in the field', async () => {
    await renderPage();
    setOnline(false);
    const field = screen.getByLabelText('Novo passo');
    await userEvent.type(field, 'Passo A{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sem internet: o passo não foi salvo.',
    );
    expect(field).toHaveValue('Passo A');
    setOnline(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(sent).toEqual([]);
    expect(unsaved()).toHaveLength(0);
  });

  it('does not try a kept text again without internet', async () => {
    refusesNewSteps();
    await renderPage();
    await userEvent.type(screen.getByLabelText('Novo passo'), 'Passo A{Enter}');
    await waitFor(() => expect(unsaved()).toHaveLength(1));
    setOnline(false);
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo: Passo A' }));
    expect(await screen.findByText('Sem internet: o passo não foi salvo.')).toBeInTheDocument();
    setOnline(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(sent).toHaveLength(1);
    expect(unsaved()).toHaveLength(1);
  });

  it('shows what waits for the connection, and creates it once when it returns', async () => {
    const release = slowly();
    await renderPage();
    await userEvent.type(screen.getByLabelText('Novo passo'), 'Passo A{Enter}Passo B{Enter}');
    expect(unsaved()).toHaveLength(0);
    setOnline(false);
    release();
    await waitFor(() => expect(texts()).toContain('Passo A'));
    expect(unsaved()).toHaveLength(1);
    expect(unsaved()[0]).toHaveTextContent('Passo B');
    expect(screen.queryByRole('button', { name: /^Tentar de novo/ })).not.toBeInTheDocument();
    act(() => screen.getByLabelText('Novo passo').blur());
    setOnline(true);
    await waitFor(() => expect(unsaved()).toHaveLength(0));
    expect(texts().filter((text) => text === 'Passo B')).toHaveLength(1);
    expect(sent.map(([, , body]) => body)).toEqual([{ text: 'Passo A' }, { text: 'Passo B' }]);
    // Nobody was at the line: it leaves without calling the keyboard.
    expect(document.body).toHaveFocus();
  });

  it('never creates a text discarded while it waited for the connection', async () => {
    const release = slowly();
    await renderPage();
    const field = screen.getByLabelText('Novo passo');
    await userEvent.type(field, 'Passo A{Enter}Passo B{Enter}Passo C{Enter}');
    setOnline(false);
    release();
    await waitFor(() => expect(texts()).toContain('Passo A'));
    await userEvent.click(screen.getByRole('button', { name: 'Descartar: Passo B' }));
    setOnline(true);
    await waitFor(() => expect(texts()).toContain('Passo C'));
    expect(sent.map(([, , body]) => body)).toEqual([{ text: 'Passo A' }, { text: 'Passo C' }]);
    expect(unsaved()).toHaveLength(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('menu of a step', () => {
  it.each<[string, ProjectStep, ProjectStep[]]>([
    ['Fazer primeiro', menuPage, [menuPage, form, photos]],
    ['Subir', menuPage, [form, menuPage, photos]],
    ['Descer', form, [photos, form, menuPage]],
  ])('"%s" sends every open step in the new order', async (action, step, order) => {
    setSteps([...project.steps, done(51, 'Montar a página inicial')]);
    await renderPage();
    await choose(step, action);
    await waitFor(() => expect(rows('O que falta')[order.indexOf(step)]).toBe(rowOf(step)));
    expect(sent).toEqual([['PUT', 'order', { stepIds: order.map(({ id }) => id) }]]);
    expect(
      screen.getByText(`${step.text}: posição ${order.indexOf(step) + 1} de 3`),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Mais ações: ${step.text}` })).toHaveFocus();
  });

  it('offers nothing while the step is saving', async () => {
    slowly();
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: `Feito: ${photos.text}` }));
    const items = (await openMenu(photos)).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Editar',
      'Fazer primeiro',
      'Subir',
      'Descer',
      'Apagar',
    ]);
    for (const item of items) expect(item).toBeDisabled();
  });

  it('counts quick moves from the order the previous one left', async () => {
    const release = slowly();
    await renderPage();
    await choose(menuPage, 'Subir');
    await choose(menuPage, 'Subir');
    release();
    await waitFor(() => expect(rows('O que falta')[0]).toBe(rowOf(menuPage)));
    expect(sent.at(-1)).toEqual(['PUT', 'order', { stepIds: [menuPage.id, form.id, photos.id] }]);
  });

  it('offers no move that leads nowhere', async () => {
    await renderPage();
    let menu = await openMenu(form);
    expect(menu.getByRole('menuitem', { name: 'Fazer primeiro' })).toBeDisabled();
    expect(menu.getByRole('menuitem', { name: 'Subir' })).toBeDisabled();
    expect(menu.getByRole('menuitem', { name: 'Descer' })).toBeEnabled();
    await userEvent.keyboard('{Escape}');
    menu = await openMenu(menuPage);
    expect(menu.getByRole('menuitem', { name: 'Fazer primeiro' })).toBeEnabled();
    expect(menu.getByRole('menuitem', { name: 'Subir' })).toBeEnabled();
    expect(menu.getByRole('menuitem', { name: 'Descer' })).toBeDisabled();
  });

  it('shows the real list when it changed elsewhere', async () => {
    server.use(
      http.put(`${PROJECT_URL}/steps/order`, () => {
        setSteps([photos, form]);
        return failure(409, 'STEPS_CHANGED', 'A lista de passos mudou. Confira e tente de novo.');
      }),
    );
    await renderPage();
    await choose(menuPage, 'Subir');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A lista de passos mudou. Confira e tente de novo.',
    );
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(rows('O que falta')[0]).toBe(rowOf(photos));
  });

  it('edits the text in place: Enter saves and the keyboard returns to the line', async () => {
    await renderPage();
    await choose(photos, 'Editar');
    const field = screen.getByLabelText('Texto do passo');
    expect(field).toHaveFocus();
    expect(field).toHaveValue('Trocar as fotos');
    await userEvent.clear(field);
    await userEvent.type(field, 'Trocar as fotos do balcão{Enter}');
    const text = await screen.findByText('Trocar as fotos do balcão');
    expect(sent).toEqual([['PATCH', photos.id, { text: 'Trocar as fotos do balcão' }]]);
    await waitFor(() => expect(text.closest('li')).toHaveFocus());
    expect(screen.queryByLabelText('Texto do passo')).not.toBeInTheDocument();
  });

  it.each(['Escape', 'Cancelar'])('gives up the edit with %s', async (way) => {
    await renderPage();
    await choose(photos, 'Editar');
    await userEvent.type(screen.getByLabelText('Texto do passo'), ' novas');
    if (way === 'Escape') await userEvent.keyboard('{Escape}');
    else await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(rowOf(photos)).toHaveFocus();
    expect(sent).toEqual([]);
  });

  it('keeps the editor open with the reason when the text is refused', async () => {
    server.use(
      http.patch(`${PROJECT_URL}/steps/:id`, () =>
        failure(500, 'INTERNAL_ERROR', 'Algo deu errado.'),
      ),
    );
    await renderPage();
    await choose(photos, 'Editar');
    const field = screen.getByLabelText('Texto do passo');
    await userEvent.clear(field);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByText('Escreva o passo')).toBeInTheDocument();
    await userEvent.type(field, 'Trocar tudo{Enter}');
    expect(await screen.findByText('Algo deu errado.')).toBeInTheDocument();
    expect(field).toHaveValue('Trocar tudo');
  });

  it('deletes only after confirming and moves the keyboard to the following step', async () => {
    await renderPage();
    await choose(form, 'Apagar');
    const dialog = await screen.findByRole('dialog', { name: 'Apagar este passo?' });
    expect(sent).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(sent).toEqual([['DELETE', form.id, null]]);
    expect(rowOf(photos)).toHaveFocus();
  });

  it('deletes once with a double click on the sheet that is closing', async () => {
    await renderPage();
    await choose(form, 'Apagar');
    const dialog = await screen.findByRole('dialog', { name: 'Apagar este passo?' });
    await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(sent).toEqual([['DELETE', form.id, null]]);
  });

  it.each(['Editar', 'Apagar'])(
    '"%s" does not pull the keyboard back once the person has moved on',
    async (action) => {
      const release = slowly();
      const { queryClient } = await renderPage();
      await choose(form, action);
      if (action === 'Editar') {
        await userEvent.type(screen.getByLabelText('Texto do passo'), ' antigo{Enter}');
      } else {
        const dialog = await screen.findByRole('dialog', { name: 'Apagar este passo?' });
        await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
      }
      const field = screen.getByLabelText('Novo passo');
      await userEvent.click(field);
      release();
      await waitFor(() => expect(screen.queryByText(form.text)).not.toBeInTheDocument());
      await waitFor(() =>
        expect(screen.queryByLabelText('Texto do passo')).not.toBeInTheDocument(),
      );
      expect(field).toHaveFocus();
      // Leaving the field later must not send the page to a line either.
      act(() => field.blur());
      const refreshed = { ...project, goal: 'Abrir em janeiro' };
      act(() => void queryClient.setQueryData(queryKeys.projects.detail(bakery.id), refreshed));
      await screen.findByText('Meta: Abrir em janeiro');
      expect(document.body).toHaveFocus();
    },
  );

  it('keeps the step when the deletion is cancelled', async () => {
    await renderPage();
    await choose(form, 'Apagar');
    const dialog = await screen.findByRole('dialog', { name: 'Apagar este passo?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([]);
    expect(screen.getByRole('button', { name: `Mais ações: ${form.text}` })).toHaveFocus();
  });
});

describe('steps already done', () => {
  const finished = Array.from({ length: 7 }, (_, index) => done(51 + index, `Etapa ${index + 1}`));

  it('shows the five latest, and all of them on request', async () => {
    setSteps([form, ...finished]);
    await renderPage();
    expect(rows('Feito (7)')).toHaveLength(5);
    expect(rows('Feito (7)')[0]).toHaveTextContent('Etapa 1 · 20/12/2026');
    await userEvent.click(screen.getByRole('button', { name: 'Ver todos (7)' }));
    expect(rows('Feito (7)')).toHaveLength(7);
    expect(rows('Feito (7)')[5]).toHaveFocus();
    expect(screen.queryByRole('button', { name: /Ver todos/ })).not.toBeInTheDocument();
  });

  it('has no button when five or less are done, and never a stamp', async () => {
    setSteps([form, ...finished.slice(0, 5)]);
    await renderPage();
    expect(rows('Feito (5)')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /Ver todos/ })).not.toBeInTheDocument();
    expect(within(section('Feito (5)')).queryByRole('img')).toBeNull();
  });

  it('reopens a step, which becomes the next one and takes the keyboard', async () => {
    setSteps([form, ...finished.slice(0, 2)]);
    await renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Reabrir: Etapa 1' }));
    await waitFor(() => expect(rows('O que falta')).toHaveLength(2));
    expect(sent).toEqual([['PATCH', finished[0]!.id, { done: false }]]);
    expect(rows('O que falta')[0]).toHaveTextContent('Próximo Etapa 1');
    expect(rows('O que falta')[0]).toHaveFocus();
  });
});
