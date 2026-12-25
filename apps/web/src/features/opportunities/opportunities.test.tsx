import type { Opportunity } from '@segundo-cerebro/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { queryKeys } from '@/lib/query-client';
import { opportunityFixture, uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { OpportunitiesScreen } from './opportunities-screen';

const NOW = '2026-12-10T12:00:00.000Z';
const TODAY = '2026-12-10';
const ME = { id: uuid(1), email: 'ana@example.com', name: 'Ana', timezone: 'America/Manaus' };

const item = (seed: number, overrides: Partial<Opportunity> = {}) =>
  opportunityFixture({ id: uuid(seed), ...overrides });

const silentA = item(81, { appliedOn: '2026-11-22' });
const silentB = item(82, {
  organization: 'Empresa B',
  title: 'Dev júnior',
  appliedOn: '2026-11-29',
});
const toDecide = item(83, {
  organization: 'Empresa D',
  title: 'Estágio web',
  stage: 'TO_DECIDE',
  appliedOn: null,
  score: 82,
});
const exam = item(84, {
  kind: 'EXAM',
  organization: 'Órgão X',
  title: 'Analista de TI',
  stage: 'TO_DECIDE',
  appliedOn: null,
  closesOn: '2026-12-28',
});
const interview = item(85, {
  organization: 'Empresa C',
  title: 'Dev júnior',
  stage: 'INTERVIEW',
  eventOn: '2026-12-11',
  eventTime: '14:00',
});
const waiting = item(86, { organization: 'Empresa E', title: 'Dev full stack' });
const offer = item(87, { organization: 'Empresa F', stage: 'OFFER' });
const refused = item(88, {
  organization: 'Empresa G',
  outcome: 'REJECTED',
  closedOn: '2026-12-01',
});

let list: Opportunity[];
let patches: { id: string; body: unknown }[];

/** What the API does with a patch, as far as this screen is concerned. */
function patched(
  current: Opportunity,
  { replied, ...body }: Partial<Opportunity> & { replied?: true },
) {
  const next = { ...current, ...body };
  const answered =
    replied ||
    (next.stage !== current.stage && (next.stage === 'INTERVIEW' || next.stage === 'OFFER'));
  return {
    ...next,
    closedOn: next.outcome ? TODAY : null,
    appliedOn: next.stage === 'TO_DECIDE' ? null : (next.appliedOn ?? TODAY),
    repliedOn: answered ? TODAY : next.repliedOn,
  };
}

/** Refused by the API: news of a closed item, without a new outcome. */
const refusedAsClosed = (
  current: Opportunity | undefined,
  body: Partial<Opportunity> & { replied?: true },
) =>
  current?.outcome &&
  body.outcome === undefined &&
  (body.replied || (body.stage ?? current.stage) !== current.stage);

const failWith = (message: string) =>
  http.patch(`${API}/opportunities/:id`, () =>
    HttpResponse.json({ statusCode: 500, code: 'INTERNAL', message }, { status: 500 }),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  list = [];
  patches = [];
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(ME)),
    http.get(`${API}/opportunities`, () => HttpResponse.json(list)),
    http.patch(`${API}/opportunities/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Partial<Opportunity>;
      patches.push({ id: String(params.id), body });
      const current = list.find((o) => o.id === params.id);
      if (refusedAsClosed(current, body)) {
        return HttpResponse.json(
          {
            statusCode: 409,
            code: 'CLOSED_OPPORTUNITY',
            message: 'Este item está encerrado. Reabra antes.',
          },
          { status: 409 },
        );
      }
      list = list.map((o) => (o.id === params.id ? patched(o, body) : o));
      return HttpResponse.json(list.find((o) => o.id === params.id));
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
});

const headings = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
const group = async (name: string) =>
  (await screen.findByRole('heading', { level: 2, name })).closest('section')!;
const rowLink = (name: string) => screen.getByRole('link', { name: new RegExp(name) });
const row = (name: string) => rowLink(name).closest('li')!;
const button = (name: RegExp | string) => screen.getByRole('button', { name });
const buttonsOf = (name: string) =>
  within(row(name))
    .queryAllByRole('button')
    .map((element) => [element.textContent, element.getAttribute('aria-label')]);

async function show(...items: Opportunity[]) {
  list = items;
  const view = renderWithProviders(<OpportunitiesScreen />);
  await screen.findAllByRole('heading', { level: 2 });
  // The account arriving late would render the list again.
  await waitFor(() => expect(view.queryClient.isFetching()).toBe(0));
  return view;
}

describe('groups', () => {
  it('shows each item in its group, in the order of what it needs', async () => {
    await show(refused, waiting, toDecide, exam, silentB, silentA, interview, offer);
    expect(headings()).toEqual([
      'Proposta (1)',
      'Próximos 7 dias (1)',
      'Sem resposta (2)',
      'Para decidir (2)',
      'Aguardando (1)',
      'Encerradas (1)',
    ]);
    const texts = screen.getAllByRole('listitem').map((li) => within(li).getByRole('link'));
    expect(texts.map((link) => link.textContent)).toEqual([
      'Empresa F · Estágio full stackProposta recebida',
      'Empresa C · Dev júniorEntrevista amanhã, 14:00',
      'Empresa A · Estágio full stackSem resposta há 18 dias',
      'Empresa B · Dev júniorSem resposta há 11 dias',
      'Órgão X · Analista de TIInscrição até 28/12',
      'Empresa D · Estágio webNota 82',
      'Empresa E · Dev full stackAplicada há 4 dias',
    ]);
    expect(rowLink('Empresa C')).toHaveAttribute('href', `/vagas/${interview.id}`);
  });

  it('offers only what each group needs, naming the company', async () => {
    await show(waiting, toDecide, exam, silentA, interview, offer);
    expect(buttonsOf('Empresa A')).toEqual([
      ['Respondeu', 'Respondeu: Empresa A, Estágio full stack'],
      ['Encerrar', 'Encerrar: Empresa A, Estágio full stack'],
    ]);
    expect(buttonsOf('Empresa D')).toEqual([
      ['Me candidatei', 'Me candidatei: Empresa D, Estágio web'],
      ['Não me interessa', 'Não me interessa: Empresa D, Estágio web'],
    ]);
    expect(buttonsOf('Órgão X')).toEqual([
      ['Me inscrevi', 'Me inscrevi: Órgão X, Analista de TI'],
      ['Não me interessa', 'Não me interessa: Órgão X, Analista de TI'],
    ]);
    for (const name of ['Empresa C', 'Empresa E', 'Empresa F']) expect(buttonsOf(name)).toEqual([]);
  });

  it('leaves out the line of an item with nothing to say', async () => {
    await show({ ...toDecide, score: null });
    expect(rowLink('Empresa D').textContent).toBe('Empresa D · Estágio web');
  });

  it('keeps the closed ones folded until asked', async () => {
    await show(waiting, refused);
    const toggle = button('Mostrar encerradas');
    expect(toggle).toHaveTextContent('Mostrar');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: /Empresa G/ })).not.toBeInTheDocument();
    await userEvent.click(toggle);
    expect(rowLink('Empresa G')).toHaveTextContent('Recusada');
    expect(buttonsOf('Empresa G')).toEqual([]);
    await userEvent.click(button('Esconder encerradas'));
    expect(screen.queryByRole('link', { name: /Empresa G/ })).not.toBeInTheDocument();
  });

  it('follows the day when the app comes back the next morning', async () => {
    await show(interview);
    vi.setSystemTime(new Date('2026-12-11T12:00:00.000Z'));
    act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
    expect(await screen.findByText('Entrevista hoje, 14:00')).toBeInTheDocument();
  });
});

describe('filter', () => {
  it('shows only the chosen kind', async () => {
    await show(waiting, toDecide, exam);
    await userEvent.click(screen.getByRole('radio', { name: 'Concursos' }));
    expect(headings()).toEqual(['Para decidir (1)']);
    expect(rowLink('Órgão X')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Vagas' }));
    expect(headings()).toEqual(['Para decidir (1)', 'Aguardando (1)']);
    expect(screen.queryByRole('link', { name: /Órgão X/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Todas' }));
    expect(headings()).toEqual(['Para decidir (2)', 'Aguardando (1)']);
  });

  it('only exists when there are both kinds, and hides nothing once it is gone', async () => {
    const { queryClient } = await show(waiting, exam);
    await userEvent.click(screen.getByRole('radio', { name: 'Concursos' }));
    act(() => void queryClient.setQueryData(queryKeys.opportunities.list, [waiting]));
    expect(await screen.findByRole('link', { name: /Empresa E/ })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });
});

describe('applying', () => {
  it.each([
    ['Me candidatei', 'Empresa D', toDecide, 'Órgão X'],
    ['Me inscrevi', 'Órgão X', exam, 'Empresa D'],
  ])('"%s" moves the row, says so and goes on to the next', async (label, name, target, next) => {
    await show(toDecide, exam);
    await userEvent.click(button(new RegExp(`^${label}`)));
    expect(await screen.findByText(`${name} agora está em Aguardando.`)).toBeInTheDocument();
    expect(patches).toEqual([{ id: target.id, body: { stage: 'APPLIED' } }]);
    expect(await group('Aguardando (1)')).toContainElement(rowLink(name));
    await waitFor(() => expect(rowLink(next)).toHaveFocus());
  });

  it('lands on the row in its new group after the last one', async () => {
    await show(toDecide);
    // A tap does not focus the button in every browser (Safari).
    fireEvent.click(button(/^Me candidatei/));
    const moved = await group('Aguardando (1)');
    await waitFor(() => expect(within(moved).getByRole('link')).toHaveFocus());
  });

  it('leaves the focus of someone who has moved on', async () => {
    await show(toDecide, exam, waiting);
    fireEvent.click(button(/^Me candidatei/));
    rowLink('Empresa E').focus();
    await group('Aguardando (2)');
    expect(rowLink('Empresa E')).toHaveFocus();
  });

  it('ignores the second half of a double tap', async () => {
    await show(toDecide, exam);
    fireEvent.click(button(/^Me inscrevi/), { detail: 2 });
    fireEvent.click(button(/^Não me interessa: Empresa D/), { detail: 2 });
    fireEvent.click(button(/^Me candidatei/), { detail: 1 });
    fireEvent.click(button(/^Me candidatei/), { detail: 1 });
    expect(button(/^Não me interessa: Empresa D/)).toHaveAttribute('aria-disabled', 'true');
    await group('Aguardando (1)');
    expect(patches).toEqual([{ id: toDecide.id, body: { stage: 'APPLIED' } }]);
  });

  it('keeps the row and the focus, and says why, when it fails', async () => {
    await show(toDecide);
    server.use(failWith('Algo deu errado no servidor.'));
    await userEvent.click(button(/^Me candidatei/));
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(headings()).toEqual(['Para decidir (1)']);
    expect(button(/^Me candidatei/)).toHaveFocus();
    expect(button(/^Me candidatei/)).not.toHaveAttribute('aria-disabled');
  });
});

describe('closing', () => {
  it.each([
    ['Encerrar', silentA, 'NO_REPLY', 'não respondeu', 'Sem resposta (2)', silentB],
    ['Não me interessa', toDecide, 'NOT_INTERESTED', 'não me interessa', 'Para decidir (2)', exam],
  ])(
    '"%s" keeps the row in place, with a way back',
    async (label, target, outcome, text, title, other) => {
      const { queryClient } = await show(refused, target, other);
      const order = () => screen.getAllByRole('link').map((link) => link.id);
      const before = order();
      const name = target.organization;
      await userEvent.click(button(new RegExp(`^${label}: ${name}`)));
      expect(await screen.findByText(`Encerrada: ${text}`)).toBeInTheDocument();
      expect(patches).toEqual([{ id: target.id, body: { outcome } }]);
      await waitFor(() => expect(button(`Desfazer: ${name}, ${target.title}`)).toHaveFocus());

      // The list read again does not move it, nor count it twice.
      await act(() => queryClient.refetchQueries({ queryKey: queryKeys.opportunities.list }));
      expect(order()).toEqual(before);
      expect(headings()).toEqual([title, 'Encerradas (1)']);
      await userEvent.click(button('Mostrar encerradas'));
      expect(screen.getAllByRole('link', { name: new RegExp(name) })).toHaveLength(1);
      expect(buttonsOf(name)).toEqual([['Desfazer', `Desfazer: ${name}, ${target.title}`]]);
    },
  );

  it('brings the row back with "Desfazer"', async () => {
    await show(silentA, silentB);
    await userEvent.click(button(/^Encerrar: Empresa A/));
    await userEvent.click(await screen.findByRole('button', { name: /^Desfazer/ }));
    await waitFor(() => expect(rowLink('Empresa A')).toHaveFocus());
    expect(patches.at(-1)).toEqual({ id: silentA.id, body: { outcome: null } });
    expect(rowLink('Empresa A')).toHaveTextContent('Sem resposta há 18 dias');
    expect(buttonsOf('Empresa A').map(([text]) => text)).toEqual(['Respondeu', 'Encerrar']);
    expect(headings()).toEqual(['Sem resposta (2)']);
  });

  it('keeps a group whose rows were all just closed', async () => {
    await show(silentA, silentB);
    await userEvent.click(button(/^Encerrar: Empresa A/));
    await userEvent.click(button(/^Encerrar: Empresa B/));
    await waitFor(() => expect(screen.getAllByText('Encerrada: não respondeu')).toHaveLength(2));
    expect(headings()).toEqual(['Sem resposta (2)']);
  });

  it('files the row under Encerradas on the next visit', async () => {
    const { unmount } = await show(silentA);
    await userEvent.click(button(/^Encerrar/));
    await screen.findByText('Encerrada: não respondeu');
    unmount();
    await show(...list);
    expect(headings()).toEqual(['Encerradas (1)']);
  });

  it('is not undone, nor repeated on another row, by a double tap', async () => {
    await show(silentA, silentB);
    await userEvent.dblClick(button(/^Encerrar: Empresa A/));
    fireEvent.click(await screen.findByRole('button', { name: /^Desfazer/ }), { detail: 2 });
    fireEvent.click(button(/^Encerrar: Empresa B/), { detail: 2 });
    await userEvent.click(button(/^Encerrar: Empresa B/));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches).toEqual([
      { id: silentA.id, body: { outcome: 'NO_REPLY' } },
      { id: silentB.id, body: { outcome: 'NO_REPLY' } },
    ]);
  });

  it('keeps the row and says why when closing or undoing fails', async () => {
    await show(silentA);
    server.use(failWith('Sem conexão com o banco.'));
    await userEvent.click(button(/^Encerrar/));
    expect(await screen.findByText('Sem conexão com o banco.')).toBeInTheDocument();
    expect(rowLink('Empresa A')).toHaveTextContent('Sem resposta há 18 dias');
    expect(button(/^Encerrar/)).toHaveFocus();
  });

  it('stays closed, with the focus, when undoing fails', async () => {
    await show(silentA);
    await userEvent.click(button(/^Encerrar/));
    const undo = await screen.findByRole('button', { name: /^Desfazer/ });
    server.use(failWith('Sem conexão com o banco.'));
    await userEvent.click(undo);
    expect(await screen.findByText('Sem conexão com o banco.')).toBeInTheDocument();
    expect(screen.getByText('Encerrada: não respondeu')).toBeInTheDocument();
    expect(button(/^Desfazer/)).toHaveFocus();
  });
});

describe('"Respondeu"', () => {
  const open = async (name = 'Empresa A') => {
    await userEvent.click(button(new RegExp(`^Respondeu: ${name}`)));
    return within(await screen.findByRole('dialog', { name: `Resposta de ${name}` }));
  };
  const choose = (sheet: Awaited<ReturnType<typeof open>>, name: string) =>
    userEvent.click(sheet.getByRole('radio', { name }));
  const save = (sheet: Awaited<ReturnType<typeof open>>) =>
    userEvent.click(sheet.getByRole('button', { name: 'Salvar' }));

  it('asks what came, and saves nothing before an answer', async () => {
    await show(silentA);
    const sheet = await open();
    expect(sheet.getByRole('group', { name: 'O que veio?' })).toBeInTheDocument();
    expect(sheet.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent)).toEqual(
      ['Entrevista', 'Proposta', 'Recusada', 'Outra resposta'],
    );
    expect(sheet.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    expect(sheet.queryByLabelText('Data')).not.toBeInTheDocument();
  });

  it.each([
    ['Proposta', { stage: 'OFFER' }, 'Proposta'],
    ['Recusada', { replied: true, outcome: 'REJECTED' }, 'Encerradas'],
    ['Outra resposta', { replied: true }, 'Aguardando'],
    [
      'Entrevista',
      { replied: true, stage: 'INTERVIEW', eventOn: null, eventTime: null },
      'Aguardando',
    ],
  ])('saves "%s" and moves the row', async (answer, body, title) => {
    await show(silentA, silentB);
    const sheet = await open();
    await choose(sheet, answer);
    await save(sheet);
    expect(await screen.findByText(`Empresa A agora está em ${title}.`)).toBeInTheDocument();
    expect(patches).toEqual([{ id: silentA.id, body }]);
    await group(`${title} (1)`);
    await waitFor(() => expect(rowLink('Empresa B')).toHaveFocus());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('saves the day and the time of the interview', async () => {
    await show(silentA);
    const sheet = await open();
    await choose(sheet, 'Entrevista');
    await userEvent.type(sheet.getByLabelText('Data'), '2026-12-14');
    await userEvent.type(sheet.getByLabelText('Hora'), '14:00');
    await save(sheet);
    const soon = await group('Próximos 7 dias (1)');
    expect(soon).toHaveTextContent('Entrevista em 4 dias, 14:00');
    expect(patches[0]?.body).toEqual({
      replied: true,
      stage: 'INTERVIEW',
      eventOn: '2026-12-14',
      eventTime: '14:00',
    });
    await waitFor(() => expect(within(soon).getByRole('link')).toHaveFocus());
  });

  // Otherwise the new interview would show the day or the time of the one before.
  it('counts a second interview as a reply, and forgets the date of the first', async () => {
    await show({ ...interview, appliedOn: '2026-11-10', eventOn: '2026-11-20' });
    const sheet = await open('Empresa C');
    await choose(sheet, 'Entrevista');
    await save(sheet);
    expect(await screen.findByText('Empresa C agora está em Aguardando.')).toBeInTheDocument();
    expect(await group('Aguardando (1)')).toHaveTextContent('Entrevista sem data');
    await waitFor(() => expect(headings()).toEqual(['Aguardando (1)']));
  });

  it('asks for the date of a time', async () => {
    await show(silentA);
    const sheet = await open();
    await choose(sheet, 'Entrevista');
    await userEvent.type(sheet.getByLabelText('Hora'), '14:00');
    await save(sheet);
    expect(await sheet.findByText('Informe a data para usar a hora')).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('goes to the closed ones when the last row was refused', async () => {
    await show(silentA);
    const sheet = await open();
    await choose(sheet, 'Recusada');
    await save(sheet);
    await group('Encerradas (1)');
    await waitFor(() => expect(button('Mostrar encerradas')).toHaveFocus());
  });

  it('files a refusal under Encerradas even after an undone close', async () => {
    await show(silentA);
    await userEvent.click(button(/^Encerrar/));
    await userEvent.click(await screen.findByRole('button', { name: /^Desfazer/ }));
    await screen.findByRole('button', { name: /^Respondeu/ });
    const sheet = await open();
    await choose(sheet, 'Recusada');
    await save(sheet);
    await waitFor(() => expect(headings()).toEqual(['Encerradas (1)']));
  });

  it('keeps the answer and says why when it fails', async () => {
    await show(silentA);
    server.use(failWith('Algo deu errado no servidor.'));
    const sheet = await open();
    await choose(sheet, 'Proposta');
    await save(sheet);
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(sheet.getByRole('radio', { name: 'Proposta' })).toBeChecked();
    expect(headings()).toContain('Sem resposta (1)');
  });

  it('says so, and shows the item as closed, when it was closed elsewhere', async () => {
    await show(silentA);
    list = [{ ...silentA, outcome: 'NO_REPLY', closedOn: TODAY }];
    const sheet = await open();
    await choose(sheet, 'Entrevista');
    await save(sheet);
    expect(await screen.findByText('Este item está encerrado. Reabra antes.')).toBeInTheDocument();
    await group('Encerradas (1)');
    expect(headings()).not.toContain('Sem resposta (1)');
    expect(sheet.getByRole('radio', { name: 'Entrevista' })).toBeChecked();
  });

  it.each([
    ['Encerrar', /^Encerrar: Empresa A/, 'Encerrada: não respondeu'],
    ['Me candidatei', /^Me candidatei/, 'Empresa D agora está em Aguardando.'],
  ])('keeps the focus in the sheet when "%s" ends behind it', async (_, pressed, done) => {
    await show(silentA, silentB, toDecide);
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.patch(`${API}/opportunities/:id`, async ({ request, params }) => {
        const body = (await request.json()) as Partial<Opportunity>;
        patches.push({ id: String(params.id), body });
        await answered;
        list = list.map((o) => (o.id === params.id ? patched(o, body) : o));
        return HttpResponse.json(list.find((o) => o.id === params.id));
      }),
    );
    await userEvent.click(button(pressed));
    const sheet = await open('Empresa B');
    await choose(sheet, 'Proposta');
    answer();
    await screen.findByText(done);
    // Time for a late move of the focus, which must not come.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(sheet.getByRole('radio', { name: 'Proposta' })).toHaveFocus();
    await userEvent.click(sheet.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(sheet.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(button(/^Respondeu: Empresa B/)).toHaveFocus());
    expect(patches).toHaveLength(1);
  });

  it('gives the focus back when given up', async () => {
    await show(silentA, silentB);
    const sheet = await open();
    await userEvent.click(sheet.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(button(/^Respondeu: Empresa A/)).toHaveFocus();
    expect(patches).toEqual([]);
  });
});

describe('without a list', () => {
  it('invites when there is nothing yet', async () => {
    renderWithProviders(<OpportunitiesScreen />);
    expect(await screen.findByText('Nenhuma vaga ainda')).toBeInTheDocument();
  });

  it('says it is loading, then why it failed, and tries again', async () => {
    server.use(
      http.get(
        `${API}/opportunities`,
        () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL', message: 'Algo deu errado no servidor.' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    list = [waiting];
    renderWithProviders(<OpportunitiesScreen />);
    expect(screen.getByRole('status', { name: 'Carregando vagas' })).toBeInTheDocument();
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    await userEvent.click(button('Tentar novamente'));
    expect(await screen.findByRole('link', { name: /Empresa E/ })).toBeInTheDocument();
  });
});
