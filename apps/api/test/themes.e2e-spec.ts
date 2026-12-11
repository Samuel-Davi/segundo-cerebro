import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

describe('Themes (e2e)', () => {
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

  async function createTheme(agent: Agent, name = 'Leitura', color = 'teal') {
    const response = await agent.post('/themes').send({ name, color }).expect(201);
    return response.body as { id: string; name: string; color: string; createdAt: string };
  }

  it('creates a theme and lists it', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    expect(theme).toEqual({
      id: expect.any(String),
      name: 'Leitura',
      color: 'teal',
      createdAt: expect.any(String),
    });
    expect((await agent.get('/themes').expect(200)).body).toEqual([theme]);
  });

  it('lists themes by name, with accents where pt-BR puts them', async () => {
    const agent = await signedIn();
    for (const name of ['Zoologia', 'banco', 'Álgebra']) await createTheme(agent, name);
    const response = await agent.get('/themes').expect(200);
    expect(response.body.map((theme: { name: string }) => theme.name)).toEqual([
      'Álgebra',
      'banco',
      'Zoologia',
    ]);
  });

  it('rejects the same name with other case and spaces: 409 THEME_NAME_TAKEN', async () => {
    const agent = await signedIn();
    await createTheme(agent);
    const response = await agent
      .post('/themes')
      .send({ name: ' leitura ', color: 'amber' })
      .expect(409);
    expect(response.body.code).toBe('THEME_NAME_TAKEN');
    expect((await agent.get('/themes').expect(200)).body).toHaveLength(1);
  });

  it('lets two users have a theme with the same name', async () => {
    await createTheme(await signedIn());
    await createTheme(await signedIn());
  });

  it('renames a theme to its own name and changes only what was sent', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    const renamed = await agent.patch(`/themes/${theme.id}`).send({ name: 'Leitura ' }).expect(200);
    expect(renamed.body).toEqual(theme);
    const recolored = await agent.patch(`/themes/${theme.id}`).send({ color: 'rose' }).expect(200);
    expect(recolored.body).toEqual({ ...theme, color: 'rose' });
  });

  it('rejects renaming onto another theme: 409 THEME_NAME_TAKEN', async () => {
    const agent = await signedIn();
    await createTheme(agent);
    const other = await createTheme(agent, 'Escrita');
    const response = await agent.patch(`/themes/${other.id}`).send({ name: 'LEITURA' }).expect(409);
    expect(response.body.code).toBe('THEME_NAME_TAKEN');
  });

  it('rejects a color outside the palette with a 400', async () => {
    const agent = await signedIn();
    const response = await agent
      .post('/themes')
      .send({ name: 'Leitura', color: '#ff0000' })
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    const theme = await createTheme(agent);
    await agent.patch(`/themes/${theme.id}`).send({ color: '#ff0000' }).expect(400);
  });

  it("hides another user's theme: 404 on PATCH and DELETE, and it stays untouched", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const theme = await createTheme(owner);

    expect((await intruder.get('/themes').expect(200)).body).toEqual([]);
    const patched = await intruder
      .patch(`/themes/${theme.id}`)
      .send({ name: 'Invadido' })
      .expect(404);
    expect(patched.body.code).toBe('NOT_FOUND');
    const deleted = await intruder.delete(`/themes/${theme.id}`).expect(404);
    expect(deleted.body.code).toBe('NOT_FOUND');
    expect((await owner.get('/themes').expect(200)).body).toEqual([theme]);
  });

  it('deletes a theme: 204 and gone from the list', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    await agent.delete(`/themes/${theme.id}`).expect(204);
    expect((await agent.get('/themes').expect(200)).body).toEqual([]);
    await agent.delete(`/themes/${theme.id}`).expect(404);
  });

  it('answers 401 without a session cookie', async () => {
    await request(app.getHttpServer()).get('/themes').expect(401);
  });
});
