import type { INestApplication } from '@nestjs/common';
import type { Opportunity } from '@segundo-cerebro/shared';
import { Clock } from '../src/common/clock';
import { OpportunitiesService } from '../src/opportunities/opportunities.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

class FakeClock extends Clock {
  current = new Date();
  override now(): Date {
    return this.current;
  }
}

const MISSING = '00000000-0000-4000-8000-000000000000';
const FUTURE_MESSAGE = 'A data da candidatura não pode ser no futuro.';

describe('Opportunities (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: OpportunitiesService;
  let agent: Agent;
  let userId: string;
  const clock = new FakeClock();

  /** Noon in Manaus, the default time zone. */
  const onDay = (date: string) => (clock.current = new Date(`${date}T16:00:00Z`));

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder.overrideProvider(Clock).useValue(clock),
    ));
    service = app.get(OpportunitiesService);
  });
  beforeEach(async () => {
    onDay('2026-12-25');
    await resetDatabase(prisma);
    agent = agentFor(app);
    userId = (await registerAndLogin(agent)).id;
  });
  afterAll(() => app.close());

  async function create(body: object = {}) {
    const response = await agent
      .post('/opportunities')
      .send({ kind: 'JOB', organization: 'Empresa Exemplo', title: 'Dev júnior', ...body })
      .expect(201);
    return response.body as Opportunity;
  }
  const exam = (body: object = {}) =>
    create({ kind: 'EXAM', organization: 'Órgão Exemplo', title: 'Analista', ...body });

  async function patch(id: string, body: object) {
    const response = await agent.patch(`/opportunities/${id}`).send(body).expect(200);
    return response.body as Opportunity;
  }

  async function refused(id: string, body: object) {
    const response = await agent.patch(`/opportunities/${id}`).send(body).expect(400);
    return response.body.code as string;
  }

  /** An item as the import leaves it. */
  const imported = () =>
    prisma.opportunity.create({
      data: {
        userId,
        kind: 'JOB',
        organization: 'Empresa da Busca',
        title: 'Estágio',
        externalId: 'search:1',
        score: 82,
        summary: 'Combina com o perfil.',
      },
    });
  const editedFlag = async (id: string) =>
    (await prisma.opportunity.findUniqueOrThrow({ where: { id } })).edited;

  it('creates with the defaults, reads, lists newest first and deletes', async () => {
    const first = await create();
    expect(first).toEqual({
      id: expect.any(String),
      kind: 'JOB',
      organization: 'Empresa Exemplo',
      title: 'Dev júnior',
      url: null,
      place: null,
      source: null,
      score: null,
      summary: null,
      notes: null,
      stage: 'TO_DECIDE',
      outcome: null,
      closedOn: null,
      closesOn: null,
      appliedOn: null,
      repliedOn: null,
      eventOn: null,
      eventTime: null,
      imported: false,
      createdAt: '2026-12-25T16:00:00.000Z',
    });
    onDay('2026-12-26');
    const filled = {
      url: 'https://vagas.example.com/1',
      place: 'Remoto',
      source: 'Indicação',
      notes: 'Levar portfólio',
      closesOn: '2027-01-04',
      eventOn: '2027-03-07',
      eventTime: '14:00',
    };
    const second = await exam(filled);
    expect(second).toMatchObject(filled);
    expect((await agent.get(`/opportunities/${second.id}`).expect(200)).body).toEqual(second);
    expect((await agent.get('/opportunities').expect(200)).body).toEqual([second, first]);

    const cleared = await patch(second.id, {
      url: null,
      place: null,
      source: null,
      notes: null,
      closesOn: null,
      eventOn: null,
    });
    expect(cleared).toMatchObject({
      url: null,
      place: null,
      source: null,
      notes: null,
      closesOn: null,
      eventOn: null,
      eventTime: null,
    });
    await agent.delete(`/opportunities/${second.id}`).expect(204);
    await agent.get(`/opportunities/${second.id}`).expect(404);
    expect((await agent.get('/opportunities').expect(200)).body).toEqual([first]);
  });

  it('dates the application with the day of the person, not of the server', async () => {
    clock.current = new Date('2026-12-25T02:00:00Z'); // still the 24th in Manaus
    expect((await create({ stage: 'APPLIED' })).appliedOn).toBe('2026-12-24');
    const item = await create();
    expect((await patch(item.id, { stage: 'APPLIED' })).appliedOn).toBe('2026-12-24');
    const future = { appliedOn: '2026-12-25' };
    expect(await refused(item.id, future)).toBe('INVALID_DATE');
  });

  it('keeps a given application date and refuses one in the future', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    expect(item.appliedOn).toBe('2026-12-01');
    expect((await patch(item.id, { appliedOn: '2026-12-25' })).appliedOn).toBe('2026-12-25');
    const onCreate = await agent
      .post('/opportunities')
      .send({
        kind: 'JOB',
        organization: 'Empresa Exemplo',
        title: 'Dev',
        stage: 'APPLIED',
        appliedOn: '2026-12-26',
      })
      .expect(400);
    expect(onCreate.body).toMatchObject({ code: 'INVALID_DATE', message: FUTURE_MESSAGE });
    expect(await refused(item.id, { appliedOn: '2026-12-26' })).toBe('INVALID_DATE');
  });

  it('dates the reply on interview, offer or "replied", and clears both on TO_DECIDE', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    expect(item.repliedOn).toBeNull();
    expect((await patch(item.id, { replied: true })).repliedOn).toBe('2026-12-25');
    onDay('2026-12-26');
    expect((await patch(item.id, { stage: 'INTERVIEW' })).repliedOn).toBe('2026-12-26');
    onDay('2026-12-27');
    // Sending the same stage again is not a new reply.
    expect((await patch(item.id, { stage: 'INTERVIEW' })).repliedOn).toBe('2026-12-26');
    expect((await patch(item.id, { stage: 'OFFER' })).repliedOn).toBe('2026-12-27');
    expect(await patch(item.id, { stage: 'TO_DECIDE' })).toMatchObject({
      appliedOn: null,
      repliedOn: null,
    });
    // Straight from TO_DECIDE to an interview: both days are today.
    expect(await patch(item.id, { stage: 'INTERVIEW' })).toMatchObject({
      appliedOn: '2026-12-27',
      repliedOn: '2026-12-27',
    });
  });

  it('closes, changes the outcome and reopens with the stage and dates kept', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    const interview = await patch(item.id, {
      stage: 'INTERVIEW',
      eventOn: '2026-12-20',
      eventTime: '09:30',
    });
    const closed = await patch(item.id, { outcome: 'REJECTED', replied: true });
    expect(closed).toEqual({ ...interview, outcome: 'REJECTED', closedOn: '2026-12-25' });
    onDay('2026-12-28');
    expect((await patch(item.id, { outcome: 'REJECTED' })).closedOn).toBe('2026-12-25');
    expect(await patch(item.id, { outcome: 'WITHDRAWN' })).toMatchObject({
      outcome: 'WITHDRAWN',
      closedOn: '2026-12-28',
    });
    expect(await patch(item.id, { outcome: null })).toEqual(interview);
  });

  it('accepts stage and outcome together', async () => {
    const item = await create();
    expect(await patch(item.id, { stage: 'APPLIED', outcome: 'NO_REPLY' })).toMatchObject({
      stage: 'APPLIED',
      outcome: 'NO_REPLY',
      appliedOn: '2026-12-25',
      closedOn: '2026-12-25',
    });
  });

  it('refuses a stage that does not fit: 400 INVALID_STAGE', async () => {
    const test = await exam();
    expect(await refused(test.id, { stage: 'INTERVIEW' })).toBe('INVALID_STAGE');
    expect(await refused(test.id, { stage: 'OFFER' })).toBe('INVALID_STAGE');
    const job = await create();
    expect(await refused(job.id, { replied: true })).toBe('INVALID_STAGE');
    const applied = await create({ stage: 'APPLIED' });
    expect(await refused(applied.id, { stage: 'TO_DECIDE', replied: true })).toBe('INVALID_STAGE');
  });

  it('refuses an outcome that does not fit the final state: 400 INVALID_OUTCOME', async () => {
    const job = await create();
    expect(await refused(job.id, { outcome: 'REJECTED' })).toBe('INVALID_OUTCOME');
    const test = await exam({ stage: 'APPLIED' });
    expect(await refused(test.id, { outcome: 'NO_REPLY' })).toBe('INVALID_OUTCOME');
    expect(await refused(job.id, { stage: 'APPLIED', outcome: 'NOT_INTERESTED' })).toBe(
      'INVALID_OUTCOME',
    );
  });

  it('refuses an answer or another stage on a closed item: 409 CLOSED_OPPORTUNITY', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    const closed = await patch(item.id, { outcome: 'NO_REPLY' });
    const notInterested = await patch((await create()).id, { outcome: 'NOT_INTERESTED' });
    for (const [id, body] of [
      [item.id, { replied: true }],
      [item.id, { stage: 'OFFER' }],
      [item.id, { replied: true, stage: 'INTERVIEW', eventOn: '2026-12-28', eventTime: '14:00' }],
      [item.id, { replied: true, stage: 'APPLIED' }],
      [item.id, { stage: 'TO_DECIDE' }],
      [notInterested.id, { stage: 'APPLIED' }],
      [notInterested.id, { replied: true }],
    ] as const) {
      const response = await agent.patch(`/opportunities/${id}`).send(body).expect(409);
      expect(response.body).toMatchObject({
        code: 'CLOSED_OPPORTUNITY',
        message: 'Este item está encerrado. Reabra antes.',
      });
    }
    expect((await agent.get(`/opportunities/${item.id}`).expect(200)).body).toEqual(closed);
  });

  it('still edits a closed item, changes its outcome and reopens it, with a stage or not', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    const closed = await patch(item.id, { outcome: 'NO_REPLY' });
    const edits = { notes: 'Ligar em janeiro', place: 'Remoto', appliedOn: '2026-12-02' };
    expect(await patch(item.id, edits)).toEqual({ ...closed, ...edits });
    // The stage it already has changes nothing.
    expect(await patch(item.id, { stage: 'APPLIED' })).toEqual({ ...closed, ...edits });
    expect(await patch(item.id, { replied: true, outcome: 'REJECTED' })).toMatchObject({
      outcome: 'REJECTED',
      repliedOn: '2026-12-25',
    });
    expect(await patch(item.id, { stage: 'INTERVIEW', outcome: null })).toMatchObject({
      stage: 'INTERVIEW',
      outcome: null,
      closedOn: null,
    });
    await patch(item.id, { outcome: 'WITHDRAWN' });
    expect(await patch(item.id, { outcome: null })).toMatchObject({
      stage: 'INTERVIEW',
      outcome: null,
    });
  });

  it('keeps the time only with a date', async () => {
    const item = await create({ eventOn: '2027-01-02', eventTime: '10:00' });
    expect((await patch(item.id, { eventOn: null })).eventTime).toBeNull();
    expect((await patch(item.id, { eventTime: '11:00' })).eventTime).toBeNull();
  });

  it('marks as edited only when what the search fills really changes', async () => {
    const { id } = await imported();
    await patch(id, { organization: 'Empresa da Busca', url: null, notes: 'ok' });
    await patch(id, { stage: 'APPLIED', eventOn: '2027-01-05' }); // a job's interview is not the search's
    expect(await editedFlag(id)).toBe(false);
    await patch(id, { title: 'Estágio web' });
    expect(await editedFlag(id)).toBe(true);
    await patch(id, { notes: null });
    expect(await editedFlag(id)).toBe(true);

    for (const change of [
      { organization: 'Outro Órgão' },
      { url: 'https://concursos.example.com/1' },
      { place: 'Manaus/AM' },
      { source: 'Edital' },
      { closesOn: '2027-01-04' },
      { eventOn: '2027-03-07' },
    ]) {
      const item = await exam();
      await patch(item.id, change);
      expect({ change, edited: await editedFlag(item.id) }).toEqual({ change, edited: true });
    }
  });

  it('never deletes what came from the search, and hides its internal columns', async () => {
    const { id } = await imported();
    const { body } = await agent.get(`/opportunities/${id}`).expect(200);
    expect(body).toMatchObject({ imported: true, score: 82, summary: 'Combina com o perfil.' });
    expect(body).not.toHaveProperty('externalId');
    expect(body).not.toHaveProperty('edited');
    const response = await agent.delete(`/opportunities/${id}`).expect(409);
    expect(response.body).toMatchObject({
      code: 'IMPORTED_OPPORTUNITY',
      message: 'O que veio da busca não se apaga. Encerre.',
    });
    await agent.get(`/opportunities/${id}`).expect(200);
  });

  it('closes a silence only after 10 days, once', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-15' });
    expect(await service.closeSilent(userId, item.id)).toEqual({
      changed: false,
      opportunity: item,
    });
    onDay('2026-12-26');
    const closed = { ...item, outcome: 'NO_REPLY', closedOn: '2026-12-26' };
    expect(await service.closeSilent(userId, item.id)).toEqual({
      changed: true,
      opportunity: closed,
    });
    onDay('2026-12-27');
    expect(await service.closeSilent(userId, item.id)).toEqual({
      changed: false,
      opportunity: closed,
    });
  });

  it('reopens only what was closed for lack of reply', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    expect(await service.reopenSilent(userId, item.id)).toEqual({
      changed: false,
      opportunity: item,
    });
    await service.closeSilent(userId, item.id);
    expect(await service.reopenSilent(userId, item.id)).toEqual({
      changed: true,
      opportunity: item,
    });
    const rejected = await patch(item.id, { outcome: 'REJECTED' });
    expect(await service.reopenSilent(userId, item.id)).toEqual({
      changed: false,
      opportunity: rejected,
    });
  });

  it('does not show or touch another person item: 404', async () => {
    const item = await create({ stage: 'APPLIED', appliedOn: '2026-12-01' });
    const other = agentFor(app);
    const otherId = (await registerAndLogin(other)).id;
    await other.get(`/opportunities/${item.id}`).expect(404);
    await other.patch(`/opportunities/${item.id}`).send({ notes: 'x' }).expect(404);
    await other.delete(`/opportunities/${item.id}`).expect(404);
    expect((await other.get('/opportunities').expect(200)).body).toEqual([]);
    const nothing = { changed: false, opportunity: null };
    expect(await service.closeSilent(otherId, item.id)).toEqual(nothing);
    expect(await service.reopenSilent(otherId, item.id)).toEqual(nothing);
    expect(await service.closeSilent(userId, MISSING)).toEqual(nothing);
    expect((await agent.get(`/opportunities/${item.id}`).expect(200)).body).toEqual(item);
  });

  it('asks for a session: 401', async () => {
    const anonymous = agentFor(app);
    await anonymous.get('/opportunities').expect(401);
    await anonymous.post('/opportunities').send({}).expect(401);
    await anonymous.get(`/opportunities/${MISSING}`).expect(401);
    await anonymous.patch(`/opportunities/${MISSING}`).send({ notes: 'x' }).expect(401);
    await anonymous.delete(`/opportunities/${MISSING}`).expect(401);
  });

  it('puts nothing of it in the portfolio', async () => {
    await create({ notes: 'anotação reservada' });
    const { body } = await agent.get('/portfolio').expect(200);
    expect(JSON.stringify(body)).not.toMatch(/Empresa Exemplo|Dev júnior|anotação reservada/);
  });
});
