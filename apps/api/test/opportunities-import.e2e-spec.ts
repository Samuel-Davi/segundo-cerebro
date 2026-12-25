import { Logger, type INestApplication } from '@nestjs/common';
import {
  opportunityGroup,
  type ImportResponse,
  type ImportResult,
  type Opportunity,
} from '@segundo-cerebro/shared';
import { Clock } from '../src/common/clock';
import { IMPORT_CONFIG, type ImportConfig } from '../src/opportunities/import-config';
import { OpportunitiesRepository } from '../src/opportunities/opportunities.repository';
import type { PrismaService } from '../src/prisma/prisma.service';
import {
  accessTokenFor,
  agentFor,
  createTestApp,
  registerAndLogin,
  resetDatabase,
  type Agent,
} from './test-app';

const config: ImportConfig = {
  secret: 'invented-import-secret-of-32-chars-or-more',
  userEmail: 'dona@example.com',
};
const PATH = '/opportunities/import';

class FakeClock extends Clock {
  current = new Date();
  override now(): Date {
    return this.current;
  }
}

describe('POST /opportunities/import without a configuration (e2e)', () => {
  it('does not exist', async () => {
    const { app } = await createTestApp();
    const post = () => agentFor(app).post(PATH);
    await post().send({ items: [] }).expect(404);
    await post().set('Authorization', `Bearer ${config.secret}`).send({ items: [] }).expect(404);
    await app.close();
  });
});

