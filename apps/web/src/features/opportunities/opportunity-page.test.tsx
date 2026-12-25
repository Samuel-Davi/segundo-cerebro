import {
  createOpportunitySchema,
  outcomesFor,
  stagesFor,
  updateOpportunitySchema,
  type Opportunity,
} from '@segundo-cerebro/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { queryKeys } from '@/lib/query-client';
import { opportunityFixture, uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { OpportunitiesScreen } from './opportunities-screen';
import { OpportunityPage } from './opportunity-page';

const router = { replace: vi.fn(), push: vi.fn(), refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/vagas' }));

const NOW = '2026-12-10T12:00:00.000Z';
const TODAY = '2026-12-10';
const ME = { id: uuid(1), email: 'ana@example.com', name: 'Ana', timezone: 'America/Manaus' };

const applied = opportunityFixture();
const toDecide = opportunityFixture({ stage: 'TO_DECIDE', appliedOn: null });
const interview = opportunityFixture({
  stage: 'INTERVIEW',
  eventOn: '2026-12-14',
  eventTime: '14:00',
  repliedOn: '2026-12-08',
});
const offer = opportunityFixture({ stage: 'OFFER' });
const examToDecide = opportunityFixture({
  kind: 'EXAM',
  organization: 'Órgão X',
  title: 'Analista de TI',
  stage: 'TO_DECIDE',
  appliedOn: null,
  closesOn: '2026-12-28',
  eventOn: '2027-03-07',
});
const exam = { ...examToDecide, stage: 'APPLIED' as const, appliedOn: '2026-12-06' };

let list: Opportunity[];
let posts: unknown[];
let patches: unknown[];
let deletes: string[];

const failure = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });
const missing = () => failure(404, 'NOT_FOUND', 'Item não encontrado.');
const futureDate = (appliedOn?: string) =>
  appliedOn && appliedOn > TODAY
    ? failure(400, 'INVALID_DATE', 'A data da candidatura não pode ser no futuro.')
    : null;
