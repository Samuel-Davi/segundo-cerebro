import { Logger, type INestApplication } from '@nestjs/common';
import type { Opportunity, Project, ProjectDetail } from '@segundo-cerebro/shared';
import { randomUUID } from 'node:crypto';
import { Clock } from '../src/common/clock';
import type { PrismaService } from '../src/prisma/prisma.service';
import { ProjectsService } from '../src/projects/projects.service';
import { StepsService } from '../src/projects/steps.service';
import { TelegramClient } from '../src/telegram/telegram-client';
import { TELEGRAM_CONFIG, type TelegramConfig } from '../src/telegram/telegram-config';
import { FakeTelegramClient } from '../src/testing/fake-telegram-client';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

const SECRET_HEADER = 'X-Telegram-Bot-Api-Secret-Token';
const CHAT = 4242;
const OWNER = 'dona@example.com';
const TRY_AGAIN = 'Não consegui agora. Tente de novo.';
const GONE = 'Esse passo não existe mais.';
const settings: TelegramConfig = {
  token: '123:invented-token',
  chatId: String(CHAT),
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

const textUpdate = (text: string, chat = CHAT) => ({
  update_id: 1,
  message: { message_id: 1, chat: { id: chat, type: 'private' }, text },
});
const buttonUpdate = (data: string, id = '77', chat = CHAT) => ({
  update_id: 2,
  callback_query: { id, data, message: { message_id: 1, chat: { id: chat, type: 'private' } } },
});

describe('POST /telegram/webhook without a configuration (e2e)', () => {
  it('does not exist', async () => {
    // test-env.ts blanks the variables, so this is the application as it comes.
    const { app } = await createTestApp();
    const post = () => agentFor(app).post('/telegram/webhook').send(textUpdate('/hoje'));
    await post().expect(404);
    await post().set(SECRET_HEADER, settings.webhookSecret).expect(404);
    await app.close();
  });
});

describe('POST /telegram/webhook (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let owner: Agent;
  const telegram = new FakeTelegramClient();
  const clock = new FakeClock();
  const config = { ...settings };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder
        .overrideProvider(TELEGRAM_CONFIG)
        .useValue(config)
        .overrideProvider(TelegramClient)
        .useValue(telegram)
        .overrideProvider(Clock)
        .useValue(clock),
    ));
  });
  beforeEach(async () => {
    jest.restoreAllMocks();
    config.userEmail = OWNER;
    clock.current = new Date('2026-12-24T15:00:00Z');
    telegram.failing = false;
    clearTelegram();
    await resetDatabase(prisma);
    owner = agentFor(app);
    await registerAndLogin(owner, { email: OWNER });
  });
  afterAll(() => app.close());

  function clearTelegram() {
    telegram.sent.length = 0;
    telegram.answered.length = 0;
  }

  async function deliver(update: object, agent = agentFor(app)) {
    await agent
      .post('/telegram/webhook')
      .set(SECRET_HEADER, config.webhookSecret)
      .send(update)
      .expect(200);
  }

  /** What the bot answers, which is always exactly one message. */
  async function reply(update: object) {
    clearTelegram();
    await deliver(update);
    expect(telegram.sent).toHaveLength(1);
    return telegram.sent[0]!;
  }
  const say = async (text: string) => (await reply(textUpdate(text))).text;
  const press = async (data: string) => (await reply(buttonUpdate(data))).text;

  async function createProject(name: string, steps: string[] = [], body = {}, agent = owner) {
    const created = await agent.post('/projects').send({ name, stage: 'ACTIVE', ...body });
    expect(created.status).toBe(201);
    const { id } = created.body as Project;
    for (const text of steps) {
      await agent.post(`/projects/${id}/steps`).send({ text }).expect(201);
    }
    const detail = (await agent.get(`/projects/${id}`).expect(200)).body as ProjectDetail;
    const step = (text: string) => detail.steps.find((item) => item.text === text)!.id;
    return { id, step };
  }

  /** Everything the bot could change, to compare before and after. */
  const stored = async () => ({
    projects: await prisma.project.findMany({ orderBy: { id: 'asc' } }),
    steps: await prisma.projectStep.findMany({ orderBy: { id: 'asc' } }),
  });

  const openSteps = async (projectId: string) => {
    const where = { projectId, doneOn: null };
    const rows = await prisma.projectStep.findMany({ where, orderBy: { position: 'asc' } });
    return rows.map((row) => row.text);
  };

  describe('who may talk to it', () => {
    it('refuses a missing or wrong secret, whatever the body', async () => {
      const { step } = await createProject('Horta', ['plantar']);
      const before = await stored();
      for (const body of [textUpdate('/hoje'), buttonUpdate(`feito:${step('plantar')}`), {}]) {
        const post = () => agentFor(app).post('/telegram/webhook').send(body);
        await post().expect(401);
        await post().set(SECRET_HEADER, 'wrong').expect(401);
        await post().set(SECRET_HEADER, config.cronSecret).expect(401);
        await post().set('Authorization', `Bearer ${config.webhookSecret}`).expect(401);
      }
      await owner.post('/telegram/webhook').send(textUpdate('/hoje')).expect(401);
      expect(telegram.sent).toEqual([]);
      expect(await stored()).toEqual(before);
    });

    it('ignores other chats and bodies it does not know', async () => {
      const { step } = await createProject('Horta', ['plantar']);
      const before = await stored();
      const feito = `feito:${step('plantar')}`;
      for (const body of [
        textUpdate('/hoje', 999),
        buttonUpdate(feito, '77', 999),
        { message: { chat: { id: CHAT }, sticker: {} } },
        { edited_message: { chat: { id: CHAT }, text: '/hoje' } },
        // The chat that counts is the one the button is in.
        { callback_query: { id: '77', data: feito, from: { id: CHAT } } },
        { message: 'oi' },
        {},
        [],
      ]) {
        await deliver(body);
      }
      expect(telegram.sent).toEqual([]);
      expect(telegram.answered).toEqual([]);
      expect(await stored()).toEqual(before);
    });

    it('answers for the configured account, whoever is signed in', async () => {
      await createProject('Horta', ['plantar']);
      const other = agentFor(app);
      await registerAndLogin(other);
      await createProject('Alheio', ['espiar'], {}, other);
      await deliver(textUpdate('/proximo'), other);
      expect(telegram.sent).toEqual([{ text: '1. Horta: plantar', buttons: [] }]);
    });
  });

  describe('commands', () => {
    it('/hoje lists what needs attention, without a greeting', async () => {
      expect(await say('/hoje')).toBe('Nada pede atenção hoje.');
      const { step } = await createProject('App de receitas', ['revisar a busca'], {
        important: true,
      });
      const message = {
        text: '1 projeto pede atenção:\n\n1. App de receitas · Importante\n   Próximo: revisar a busca',
        buttons: [
          { text: 'Feito: App de receitas', data: `feito:${step('revisar a busca')}` },
          { text: 'Abrir projetos', url: 'https://app.example.com/projetos' },
        ],
      };
      expect(await reply(textUpdate('/hoje'))).toEqual(message);
      expect(await reply(textUpdate('/hoje@meu_bot'))).toEqual(message);
    });

    it('/proximo gives every next step, or one project by its name', async () => {
      expect(await say('/proximo')).toBe('Nenhum projeto ativo. Classifique os seus no app.');
      const receitas = await createProject('App de receitas', ['revisar a busca', 'trocar fotos']);
      await createProject('Receitas da avó', [], { stage: 'PAUSED' });
      await createProject('Receitas antigas', [], { stage: 'DONE' });

      expect(await say('/proximo')).toBe('1. App de receitas: revisar a busca');
      expect(await reply(textUpdate('/proximo app'))).toEqual({
        text: 'App de receitas\nAtivo\n\nPróximos passos:\n1. revisar a busca\n2. trocar fotos',
        buttons: [
          { text: 'Feito: revisar a busca', data: `feito:${receitas.step('revisar a busca')}` },
        ],
      });
      expect(await say('/proximo@meu_bot AVO')).toContain('Receitas da avó\nPausado');
      expect(await say('/proximo receitas')).toBe(
        'Achei mais de um: App de receitas, Receitas da avó. Escreva mais do nome.',
      );
      expect(await say('/proximo antigas')).toBe(
        'Não achei um projeto ativo ou pausado com esse nome.',
      );
    });

    it('/feito only offers buttons, and no typed text marks a step', async () => {
      expect(await say('/feito')).toBe('Nenhum passo aberto nos projetos ativos.');
      const { step } = await createProject('App de receitas', ['revisar a busca']);
      const feito = `feito:${step('revisar a busca')}`;
      const before = await stored();
      for (const text of ['/feito', '/feito receitas']) {
        expect(await reply(textUpdate(text))).toEqual({
          text: 'Qual passo você terminou?',
          buttons: [{ text: 'App de receitas: revisar a busca', data: feito }],
        });
      }
      await say(feito);
      expect(await stored()).toEqual(before);
    });

    it.each(['/start', '/ajuda', '/outro', 'bom dia', 'quero /hoje'])(
      '"%s" shows the commands',
      async (text) => {
        const answer = await say(text);
        for (const command of ['/hoje', '/proximo', '/feito', '/ajuda']) {
          expect(answer).toContain(command);
        }
      },
    );
  });

  describe('buttons', () => {
    it('marks the step, offers to undo, and puts it back on top', async () => {
      const { id, step } = await createProject('App de receitas', [
        'revisar a busca',
        'trocar as fotos',
      ]);
      const busca = step('revisar a busca');

      expect(await reply(buttonUpdate(`feito:${busca}`, '88'))).toEqual({
        text: 'Feito: revisar a busca. Próximo: trocar as fotos',
        buttons: [{ text: 'Desfazer', data: `desfazer:${busca}` }],
      });
      expect(telegram.answered).toEqual(['88']);
      expect(await openSteps(id)).toEqual(['trocar as fotos']);
      expect(await press(`feito:${step('trocar as fotos')}`)).toBe(
        'Feito: trocar as fotos. Sem próximo passo.',
      );

      expect(await press(`desfazer:${step('trocar as fotos')}`)).toBe('Desfeito: trocar as fotos.');
      expect(await press(`desfazer:${busca}`)).toBe('Desfeito: revisar a busca.');
      expect(await openSteps(id)).toEqual(['revisar a busca', 'trocar as fotos']);
    });

    it('a repeated button changes nothing, not even the date of progress', async () => {
      const { step } = await createProject('App de receitas', ['revisar a busca']);
      const busca = step('revisar a busca');
      await press(`feito:${busca}`);
      const done = await stored();
      clock.current = new Date('2026-12-26T15:00:00Z');
      expect(await press(`feito:${busca}`)).toBe('Esse passo já estava feito.');
      expect(telegram.answered).toEqual(['77']);
      expect(await stored()).toEqual(done);

      await press(`desfazer:${busca}`);
      const open = await stored();
      clock.current = new Date('2026-12-28T15:00:00Z');
      expect(await press(`desfazer:${busca}`)).toBe('Esse passo já está na lista.');
      expect(await stored()).toEqual(open);
    });

    it("a step that is gone or someone else's changes nothing", async () => {
      await createProject('Horta', ['plantar']);
      const other = agentFor(app);
      await registerAndLogin(other);
      const theirs = await createProject('Alheio', ['espiar'], {}, other);
      const before = await stored();
      for (const data of [
        `feito:${randomUUID()}`,
        `feito:${theirs.step('espiar')}`,
        `desfazer:${theirs.step('espiar')}`,
        'feito:not-an-id',
        `apagar:${theirs.step('espiar')}`,
        '',
      ]) {
        expect(await press(data)).toBe(GONE);
      }
      expect(await stored()).toEqual(before);
    });
  });

  describe('jobs and exams', () => {
    const CHANGED = 'Essa vaga já mudou. Veja no app.';
    const MISSING = 'Essa vaga não existe mais.';

    /** Applied 18 days before the clock's today, so without reply. */
    async function createSilent(agent = owner, organization = 'Empresa A') {
      const created = await agent
        .post('/opportunities')
        .send({
          kind: 'JOB',
          organization,
          title: 'Estágio full stack',
          stage: 'APPLIED',
          appliedOn: '2026-12-06',
        })
        .expect(201);
      return (created.body as Opportunity).id;
    }
    const row = (id: string) => prisma.opportunity.findUniqueOrThrow({ where: { id } });

    it('/hoje lists them, with the projects first', async () => {
      const id = await createSilent();
      const block =
        '1 candidatura pede atenção:\n\n1. Empresa A, Estágio full stack · Sem resposta há 18 dias';
      const buttons = [
        { text: 'Encerrar: Empresa A', data: `encerrar:${id}` },
        { text: 'Abrir vagas', url: 'https://app.example.com/vagas' },
      ];
      expect(await reply(textUpdate('/hoje'))).toEqual({ text: block, buttons });

      await createProject('Horta', [], { important: true });
      expect(await reply(textUpdate('/hoje'))).toEqual({
        text: `1 projeto pede atenção:\n\n1. Horta · Importante\n   Sem próximo passo\n\n${block}`,
        buttons: [{ text: 'Abrir projetos', url: 'https://app.example.com/projetos' }, ...buttons],
      });
    });

    it('closes a silence as no reply, and undoes it', async () => {
      const id = await createSilent();
      const before = await row(id);

      expect(await reply(buttonUpdate(`encerrar:${id}`, '91'))).toEqual({
        text: 'Encerrada: Empresa A, Estágio full stack. Não respondeu.',
        buttons: [{ text: 'Desfazer', data: `reabrir:${id}` }],
      });
      expect(telegram.answered).toEqual(['91']);
      expect(await row(id)).toMatchObject({
        outcome: 'NO_REPLY',
        closedOn: new Date('2026-12-24'),
      });
      expect(await say('/hoje')).toBe('Nada pede atenção hoje.');

      expect(await press(`encerrar:${id}`)).toBe(CHANGED);
      expect(await reply(buttonUpdate(`reabrir:${id}`))).toEqual({
        text: 'Reaberta: Empresa A, Estágio full stack.',
        buttons: [],
      });
      expect(await row(id)).toMatchObject({
        outcome: null,
        closedOn: null,
        stage: before.stage,
        appliedOn: before.appliedOn,
      });
      expect(await press(`reabrir:${id}`)).toBe(CHANGED);
    });

    it.each([
      ['a reply', { replied: true }],
      ['another outcome', { outcome: 'REJECTED' }],
    ])('old buttons change nothing after %s', async (_, patch) => {
      const id = await createSilent();
      await owner.patch(`/opportunities/${id}`).send(patch).expect(200);
      const before = await row(id);
      expect(await press(`encerrar:${id}`)).toBe(CHANGED);
      expect(await press(`reabrir:${id}`)).toBe(CHANGED);
      expect(await row(id)).toEqual(before);
    });

    it("a job that is deleted or someone else's is gone", async () => {
      const id = await createSilent();
      await owner.delete(`/opportunities/${id}`).expect(204);
      const other = agentFor(app);
      await registerAndLogin(other);
      const theirs = await createSilent(other, 'Empresa Alheia');
      const before = await row(theirs);
      for (const data of [
        `encerrar:${id}`,
        `reabrir:${id}`,
        `encerrar:${theirs}`,
        'encerrar:not-an-id',
      ]) {
        expect(await press(data)).toBe(MISSING);
      }
      expect(await row(theirs)).toEqual(before);
    });
  });

  describe('when something fails', () => {
    let log: jest.SpyInstance;
    beforeEach(() => {
      log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    });
    const logged = () => log.mock.calls.map(([message]) => message as string);

    it('answers 200 and asks to try again', async () => {
      const { step } = await createProject('Horta', ['plantar']);
      config.userEmail = 'ninguem@example.com';
      expect(await say('/hoje')).toBe(TRY_AGAIN);

      config.userEmail = OWNER;
      jest.spyOn(app.get(ProjectsService), 'list').mockRejectedValueOnce(new Error('db down'));
      expect(await say('/hoje')).toBe(TRY_AGAIN);

      jest.spyOn(app.get(StepsService), 'update').mockRejectedValueOnce(new Error('db down'));
      expect(await press(`feito:${step('plantar')}`)).toBe(TRY_AGAIN);
      expect(telegram.answered).toEqual(['77']);
      expect(logged()).toEqual([
        'Bot failed to answer: TELEGRAM_USER_EMAIL has no account',
        'Bot failed to answer: db down',
        'Bot failed to answer: db down',
      ]);
    });

    it('answers 200 with Telegram down, and the step stays done', async () => {
      const { id, step } = await createProject('Horta', ['plantar']);
      telegram.failing = true;
      await deliver(buttonUpdate(`feito:${step('plantar')}`));
      expect(await openSteps(id)).toEqual([]);
      expect(logged()).toEqual([
        expect.stringContaining('Button not answered'),
        expect.stringContaining('Message not sent'),
      ]);
      // Not even the request to try again can be sent.
      config.userEmail = 'ninguem@example.com';
      await deliver(textUpdate('/hoje'));
    });

    it('a button that cannot be answered still gets its message', async () => {
      const { id, step } = await createProject('Horta', ['plantar']);
      jest.spyOn(telegram, 'answerButton').mockRejectedValueOnce(new Error('query is too old'));
      expect(await press(`feito:${step('plantar')}`)).toBe('Feito: plantar. Sem próximo passo.');
      expect(await openSteps(id)).toEqual([]);
      expect(logged()).toEqual(['Button not answered: query is too old']);
    });
  });
});
