import { Logger, type INestApplication } from '@nestjs/common';
import type { Project } from '@segundo-cerebro/shared';
import { Clock } from '../src/common/clock';
import { GithubClient } from '../src/github/github-client';
import type { PrismaService } from '../src/prisma/prisma.service';
import { TelegramClient } from '../src/telegram/telegram-client';
import { TELEGRAM_CONFIG, type TelegramConfig } from '../src/telegram/telegram-config';
import { FakeGithubClient } from '../src/testing/fake-github-client';
import { FakeTelegramClient } from '../src/testing/fake-telegram-client';
import {
  accessTokenFor,
  agentFor,
  createTestApp,
  registerAndLogin,
  resetDatabase,
  type Agent,
} from './test-app';

const OWNER = 'dona@example.com';
const config: TelegramConfig = {
  token: '123:invented-token',
  chatId: '4242',
  userEmail: OWNER,
  webhookSecret: 'invented-webhook-secret',
  cronSecret: 'invented-cron-secret',
  appUrl: 'https://app.example.com',
};

class FakeClock extends Clock {
  current = new Date();
  override now(): Date {
    return this.current;
  }
}

describe('GET /telegram/daily without a configuration (e2e)', () => {
  it('does not exist', async () => {
    const { app } = await createTestApp();
    const get = () => agentFor(app).get('/telegram/daily');
    await get().expect(404);
    await get().set('Authorization', `Bearer ${config.cronSecret}`).expect(404);
    await app.close();
  });
});