describe('POST /opportunities/import (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: Agent;
  let ownerId: string;
  const clock = new FakeClock();

  /** Noon in Manaus, the default time zone. */
  const onDay = (date: string) => (clock.current = new Date(`${date}T16:00:00Z`));

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder
        .overrideProvider(IMPORT_CONFIG)
        .useValue(config)
        .overrideProvider(Clock)
        .useValue(clock),
    ));
  });
  beforeEach(async () => {
    onDay('2026-12-25');
    await resetDatabase(prisma);
    owner = agentFor(app);
    ownerId = (await registerAndLogin(owner, { email: config.userEmail })).id;
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => app.close());

  const post = () => agentFor(app).post(PATH).set('Authorization', `Bearer ${config.secret}`);

  async function send(...items: unknown[]): Promise<ImportResult[]> {
    const { body } = await post().send({ items }).expect(200);
    return (body as ImportResponse).items;
  }
  const job = (extra: object = {}) => ({
    externalId: 'busca:1',
    kind: 'JOB',
    organization: 'Empresa Exemplo',
    title: 'Dev júnior',
    ...extra,
  });
  const exam = (extra: object = {}) => ({
    externalId: 'busca:2',
    kind: 'EXAM',
    organization: 'Órgão Exemplo',
    title: 'Analista de TI',
    ...extra,
  });
  const result = (extra: Partial<ImportResult> = {}): ImportResult => ({
    externalId: 'busca:1',
    result: 'updated',
    stage: 'TO_DECIDE',
    outcome: null,
    ...extra,
  });

  const list = async () => (await owner.get('/opportunities').expect(200)).body as Opportunity[];
  /** The only item there is. */
  async function only(): Promise<Opportunity> {
    const items = await list();
    expect(items).toHaveLength(1);
    return items[0]!;
  }
  const row = () => prisma.opportunity.findFirstOrThrow();
  async function patch(body: object) {
    const { id } = await only();
    await owner.patch(`/opportunities/${id}`).send(body).expect(200);
  }
  async function byHand(body: object = {}) {
    const { externalId: _none, ...fields } = job({ url: 'https://exemplo.com/1' });
    const created = await owner
      .post('/opportunities')
      .send({ ...fields, ...body })
      .expect(201);
    return created.body as Opportunity;
  }

  describe('who may call it', () => {
    it('refuses anything but its secret, a valid login included', async () => {
      const body = { items: [job()] };
      for (const authorization of [
        '',
        'Bearer wrong',
        config.secret,
        `Basic ${config.secret}`,
        `Bearer ${accessTokenFor(app, ownerId)}`,
      ]) {
        const refused = await agentFor(app)
          .post(PATH)
          .set('Authorization', authorization)
          .send(body)
          .expect(401);
        expect(refused.body.code).toBe('UNAUTHENTICATED');
      }
      await agentFor(app).post(PATH).send(body).expect(401);
      await owner.post(PATH).send(body).expect(401);
      expect(await list()).toEqual([]);
    });

    it('refuses before reading the body', async () => {
      const raw = (body: string) =>
        agentFor(app).post(PATH).set('Content-Type', 'application/json').send(body);
      await raw('{"items": [').expect(401);
      await raw(`"${'a'.repeat(5_000_000)}"`).expect(401);
    });

    it('writes only to the configured account, whatever session comes along', async () => {
      const other = agentFor(app);
      await registerAndLogin(other);
      await other
        .post(PATH)
        .set('Authorization', `Bearer ${config.secret}`)
        .send({ items: [job()] })
        .expect(200);
      expect((await other.get('/opportunities').expect(200)).body).toEqual([]);
      expect(await list()).toHaveLength(1);
    });

    it('answers 500 without an account, with the reason only in the log', async () => {
      const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      await resetDatabase(prisma);
      const response = await post()
        .send({ items: [job()] })
        .expect(500);
      expect(response.body.code).toBe('INTERNAL_ERROR');
      expect(logged).toHaveBeenCalledWith(
        expect.stringContaining('TELEGRAM_USER_EMAIL has no account'),
      );
      expect(JSON.stringify(logged.mock.calls)).not.toMatch(
        /dona@example\.com|invented-import-secret|Empresa Exemplo/,
      );
    });
  });

  describe('the body', () => {
    it('answers 400 to what is not a list of 1 to 100 items', async () => {
      const many = (count: number) =>
        Array.from({ length: count }, (_, index) => job({ externalId: `busca:${index}` }));
      for (const body of [{}, [], { items: {} }, { items: [] }, { items: many(101) }]) {
        const { body: error } = await post().send(body).expect(400);
        expect(error.code).toBe('VALIDATION_ERROR');
      }
      await post().expect(400);
      expect(await list()).toEqual([]);
      expect(await send(...many(100))).toHaveLength(100);
    });

    it('answers 400 to broken JSON without repeating any of it', async () => {
      const response = await post()
        .set('Content-Type', 'application/json')
        .send('{"items": [reservado]}')
        .expect(400);
      expect(response.body).toEqual({
        statusCode: 400,
        code: 'INVALID_JSON',
        message: 'O corpo não é um JSON válido em UTF-8.',
      });
    });

    it('takes 100 items with every field at its limit, escaped as ASCII', async () => {
      const wide = (max: number) => '😀'.repeat(max);
      const items = Array.from({ length: 100 }, (_, index) =>
        exam({
          externalId: `${index}-`.padEnd(300, 'é'),
          organization: wide(120),
          title: wide(200),
          url: `https://exemplo.com/${index}/`.padEnd(2000, 'é'),
          place: wide(120),
          source: wide(60),
          score: 100,
          summary: wide(500),
          closesOn: '2027-01-04',
          eventOn: '2027-03-07',
        }),
      );
      const body = JSON.stringify({ items }).replace(
        /[^\0-\x7f]/g,
        (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`,
      );
      expect(body.length).toBeGreaterThan(2_000_000);
      const { body: answer } = await post()
        .set('Content-Type', 'application/json')
        .send(body)
        .expect(200);
      expect((answer as ImportResponse).items.map((item) => item.result)).toEqual(
        Array(100).fill('created'),
      );
      expect((await list())[0]).toMatchObject({ title: wide(200), summary: wide(500) });
    });

    it('answers 413 over 4 MB, and keeps the usual limit on the other routes', async () => {
      const tooLarge = await post()
        .send({ items: ['a'.repeat(4_200_000)] })
        .expect(413);
      expect(tooLarge.body).toEqual({
        statusCode: 413,
        code: 'TOO_LARGE',
        message: 'O envio passa de 4 MB.',
      });
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      // Read, the first would be created and the second would be a wrong password.
      const padding = 'a'.repeat(200_000);
      const { externalId: _none, ...fields } = job();
      const other = await owner.post('/opportunities').send({ ...fields, padding });
      expect(other.status).toBeGreaterThanOrEqual(400);
      expect(await list()).toEqual([]);
      const login = { email: config.userEmail, password: 'errada', padding };
      expect((await agentFor(app).post('/auth/login').send(login)).status).not.toBe(401);
    });
  });

  describe('each item', () => {
    it('creates in TO_DECIDE, with everything the search knows', async () => {
      const full = {
        url: 'https://exemplo.com/orgao-x',
        place: 'Manaus/AM',
        source: 'PCI Concursos',
        score: 82,
        summary: 'Prova em Manaus.',
        closesOn: '2027-01-04',
        eventOn: '2027-03-07',
      };
      expect(await send(exam(full))).toEqual([
        { externalId: 'busca:2', result: 'created', stage: 'TO_DECIDE', outcome: null },
      ]);
      expect(await only()).toEqual({
        id: expect.any(String),
        kind: 'EXAM',
        organization: 'Órgão Exemplo',
        title: 'Analista de TI',
        ...full,
        notes: null,
        stage: 'TO_DECIDE',
        outcome: null,
        closedOn: null,
        appliedOn: null,
        repliedOn: null,
        eventTime: null,
        imported: true,
        createdAt: '2026-12-25T16:00:00.000Z',
      });
      expect(await row()).toMatchObject({ externalId: 'busca:2', edited: false });
    });

    it('lists new items in the order they were sent', async () => {
      const titles = ['Primeira', 'Segunda', 'Terceira'];
      await send(...titles.map((title) => job({ title, externalId: title })));
      expect((await list()).map(({ title }) => title)).toEqual(titles);
    });

    it('answers in the order sent, and a bad item does not stop the others', async () => {
      const answers = await send(
        job(),
        exam({ kind: 'reservado', score: 'reservado' }),
        { ...job(), externalId: 7 },
        'reservado',
        job({ externalId: 'a'.repeat(301) }),
        job({ externalId: 'busca:3', url: `https://exemplo.com/${'a'.repeat(2000)}` }),
        exam({ externalId: 'busca:4' }),
      );
      expect(answers).toEqual([
        result({ result: 'created' }),
        {
          externalId: 'busca:2',
          result: 'rejected',
          error: 'kind: use JOB ou EXAM; score: use um número inteiro de 0 a 100',
        },
        { externalId: null, result: 'rejected', error: expect.stringMatching(/^externalId: /) },
        { externalId: null, result: 'rejected', error: 'o item deve ser um objeto' },
        {
          externalId: 'a'.repeat(301),
          result: 'rejected',
          error: 'externalId: use no máximo 300 caracteres',
        },
        {
          externalId: 'busca:3',
          result: 'rejected',
          error: 'url: use no máximo 2000 caracteres',
        },
        result({ externalId: 'busca:4', result: 'created' }),
      ]);
      expect(await list()).toHaveLength(2);
    });

    it('stores a text the database would refuse, and an extreme date', async () => {
      const answers = await send(
        job({ title: 'Dev\0 júnior \ud83d' }),
        exam({ eventOn: '9999-12-31', closesOn: '0001-01-01' }),
      );
      expect(answers.map((item) => item.result)).toEqual(['created', 'created']);
      expect((await list()).map(({ title }) => title)).toEqual(['Dev júnior', 'Analista de TI']);
    });

    it('takes the last of two with the same id, and answers the same for both', async () => {
      const [first, middle, last] = await send(
        job({ title: 'Antigo' }),
        exam(),
        job({ title: 'Novo' }),
      );
      expect(first).toEqual(result({ result: 'created' }));
      expect(last).toEqual(first);
      expect(middle).toEqual(result({ externalId: 'busca:2', result: 'created' }));
      expect((await list()).map(({ title }) => title).sort()).toEqual(['Analista de TI', 'Novo']);

      const answers = await send(job({ title: 'Outro' }), job({ kind: 'x' }));
      expect(answers[0]).toEqual({
        externalId: 'busca:1',
        result: 'rejected',
        error: 'kind: use JOB ou EXAM',
      });
      expect(answers[1]).toEqual(answers[0]);
      expect((await list()).map(({ title }) => title)).not.toContain('Outro');
    });

    it('ignores the event of a job', async () => {
      await send(job({ eventOn: '2027-03-07' }));
      expect((await only()).eventOn).toBeNull();
    });
  });

  describe('sending again', () => {
    const full = {
      url: 'https://exemplo.com/2',
      place: 'Manaus/AM',
      source: 'PCI Concursos',
      score: 82,
      summary: 'Prova em Manaus.',
      closesOn: '2027-01-04',
      eventOn: '2027-03-07',
    };

    it('writes nothing when nothing changed', async () => {
      await send(exam(full));
      const before = await row();
      onDay('2026-12-26');
      expect(await send(exam(full))).toEqual([
        result({ externalId: 'busca:2', result: 'unchanged' }),
      ]);
      expect(await row()).toEqual(before);
    });

    it('updates what changed, and an empty value erases nothing', async () => {
      await send(exam(full));
      const before = await only();
      const empty = Object.fromEntries(Object.keys(full).map((name) => [name, null]));
      expect(await send(exam({ ...empty, place: ' ' }))).toEqual([
        result({ externalId: 'busca:2', result: 'unchanged' }),
      ]);
      expect(await send(exam({ title: 'Técnico', score: 0, closesOn: '2027-01-10' }))).toEqual([
        result({ externalId: 'busca:2' }),
      ]);
      expect(await only()).toEqual({
        ...before,
        title: 'Técnico',
        score: 0,
        closesOn: '2027-01-10',
      });
      expect((await row()).edited).toBe(false);
    });

    it('never touches the stage, the notes and the dates of the person', async () => {
      await send(job());
      await patch({ stage: 'APPLIED', appliedOn: '2026-12-20', notes: 'Falar do portfólio' });
      await patch({ stage: 'INTERVIEW', eventOn: '2027-01-05', eventTime: '14:00' });
      const before = await only();
      const sent = job({
        title: 'Dev pleno',
        stage: 'TO_DECIDE',
        outcome: 'REJECTED',
        notes: 'x',
        appliedOn: '2020-01-01',
        repliedOn: '2020-01-01',
        eventOn: '2020-01-01',
      });
      expect(await send(sent)).toEqual([result({ stage: 'INTERVIEW' })]);
      expect(await only()).toEqual({ ...before, title: 'Dev pleno' });
    });

    it('gives the new exam date to who applied, who stays applied', async () => {
      await send(exam(full));
      await patch({ stage: 'APPLIED' });
      expect(await send(exam({ ...full, eventOn: '2027-04-11' }))).toEqual([
        result({ externalId: 'busca:2', stage: 'APPLIED' }),
      ]);
      expect(await only()).toMatchObject({ stage: 'APPLIED', eventOn: '2027-04-11' });
    });

    it('brings back to decide an exam with the closing date extended', async () => {
      const group = async () => opportunityGroup(await only(), 'America/Manaus', clock.current);
      await send(exam({ closesOn: '2027-01-04' }));
      onDay('2027-01-05');
      expect(await group()).toBe('CLOSED');
      expect(await send(exam({ closesOn: '2027-01-20' }))).toEqual([
        result({ externalId: 'busca:2' }),
      ]);
      expect(await group()).toBe('TO_DECIDE');
    });

    it('only fills what is empty in an item the person edited, score and summary too', async () => {
      await send(exam({ place: 'Manaus/AM', score: 70 }));
      await patch({ title: 'Meu título' });
      const before = await only();
      expect(await send(exam({ ...full, place: 'Belém/PA', title: 'Outro' }))).toEqual([
        result({ externalId: 'busca:2' }),
      ]);
      const { url, source, summary, closesOn, eventOn } = full;
      expect(await only()).toEqual({ ...before, url, source, summary, closesOn, eventOn });
      expect((await row()).edited).toBe(true);

      const other = { url: 'https://exemplo.com/9', score: 99, summary: 'Outro', source: 'Outra' };
      expect(await send(exam({ ...other, closesOn: '2027-02-02' }))).toEqual([
        result({ externalId: 'busca:2', result: 'unchanged' }),
      ]);
    });

    it('changes nothing in a closed item, and says how it ended', async () => {
      await send(job());
      await patch({ outcome: 'NOT_INTERESTED' });
      const before = await row();
      expect(await send(job({ title: 'Outro', place: 'Remoto' }))).toEqual([
        result({ result: 'unchanged', outcome: 'NOT_INTERESTED' }),
      ]);
      expect(await row()).toEqual(before);
    });

    it('refuses an id already used by the other kind, closed or not', async () => {
      const wrong = {
        externalId: 'busca:1',
        result: 'rejected',
        error: 'kind: é diferente do item já guardado',
      };
      await send(job());
      const before = await only();
      expect(await send(exam({ externalId: 'busca:1' }))).toEqual([wrong]);
      expect(await only()).toEqual(before);
      await patch({ outcome: 'NOT_INTERESTED' });
      expect(await send(exam({ externalId: 'busca:1' }))).toEqual([wrong]);
    });

    it('does not mix two sends at the same time', async () => {
      const answers = await Promise.all([send(job()), send(job())]);
      expect(answers.map(([item]) => item!.result).sort()).toEqual(['created', 'unchanged']);
      expect(await list()).toHaveLength(1);
    });

    it('does not see the item of another person', async () => {
      const otherId = (await registerAndLogin(agentFor(app))).id;
      const { externalId, organization, title } = job();
      const theirs = { userId: otherId, kind: 'JOB', organization, title } as const;
      const url = 'https://exemplo.com/1';
      await prisma.opportunity.createMany({
        data: [
          { ...theirs, externalId },
          { ...theirs, url },
        ],
      });
      expect(await send(job({ url }))).toEqual([result({ result: 'created' })]);
      expect(await only()).toMatchObject({ url });
    });
  });

  describe('a link already added by hand', () => {
    const url = 'https://exemplo.com/1';

    it('links it once, and keeps what the person typed on every send', async () => {
      const before = await byHand({ stage: 'APPLIED' });
      const sent = job({ url, organization: 'Outra', title: 'Outro', place: 'Remoto', score: 82 });
      expect(await send(sent)).toEqual([result({ stage: 'APPLIED' })]);
      const linked = { ...before, place: 'Remoto', score: 82, imported: true };
      expect(await only()).toEqual(linked);
      expect(await row()).toMatchObject({ externalId: 'busca:1', edited: true });

      expect(await send({ ...sent, place: 'Manaus/AM', url: 'https://exemplo.com/2' })).toEqual([
        result({ result: 'unchanged', stage: 'APPLIED' }),
      ]);
      expect(await only()).toEqual(linked);
    });

    it('counts the link itself as a change', async () => {
      await byHand();
      expect(await send(job({ url }))).toEqual([result()]);
      expect(await send(job({ url }))).toEqual([result({ result: 'unchanged' })]);
    });

    it('links the oldest, and only one item of the send to it', async () => {
      onDay('2026-12-20');
      const oldest = await byHand({ title: 'Mais antiga' });
      onDay('2026-12-21');
      const newest = await byHand({ title: 'Mais nova' });
      onDay('2026-12-25');
      await send(job({ url }));
      const imported = async () =>
        (await list()).filter((item) => item.imported).map(({ id }) => id);
      expect(await imported()).toEqual([oldest.id]);

      const answers = await send(
        job({ url, externalId: 'busca:3' }),
        job({ url, externalId: 'busca:4' }),
      );
      expect(answers.map((item) => item.result)).toEqual(['updated', 'created']);
      expect(await imported()).toEqual(expect.arrayContaining([oldest.id, newest.id]));
      expect(await list()).toHaveLength(3);
    });

    it('does not link one of the other kind', async () => {
      const before = await byHand({ kind: 'EXAM' });
      expect(await send(job({ url }))).toEqual([result({ result: 'created' })]);
      expect(await list()).toContainEqual(before);
    });

    it('prefers the item with the same id', async () => {
      await send(job());
      const before = await byHand();
      expect(await send(job({ url }))).toEqual([result()]);
      const items = await list();
      expect(items).toHaveLength(2);
      expect(items).toContainEqual(before);
    });

    it('leaves a closed one as it is, without a copy', async () => {
      const { id } = await byHand();
      await owner.patch(`/opportunities/${id}`).send({ outcome: 'NOT_INTERESTED' }).expect(200);
      const before = await row();
      expect(await send(job({ url }))).toEqual([
        result({ result: 'unchanged', outcome: 'NOT_INTERESTED' }),
      ]);
      expect(await only()).toMatchObject({ id });
      expect(await row()).toEqual(before);
    });
  });

  it('saves all or nothing, and a database error quotes nothing in the log', async () => {
    await send(job());
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest
      .spyOn(OpportunitiesRepository.prototype, 'createMany')
      .mockRejectedValue(new Error('Failing row contains (Órgão Exemplo)'));

    const response = await post()
      .send({ items: [job({ title: 'Outro' }), exam()] })
      .expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor',
    });
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('Import failed: Error'));
    expect(JSON.stringify(logged.mock.calls)).not.toContain('Órgão Exemplo');
    expect((await only()).title).toBe('Dev júnior');
  });
});