const failWith = (message: string) =>
  http.patch(`${API}/opportunities/:id`, () => failure(500, 'INTERNAL', message));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  router.replace.mockClear();
  list = [];
  posts = [];
  patches = [];
  deletes = [];
  // The same rules as `OpportunitiesService`.
  server.use(
    http.get(`${API}/auth/me`, () => HttpResponse.json(ME)),
    http.get(`${API}/opportunities`, () => HttpResponse.json(list)),
    http.get(`${API}/opportunities/:id`, ({ params }) => {
      const found = list.find((o) => o.id === params.id);
      return found ? HttpResponse.json(found) : missing();
    }),
    http.post(`${API}/opportunities`, async ({ request }) => {
      const body = await request.json();
      posts.push(body);
      const input = createOpportunitySchema.parse(body);
      const refused = futureDate(input.appliedOn);
      if (refused) return refused;
      const created = opportunityFixture({
        ...input,
        id: uuid(90),
        appliedOn: input.stage === 'TO_DECIDE' ? null : (input.appliedOn ?? TODAY),
        createdAt: NOW,
      });
      list = [created, ...list];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(`${API}/opportunities/:id`, async ({ request, params }) => {
      const body = await request.json();
      patches.push(body);
      const current = list.find((o) => o.id === params.id);
      if (!current) return missing();
      const { replied, ...input } = updateOpportunitySchema.parse(body);
      const refused = futureDate(input.appliedOn);
      if (refused) return refused;
      if (
        current.outcome &&
        input.outcome === undefined &&
        (replied || (input.stage ?? current.stage) !== current.stage)
      ) {
        return failure(409, 'CLOSED_OPPORTUNITY', 'Este item está encerrado. Reabra antes.');
      }
      const next = { ...current, ...input };
      if (!stagesFor(next.kind).includes(next.stage) || (replied && next.stage === 'TO_DECIDE')) {
        return failure(400, 'INVALID_STAGE', 'Essa etapa não vale para este tipo.');
      }
      if (next.outcome && !outcomesFor(next.kind, next.stage).includes(next.outcome)) {
        return failure(400, 'INVALID_OUTCOME', 'Esse resultado não vale para este item.');
      }
      const decided = next.stage !== 'TO_DECIDE';
      const answered =
        replied ||
        (next.stage !== current.stage && (next.stage === 'INTERVIEW' || next.stage === 'OFFER'));
      const updated: Opportunity = {
        ...next,
        closedOn: next.outcome && (next.outcome === current.outcome ? current.closedOn : TODAY),
        appliedOn: decided ? (next.appliedOn ?? TODAY) : null,
        repliedOn: decided ? (answered ? TODAY : current.repliedOn) : null,
        eventTime: next.eventOn ? next.eventTime : null,
      };
      list = list.map((o) => (o.id === updated.id ? updated : o));
      return HttpResponse.json(updated);
    }),
    http.delete(`${API}/opportunities/:id`, ({ params }) => {
      deletes.push(String(params.id));
      if (!list.some((o) => o.id === params.id)) return missing();
      list = list.filter((o) => o.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
});

const button = (name: string) => screen.getByRole('button', { name });
const situation = () => document.getElementById('situacao')!;
const actions = () =>
  within(screen.getByRole('heading', { level: 1 }).parentElement!.parentElement!)
    .getAllByRole('button')
    .map((element) => element.textContent);
const term = (name: string) => screen.queryByText(name, { selector: 'dt' })?.nextElementSibling;
const dialogGone = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

async function show(item: Opportunity) {
  list = [item];
  const view = renderWithProviders(<OpportunityPage id={item.id} />);
  await screen.findByRole('heading', { level: 1, name: item.organization });
  await waitFor(() => expect(view.queryClient.isFetching()).toBe(0));
  return view;
}

type Form = ReturnType<typeof within>;
const save = (form: Form) => userEvent.click(form.getByRole('button', { name: 'Salvar' }));

describe('adding', () => {
  const open = async () => {
    const view = renderWithProviders(<OpportunitiesScreen />);
    await waitFor(() => expect(view.queryClient.isFetching()).toBe(0));
    await userEvent.click(screen.getAllByRole('button', { name: 'Adicionar' })[0]!);
    const form = within(await screen.findByRole('dialog', { name: 'Adicionar vaga ou concurso' }));
    return { ...view, form };
  };

  it('adds a job, sending only what was filled', async () => {
    const { form } = await open();
    expect(form.getByLabelText('Tipo')).toHaveDisplayValue('Vaga');
    expect(form.getByLabelText('Tipo')).toHaveFocus();
    await userEvent.type(form.getByLabelText('Empresa'), ' Empresa Z ');
    await userEvent.type(form.getByLabelText('Cargo'), 'Dev júnior');
    await userEvent.type(form.getByLabelText('Link'), 'https://example.com/vaga');
    expect(form.queryByLabelText(/entrevista/)).not.toBeInTheDocument();
    expect(form.queryByLabelText(/prova/)).not.toBeInTheDocument();
    await save(form);
    expect(await screen.findByText('Vaga adicionada em Para decidir.')).toBeInTheDocument();
    expect(posts).toEqual([
      {
        kind: 'JOB',
        organization: 'Empresa Z',
        title: 'Dev júnior',
        url: 'https://example.com/vaga',
        stage: 'TO_DECIDE',
      },
    ]);
    expect(screen.getByRole('link', { name: /Empresa Z/ })).toBeInTheDocument();
    await dialogGone();
    expect(button('Adicionar')).toHaveFocus();
  });

  it('adds an exam already applied to, with every field', async () => {
    list = [applied];
    const { form } = await open();
    await userEvent.selectOptions(form.getByLabelText('Tipo'), 'Concurso');
    await userEvent.type(form.getByLabelText('Órgão'), 'Órgão X');
    await userEvent.type(form.getByLabelText('Cargo'), 'Analista de TI');
    await userEvent.type(form.getByLabelText('Local'), 'Manaus/AM');
    await userEvent.type(form.getByLabelText('Origem'), 'Indicação');
    expect(form.queryByLabelText('Data da inscrição')).not.toBeInTheDocument();
    await userEvent.click(form.getByLabelText('Já me inscrevi'));
    const day = form.getByLabelText('Data da inscrição');
    expect(day).toHaveValue(TODAY);
    expect(day).toHaveAttribute('max', TODAY);
    fireEvent.change(day, { target: { value: '2026-12-01' } });
    await userEvent.type(form.getByLabelText('Fim da inscrição'), '2026-12-28');
    await userEvent.type(form.getByLabelText('Data da prova'), '2027-03-07');
    await userEvent.type(form.getByLabelText('Hora da prova'), '08:30');
    await userEvent.type(form.getByLabelText('Anotações'), 'Levar documento');
    await save(form);
    expect(await screen.findByText('Concurso adicionado em Aguardando.')).toBeInTheDocument();
    expect(posts).toEqual([
      {
        kind: 'EXAM',
        organization: 'Órgão X',
        title: 'Analista de TI',
        place: 'Manaus/AM',
        source: 'Indicação',
        notes: 'Levar documento',
        closesOn: '2026-12-28',
        eventOn: '2027-03-07',
        eventTime: '08:30',
        stage: 'APPLIED',
        appliedOn: '2026-12-01',
      },
    ]);
  });

  it('keeps what both kinds have, and sends nothing hidden', async () => {
    const { form } = await open();
    await userEvent.selectOptions(form.getByLabelText('Tipo'), 'Concurso');
    await userEvent.type(form.getByLabelText('Órgão'), 'Empresa Z');
    await userEvent.type(form.getByLabelText('Cargo'), 'Dev');
    await userEvent.type(form.getByLabelText('Data da prova'), '2027-03-07');
    await userEvent.click(form.getByLabelText('Já me inscrevi'));
    await userEvent.selectOptions(form.getByLabelText('Tipo'), 'Vaga');
    expect(form.getByLabelText('Empresa')).toHaveValue('Empresa Z');
    expect(form.getByLabelText('Data da candidatura')).toHaveValue(TODAY);
    await userEvent.click(form.getByLabelText('Já me candidatei'));
    await save(form);
    await waitFor(() =>
      expect(posts).toEqual([
        { kind: 'JOB', organization: 'Empresa Z', title: 'Dev', stage: 'TO_DECIDE' },
      ]),
    );
  });

  it('says what is missing next to each field', async () => {
    const { form } = await open();
    await userEvent.selectOptions(form.getByLabelText('Tipo'), 'Concurso');
    await userEvent.click(form.getByLabelText('Já me inscrevi'));
    await userEvent.clear(form.getByLabelText('Data da inscrição'));
    await userEvent.type(form.getByLabelText('Hora da prova'), '08:30');
    await userEvent.type(form.getByLabelText('Link'), 'exemplo');
    await save(form);
    expect(form.getByLabelText('Órgão')).toHaveAccessibleDescription(
      'Informe a empresa ou o órgão',
    );
    expect(form.getByLabelText('Órgão')).toHaveFocus();
    expect(form.getByLabelText('Cargo')).toHaveAccessibleDescription('Informe o cargo');
    expect(form.getByLabelText('Link')).toHaveAccessibleDescription('Use um link http(s)');
    expect(form.getByLabelText('Data da inscrição')).toHaveAccessibleDescription('Informe a data');
    expect(form.getByLabelText('Data da prova')).toHaveAccessibleDescription(
      'Informe a data para usar a hora',
    );
    expect(posts).toEqual([]);
  });

  it('puts a refused application date next to its field', async () => {
    const { form } = await open();
    await userEvent.type(form.getByLabelText('Empresa'), 'Empresa Z');
    await userEvent.type(form.getByLabelText('Cargo'), 'Dev');
    await userEvent.click(form.getByLabelText('Já me candidatei'));
    fireEvent.change(form.getByLabelText('Data da candidatura'), {
      target: { value: '2026-12-11' },
    });
    await save(form);
    await waitFor(() =>
      expect(form.getByLabelText('Data da candidatura')).toHaveAccessibleDescription(
        'A data da candidatura não pode ser no futuro.',
      ),
    );
    expect(form.getByLabelText('Data da candidatura')).toHaveFocus();
  });

  it('keeps the draft after leaving the screen', async () => {
    const { form, store, unmount } = await open();
    await userEvent.type(form.getByLabelText('Empresa'), 'Empresa Z');
    unmount(); // the browser's back button
    renderWithProviders(<OpportunitiesScreen />, { store });
    await screen.findByText('Nenhuma vaga ainda');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Adicionar' })[0]!);
    const again = within(await screen.findByRole('dialog'));
    expect(again.getByText('Rascunho recuperado.')).toBeInTheDocument();
    expect(again.getByLabelText('Empresa')).toHaveValue('Empresa Z');
  });

  it('is offered by the empty list too, and gives the keyboard a place that stays', async () => {
    const { queryClient } = renderWithProviders(<OpportunitiesScreen />);
    await screen.findByText('Nenhuma vaga ainda');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const [header, empty] = screen.getAllByRole('button', { name: 'Adicionar' });
    await userEvent.click(empty!);
    const form = within(await screen.findByRole('dialog'));
    await userEvent.type(form.getByLabelText('Empresa'), 'Empresa Z');
    await userEvent.type(form.getByLabelText('Cargo'), 'Dev');
    await save(form);
    await dialogGone();
    expect(header).toHaveFocus();
  });
});

describe('editing', () => {
  const open = async (item: Opportunity) => {
    const view = await show(item);
    await userEvent.click(button('Editar'));
    const form = within(await screen.findByRole('dialog', { name: /^Editar/ }));
    return { ...view, form };
  };

  it('sends only what changed, with null for what was emptied', async () => {
    const { form, queryClient } = await open({
      ...applied,
      place: 'Remoto',
      notes: 'Falar com a Bia',
      closesOn: '2026-12-20',
    });
    expect(form.queryByLabelText('Tipo')).not.toBeInTheDocument();
    expect(form.queryByLabelText('Já me candidatei')).not.toBeInTheDocument();
    expect(form.getByLabelText('Empresa')).toHaveFocus();
    act(() =>
      queryClient.setQueryData<Opportunity>(
        queryKeys.opportunities.detail(applied.id),
        (o) => o && { ...o, source: 'Salvo em outro lugar' },
      ),
    );
    await userEvent.type(form.getByLabelText('Cargo'), ' júnior');
    await userEvent.type(form.getByLabelText('Empresa'), ' '); // nothing changed for the API
    await userEvent.clear(form.getByLabelText('Local'));
    await userEvent.clear(form.getByLabelText('Fim da candidatura'));
    fireEvent.change(form.getByLabelText('Data da candidatura'), {
      target: { value: '2026-12-01' },
    });
    await save(form);
    await waitFor(() =>
      expect(patches).toEqual([
        {
          title: 'Estágio full stack júnior',
          place: null,
          closesOn: null,
          appliedOn: '2026-12-01',
        },
      ]),
    );
    await dialogGone();
    expect(button('Editar')).toHaveFocus();
    expect(situation()).toHaveTextContent('Aplicada há 9 dias');
  });

  it('closes without a request when nothing was changed', async () => {
    const { form } = await open(applied);
    await save(form);
    await dialogGone();
    expect(patches).toEqual([]);
  });

  it.each([
    ['a job to decide', toDecide, []],
    ['a job applied to', { ...applied, eventOn: '2026-12-01' }, ['Data da candidatura']],
    [
      'a job in the interview stage',
      interview,
      ['Data da candidatura', 'Data da entrevista', 'Hora da entrevista'],
    ],
    ['a job with an offer', offer, ['Data da candidatura']],
    ['an exam to decide', examToDecide, ['Data da prova', 'Hora da prova']],
    ['an exam applied to', exam, ['Data da inscrição', 'Data da prova', 'Hora da prova']],
  ])('shows the dates of %s', async (_, item, labels) => {
    const { form } = await open(item);
    expect(form.queryAllByLabelText(/^(Data|Hora) da/).map((f) => f.id)).toEqual(
      labels.map((label) => form.getByLabelText(label).id),
    );
  });

  it('moves the interview, and asks for the date of a time', async () => {
    const { form } = await open(interview);
    await userEvent.clear(form.getByLabelText('Data da entrevista'));
    await save(form);
    expect(form.getByLabelText('Data da entrevista')).toHaveAccessibleDescription(
      'Informe a data para usar a hora',
    );
    await userEvent.type(form.getByLabelText('Data da entrevista'), '2026-12-15');
    await save(form);
    await waitFor(() => expect(patches).toEqual([{ eventOn: '2026-12-15' }]));
    expect(await screen.findByText(/Entrevista em 5 dias, 14:00/)).toBeInTheDocument();
  });

  it('does not take a half-typed date for an empty one', async () => {
    const { form } = await open({ ...applied, closesOn: '2026-12-20' });
    const closing = form.getByLabelText('Fim da candidatura');
    await userEvent.clear(closing);
    // What a browser reports for "31/02/____"; jsdom has no such state.
    Object.defineProperty(closing, 'validity', { value: { badInput: true } });
    await save(form);
    expect(closing).toHaveAccessibleDescription('Data inválida');
    expect(patches).toEqual([]);
  });

  it('keeps the draft of each item, compared with what was seen back then', async () => {
    const { form, store, unmount } = await open(applied);
    await userEvent.type(form.getByLabelText('Cargo'), ' 2');
    unmount(); // the browser's back button
    list = [{ ...applied, organization: 'Empresa renomeada', place: 'Remoto' }];
    renderWithProviders(<OpportunityPage id={applied.id} />, { store });
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const again = within(await screen.findByRole('dialog'));
    expect(again.getByLabelText('Cargo')).toHaveValue('Estágio full stack 2');
    await save(again);
    await waitFor(() => expect(patches).toEqual([{ title: 'Estágio full stack 2' }]));
  });

  it('says why in a message when the API fails, keeping the form', async () => {
    const { form } = await open(applied);
    server.use(failWith('Algo deu errado no servidor.'));
    await userEvent.type(form.getByLabelText('Cargo'), ' 2');
    await save(form);
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(form.getByLabelText('Cargo')).toHaveValue('Estágio full stack 2');
  });
});

describe('the page', () => {
  it('shows everything known about an item', async () => {
    await show({
      ...interview,
      url: 'https://www.example.com/vagas/1?origem=busca',
      place: 'Manaus/AM',
      source: 'Busca diária',
      score: 82,
      summary: 'Pede React e aceita estudante.',
      notes: 'Primeira linha\nSegunda linha',
      closesOn: '2026-12-20',
      imported: true,
    });
    expect(screen.getByText('Estágio full stack')).toBeInTheDocument();
    expect(situation()).toHaveTextContent('Vaga · Entrevista em 4 dias, 14:00');
    const link = screen.getByRole('link', { name: /^Ver em example\.com ?\(abre em outra aba\)$/ });
    expect(link).toHaveAttribute('href', 'https://www.example.com/vagas/1?origem=busca');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const details = Object.fromEntries(
      screen.getAllByRole('term').map((dt) => [dt.textContent, dt.nextSibling?.textContent]),
    );
    expect(details).toEqual({
      Etapa: 'Entrevista',
      Local: 'Manaus/AM',
      Origem: 'Busca diária',
      Nota: '82',
      'Fim da candidatura': '20/12/2026',
      'Data da candidatura': '06/12/2026',
      'Última resposta': '08/12/2026',
      Entrevista: '14/12/2026, 14:00',
    });
    const section = (name: string) =>
      screen.getByRole('heading', { level: 2, name }).closest('section');
    expect(section('Por que a busca indicou')).toHaveTextContent('Pede React e aceita estudante.');
    const notes = screen.getByText(/Primeira linha/);
    expect(notes.textContent).toBe('Primeira linha\nSegunda linha');
    expect(notes).toHaveClass('whitespace-pre-wrap');
  });

  it('leaves out what is empty', async () => {
    await show(toDecide);
    expect(situation()).toHaveTextContent('Vaga · Para decidir');
    expect(screen.getAllByRole('term').map((dt) => dt.textContent)).toEqual(['Etapa']);
    expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([]);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Vagas']);
  });

  it('names what an exam has', async () => {
    await show(exam);
    expect(situation()).toHaveTextContent('Concurso · Prova em 07/03/2027');
    expect(term('Etapa')).toHaveTextContent('Inscrito');
    expect(term('Data da inscrição')).toHaveTextContent('06/12/2026');
    expect(term('Fim da inscrição')).toHaveTextContent('28/12/2026');
    expect(term('Prova')).toHaveTextContent('07/03/2027');
  });

  it('says when a closed one ended, with the stage it was in', async () => {
    await show({ ...interview, outcome: 'REJECTED', closedOn: '2026-12-09' });
    expect(situation()).toHaveTextContent('Vaga · Recusada');
    expect(term('Etapa')).toHaveTextContent('Entrevista');
    expect(term('Encerrada em')).toHaveTextContent('09/12/2026');
    expect(screen.queryByRole('button', { name: 'Trocar etapa' })).not.toBeInTheDocument();
  });

  it.each([
    ['a job to decide', toDecide, ['Me candidatei', 'Não me interessa']],
    ['an exam to decide', examToDecide, ['Me inscrevi', 'Não me interessa']],
    [
      'one past its deadline',
      { ...toDecide, closesOn: '2026-12-01' },
      ['Me candidatei', 'Não me interessa'],
    ],
    ['a job applied to', applied, ['Respondeu', 'Encerrar']],
    ['a job in the interview stage', interview, ['Respondeu', 'Encerrar']],
    ['an exam applied to', exam, ['Encerrar']],
    ['an offer', offer, ['Encerrar']],
    ['a closed one', { ...applied, outcome: 'NO_REPLY' as const, closedOn: TODAY }, ['Reabrir']],
  ])('puts first what %s needs', async (_, item, first) => {
    await show(item);
    expect(actions()).toEqual([...first, 'Editar', 'Apagar']);
  });

  it('does not delete what came from the search', async () => {
    await show({ ...applied, imported: true });
    expect(actions()).toEqual(['Respondeu', 'Encerrar', 'Editar']);
  });

  it('says it is loading, then that it does not exist', async () => {
    renderWithProviders(<OpportunityPage id={uuid(99)} />);
    expect(screen.getByRole('status', { name: 'Carregando vaga' })).toBeInTheDocument();
    expect(await screen.findByText('Vaga não encontrada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).not.toBeInTheDocument();
  });

  it('says why it could not be read, and tries again', async () => {
    list = [applied];
    server.use(
      http.get(
        `${API}/opportunities/:id`,
        () => failure(500, 'INTERNAL', 'Algo deu errado no servidor.'),
        { once: true },
      ),
    );
    renderWithProviders(<OpportunityPage id={applied.id} />);
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    await userEvent.click(button('Tentar novamente'));
    expect(await screen.findByRole('heading', { name: 'Empresa A' })).toBeInTheDocument();
  });
});

describe('following', () => {
  it.each([
    ['Me candidatei', toDecide, { stage: 'APPLIED' }, 'Vaga · Aplicada hoje'],
    ['Me inscrevi', examToDecide, { stage: 'APPLIED' }, 'Concurso · Prova em 07/03/2027'],
    ['Não me interessa', toDecide, { outcome: 'NOT_INTERESTED' }, 'Vaga · Não me interessa'],
    [
      'Reabrir',
      { ...interview, outcome: 'REJECTED' as const, closedOn: '2026-12-09' },
      { outcome: null },
      'Vaga · Entrevista em 4 dias, 14:00',
    ],
  ])('"%s" saves with one press and says how it is now', async (label, item, body, text) => {
    await show(item);
    await userEvent.click(button(label));
    await waitFor(() => expect(situation()).toHaveTextContent(text));
    expect(patches).toEqual([body]);
    await waitFor(() => expect(situation()).toHaveFocus());
  });

  it('ignores the second half of a double tap', async () => {
    await show(toDecide);
    fireEvent.click(button('Me candidatei'), { detail: 1 });
    fireEvent.click(button('Não me interessa'), { detail: 1 });
    fireEvent.click(await screen.findByRole('button', { name: 'Respondeu' }), { detail: 2 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(patches).toEqual([{ stage: 'APPLIED' }]);
  });

  it('keeps the button and the focus, and says why, when it fails', async () => {
    await show(toDecide);
    server.use(failWith('Algo deu errado no servidor.'));
    await userEvent.click(button('Me candidatei'));
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(button('Me candidatei')).toHaveFocus();
    expect(button('Me candidatei')).not.toHaveAttribute('aria-disabled');
  });

  it('says so, and offers to reopen, when it was closed elsewhere', async () => {
    await show(toDecide);
    list = [{ ...toDecide, outcome: 'NOT_INTERESTED', closedOn: TODAY }];
    await userEvent.click(button('Me candidatei'));
    expect(await screen.findByText('Este item está encerrado. Reabra antes.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Reabrir' })).toBeInTheDocument();
    expect(situation()).toHaveTextContent('Vaga · Não me interessa');
  });

  it('records a reply, and goes on from what it says now', async () => {
    await show(applied);
    await userEvent.click(button('Respondeu'));
    const sheet = within(await screen.findByRole('dialog', { name: 'Resposta de Empresa A' }));
    await userEvent.click(sheet.getByRole('radio', { name: 'Proposta' }));
    await save(sheet);
    await dialogGone();
    expect(situation()).toHaveTextContent('Vaga · Proposta recebida');
    expect(situation()).toHaveFocus();
  });
});

describe('closing', () => {
  const open = async (item: Opportunity) => {
    await show(item);
    await userEvent.click(button('Encerrar'));
    return within(await screen.findByRole('dialog', { name: 'Como terminou?' }));
  };

  const JOB = [
    ['Não respondeu', 'NO_REPLY'],
    ['Recusada', 'REJECTED'],
    ['Aceita', 'ACCEPTED'],
    ['Desisti', 'WITHDRAWN'],
  ] as const;
  const EXAM = [
    ['Aprovado', 'PASSED'],
    ['Não passei', 'FAILED'],
    ['Desisti', 'WITHDRAWN'],
  ] as const;

  it.each([
    ['a job applied to', applied, JOB],
    ['an interview', interview, JOB],
    ['an offer', offer, JOB],
    ['an exam', exam, EXAM],
  ])('asks how %s ended, with only what is valid', async (_, item, outcomes) => {
    const sheet = await open(item);
    expect(
      within(sheet.getByRole('list'))
        .getAllByRole('button')
        .map((element) => element.textContent),
    ).toEqual(outcomes.map(([label]) => label));
  });

  it.each([
    ...JOB.map(([label, outcome]) => ({ label, outcome, item: applied })),
    ...EXAM.map(([label, outcome]) => ({ label, outcome, item: exam })),
  ])('closes as $outcome', async ({ label, outcome, item }) => {
    const sheet = await open(item);
    await userEvent.click(sheet.getByRole('button', { name: label }));
    await dialogGone();
    expect(patches).toEqual([{ outcome }]);
    expect(situation()).toHaveTextContent(label);
    expect(situation()).toHaveFocus();
    expect(actions()[0]).toBe('Reabrir');
  });

  it('stays open and says why when it fails', async () => {
    const sheet = await open(applied);
    server.use(failWith('Algo deu errado no servidor.'));
    await userEvent.click(sheet.getByRole('button', { name: 'Recusada' }));
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Recusada' })).toHaveFocus();
  });

  it('gives the focus back when given up', async () => {
    const sheet = await open(applied);
    await userEvent.click(sheet.getByRole('button', { name: 'Cancelar' }));
    await dialogGone();
    expect(button('Encerrar')).toHaveFocus();
    expect(patches).toEqual([]);
  });
});

describe('correcting the stage', () => {
  const open = async (item: Opportunity) => {
    await show(item);
    await userEvent.click(button('Trocar etapa'));
  };
  const options = () => screen.getAllByRole('menuitemradio').map((option) => option.textContent);

  it('offers the stages of the kind', async () => {
    await open(applied);
    expect(options()).toEqual(['Para decidir', 'Aplicada', 'Entrevista', 'Proposta']);
    expect(screen.getByRole('menuitemradio', { name: 'Aplicada' })).toBeChecked();
  });

  it('offers an exam only its two', async () => {
    await open(exam);
    expect(options()).toEqual(['Para decidir', 'Inscrito']);
  });

  it('changes it, saying so', async () => {
    await open(applied);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Entrevista' }));
    expect(await screen.findByText('Etapa: Entrevista')).toBeInTheDocument();
    expect(patches).toEqual([{ stage: 'INTERVIEW' }]);
    expect(term('Etapa')).toHaveTextContent('Entrevista');
    expect(button('Trocar etapa')).toHaveFocus();
  });

  it('sends nothing for the stage it is already in', async () => {
    await open(applied);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Aplicada' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it.each([
    [interview, 'As datas da candidatura e da última resposta serão apagadas.'],
    [exam, 'A data da inscrição será apagada.'],
  ])('asks before going back to "Para decidir"', async (item, warning) => {
    await open(item);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Para decidir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Voltar para Para decidir?' });
    expect(dialog).toHaveTextContent(warning);
    expect(patches).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    await dialogGone();
    expect(patches).toEqual([{ stage: 'TO_DECIDE' }]);
    expect(term('Etapa')).toHaveTextContent('Para decidir');
    expect(button('Trocar etapa')).toHaveFocus();
  });
});

describe('deleting', () => {
  it('asks first, then goes back to the list without a flash of "não encontrada"', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'GET') seen.push(new URL(request.url).pathname);
    });
    await show(applied);
    await userEvent.click(button('Apagar'));
    const dialog = await screen.findByRole('dialog', { name: 'Apagar Empresa A?' });
    expect(deletes).toEqual([]);
    seen.length = 0;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/vagas'));
    expect(deletes).toEqual([applied.id]);
    // The page is still there while the list is on its way.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText('Vaga não encontrada')).not.toBeInTheDocument();
    expect(seen).not.toContain(`/opportunities/${applied.id}`);
    server.events.removeAllListeners();
  });

  it('deletes once, however many times it is pressed until the page leaves', async () => {
    await show(applied);
    await userEvent.click(button('Apagar'));
    const dialog = within(await screen.findByRole('dialog'));
    const press = () => fireEvent.click(dialog.getByRole('button', { name: 'Apagar' }));
    press();
    press();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/vagas'));
    // The list is on its way, and the page is still there.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    press();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(deletes).toEqual([applied.id]);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Item não encontrado.')).not.toBeInTheDocument();
  });

  it('stays, and says why, when it fails', async () => {
    await show(applied);
    server.use(
      http.delete(`${API}/opportunities/:id`, () =>
        failure(500, 'INTERNAL', 'Algo deu errado no servidor.'),
      ),
    );
    await userEvent.click(button('Apagar'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apagar' }));
    expect(await screen.findByText('Algo deu errado no servidor.')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    await dialogGone();
    expect(button('Apagar')).toHaveFocus();
    // And it can be tried again.
    await userEvent.click(button('Apagar'));
    const again = within(await screen.findByRole('dialog'));
    expect(again.getByRole('button', { name: 'Apagar' })).toBeEnabled();
  });
});