describe('GET /telegram/daily (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: Agent;
  let ownerId: string;
  const telegram = new FakeTelegramClient();
  const github = new FakeGithubClient();
  const clock = new FakeClock();

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder
        .overrideProvider(TELEGRAM_CONFIG)
        .useValue(config)
        .overrideProvider(TelegramClient)
        .useValue(telegram)
        .overrideProvider(GithubClient)
        .useValue(github)
        .overrideProvider(Clock)
        .useValue(clock),
    ));
  });
  beforeEach(async () => {
    jest.restoreAllMocks();
    clock.current = new Date('2026-12-24T11:00:00Z');
    telegram.failing = false;
    telegram.sent.length = 0;
    github.calls.length = 0;
    github.replies.clear();
    await resetDatabase(prisma);
    owner = agentFor(app);
    ownerId = (await registerAndLogin(owner, { email: OWNER })).id;
  });
  afterAll(() => app.close());

  const call = () =>
    agentFor(app).get('/telegram/daily').set('Authorization', `Bearer ${config.cronSecret}`);
  const run = async () => (await call().expect(200)).body as { sent: boolean };

  async function createProject(name: string, body: object = { important: true }) {
    const created = await owner
      .post('/projects')
      .send({ name, stage: 'ACTIVE', ...body })
      .expect(201);
    const { id } = created.body as Project;
    await prisma.project.update({ where: { id }, data: { progressAt: clock.current } });
    return id;
  }

  const summaryDay = async () =>
    (await prisma.user.findUniqueOrThrow({ where: { id: ownerId } })).summarySentOn;

  it('refuses anything but the cron secret, a valid login included', async () => {
    await createProject('Horta');
    const get = () => agentFor(app).get('/telegram/daily');
    await get().expect(401);
    for (const authorization of [
      'Bearer wrong',
      config.cronSecret,
      `Basic ${config.cronSecret}`,
      `Bearer ${config.webhookSecret}`,
      `Bearer ${accessTokenFor(app, ownerId)}`,
    ]) {
      await get().set('Authorization', authorization).expect(401);
    }
    await owner.get('/telegram/daily').expect(401);
    expect(telegram.sent).toEqual([]);
    expect(await summaryDay()).toBeNull();
  });

  it('greets with what needs attention and the way to the app', async () => {
    await createProject('Horta');

    expect(await run()).toEqual({ sent: true });

    expect(telegram.sent).toEqual([
      {
        text: 'Bom dia! 1 projeto pede atenção:\n\n1. Horta · Importante\n   Sem próximo passo',
        buttons: [{ text: 'Abrir projetos', url: 'https://app.example.com/projetos' }],
      },
    ]);
    expect(await summaryDay()).toEqual(new Date('2026-12-24'));
  });

  it('reads GitHub before deciding what is urgent', async () => {
    const id = await createProject('Horta', { url: 'https://github.com/ana/horta' });
    const progressAt = new Date('2026-12-08T11:00:00Z');
    await prisma.project.update({ where: { id }, data: { progressAt } });
    github.replies.set('ana/horta', new Date('2026-12-23T11:00:00Z'));

    expect(await run()).toEqual({ sent: false });

    expect(github.calls).toHaveLength(1);
    expect(telegram.sent).toEqual([]);
  });

  it('sends nothing without a reason, and the day is spent all the same', async () => {
    await createProject('Horta', {});
    expect(await run()).toEqual({ sent: false });
    await createProject('Pomar');
    expect(await run()).toEqual({ sent: false });
    expect(telegram.sent).toEqual([]);
    expect(await summaryDay()).toEqual(new Date('2026-12-24'));
  });

  it('sends once a day, however many times it is called', async () => {
    await createProject('Horta', { important: true, url: 'https://github.com/ana/horta' });
    github.replies.set('ana/horta', new Date('2026-12-23T11:00:00Z'));

    const both = await Promise.all([run(), run()]);

    expect(both.map(({ sent }) => sent).sort()).toEqual([false, true]);
    expect(await run()).toEqual({ sent: false });
    expect(telegram.sent).toHaveLength(1);
    expect(github.calls).toHaveLength(1);

    clock.current = new Date('2026-12-25T11:00:00Z');
    expect(await run()).toEqual({ sent: true });
    expect(telegram.sent).toHaveLength(2);
  });

  const createJob = (appliedOn: string) =>
    owner
      .post('/opportunities')
      .send({
        kind: 'JOB',
        organization: 'Empresa A',
        title: 'Estágio full stack',
        stage: 'APPLIED',
        appliedOn,
      })
      .expect(201);

  it('sends for jobs alone', async () => {
    await createJob('2026-12-13'); // 11 days without reply

    expect(await run()).toEqual({ sent: true });

    expect(telegram.sent[0]!.text).toBe(
      'Bom dia! 1 candidatura pede atenção:\n\n1. Empresa A, Estágio full stack · Sem resposta há 11 dias',
    );
  });

  it('sends nothing on a day with only a silence between repetitions', async () => {
    await createJob('2026-12-12'); // 12 days without reply

    expect(await run()).toEqual({ sent: false });
    expect(telegram.sent).toEqual([]);
  });

  it("counts days in the person's timezone", async () => {
    await createProject('Horta');
    // 23:30 on the 23rd in Manaus, then 07:00 on the 24th.
    clock.current = new Date('2026-12-24T03:30:00Z');
    expect(await run()).toEqual({ sent: true });
    expect(await summaryDay()).toEqual(new Date('2026-12-23'));
    clock.current = new Date('2026-12-24T11:00:00Z');
    expect(await run()).toEqual({ sent: true });
    // Already the 25th in UTC, still 23:30 on the 24th there.
    clock.current = new Date('2026-12-25T03:30:00Z');
    expect(await run()).toEqual({ sent: false });
  });

  it('says which projects it could not read on GitHub', async () => {
    await createProject('Horta', { important: true, url: 'https://github.com/ana/horta' });

    expect(await run()).toEqual({ sent: true });

    expect(telegram.sent[0]!.text).toMatch(/\n\nNão consegui ler o GitHub de: Horta\.$/);
  });

  it('answers 5xx without details when Telegram fails, and does not try again that day', async () => {
    await createProject('Horta');
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    telegram.failing = true;

    const response = await call().expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor',
    });
    expect(response.text).not.toContain(config.token);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('FakeTelegramClient is failing'));
    telegram.failing = false;
    expect(await run()).toEqual({ sent: false });
    expect(telegram.sent).toEqual([]);
  });
});
