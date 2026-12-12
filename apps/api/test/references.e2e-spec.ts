import type { INestApplication } from '@nestjs/common';
import type { Reference, Theme } from '@segundo-cerebro/shared';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

describe('References (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  async function signedIn(): Promise<Agent> {
    const agent = agentFor(app);
    await registerAndLogin(agent);
    return agent;
  }

  async function keep(agent: Agent, body: object = {}) {
    const response = await agent
      .post('/references')
      .send({ url: 'https://example.com/a', kind: 'ARTICLE', ...body })
      .expect(201);
    return response.body as Reference;
  }

  const createTheme = async (agent: Agent, name: string) =>
    (await agent.post('/themes').send({ name, color: 'teal' }).expect(201)).body as Theme;
  const list = async (agent: Agent) =>
    (await agent.get('/references').expect(200)).body as Reference[];

  it('keeps a link with only url and kind', async () => {
    const agent = await signedIn();
    const reference = await keep(agent);
    expect(reference).toEqual({
      id: expect.any(String),
      url: 'https://example.com/a',
      kind: 'ARTICLE',
      title: null,
      whyKeep: null,
      themes: [],
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(await list(agent)).toEqual([reference]);
  });

  it('refuses a link that is not http(s)', async () => {
    const agent = await signedIn();
    await agent.post('/references').send({ url: 'javascript:alert(1)', kind: 'OTHER' }).expect(400);
    expect(await list(agent)).toEqual([]);
  });

  it('lists the newest first, with themes by name', async () => {
    const agent = await signedIn();
    const [ux, dados] = [await createTheme(agent, 'UX'), await createTheme(agent, 'Dados')];
    await keep(agent, { title: 'Primeira' });
    await keep(agent, { title: 'Segunda', themeIds: [ux.id, dados.id] });
    const references = await list(agent);
    expect(references.map((r) => r.title)).toEqual(['Segunda', 'Primeira']);
    expect(references[0]?.themes.map((t) => t.name)).toEqual(['Dados', 'UX']);
  });

  it('edits only what is sent, clears with null and replaces the themes', async () => {
    const agent = await signedIn();
    const [ux, dados] = [await createTheme(agent, 'UX'), await createTheme(agent, 'Dados')];
    const { id } = await keep(agent, { title: 'Guia', whyKeep: 'Rever', themeIds: [ux.id] });
    const edit = async (body: object) =>
      (await agent.patch(`/references/${id}`).send(body).expect(200)).body as Reference;

    expect(await edit({ whyKeep: null })).toMatchObject({
      title: 'Guia',
      whyKeep: null,
      themes: [{ name: 'UX' }],
    });
    expect((await edit({ themeIds: [dados.id] })).themes.map((t) => t.name)).toEqual(['Dados']);
    await agent.patch(`/references/${id}`).send({}).expect(400);
  });

  it('deletes: 204, then 404', async () => {
    const agent = await signedIn();
    const { id } = await keep(agent);
    await agent.delete(`/references/${id}`).expect(204);
    await agent.delete(`/references/${id}`).expect(404);
    expect(await list(agent)).toEqual([]);
  });

  it('survives the deletion of its theme', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent, 'UX');
    const { id } = await keep(agent, { themeIds: [theme.id] });
    await agent.delete(`/themes/${theme.id}`).expect(204);
    expect(await list(agent)).toMatchObject([{ id, themes: [] }]);
  });

  it('hides everything from other people', async () => {
    const owner = await signedIn();
    const theme = await createTheme(owner, 'UX');
    const { id } = await keep(owner, { title: 'Guia' });
    const intruder = await signedIn();
    expect(await list(intruder)).toEqual([]);
    await intruder.patch(`/references/${id}`).send({ title: 'Meu' }).expect(404);
    await intruder.delete(`/references/${id}`).expect(404);

    const body = { url: 'https://example.com', kind: 'OTHER', themeIds: [theme.id] };
    expect((await intruder.post('/references').send(body).expect(404)).body.code).toBe('NOT_FOUND');
    const own = await keep(intruder);
    await intruder
      .patch(`/references/${own.id}`)
      .send({ themeIds: [theme.id] })
      .expect(404);
    expect((await list(owner))[0]?.title).toBe('Guia');
  });

  it('asks for sign in', async () => {
    await agentFor(app).get('/references').expect(401);
  });
});
