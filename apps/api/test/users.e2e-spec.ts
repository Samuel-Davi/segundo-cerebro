import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase } from './test-app';

describe('Users (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  it('updates name and timezone of the signed-in user, and /auth/me reflects it', async () => {
    const agent = agentFor(app);
    const user = await registerAndLogin(agent, { email: 'samuel@example.com' });

    const updated = await agent
      .patch('/users/me')
      .send({ name: 'Samuel', timezone: 'America/Sao_Paulo' })
      .expect(200);
    expect(updated.body).toEqual({
      id: user.id,
      email: 'samuel@example.com',
      name: 'Samuel',
      timezone: 'America/Sao_Paulo',
    });

    const me = await agent.get('/auth/me').expect(200);
    expect(me.body).toEqual(updated.body);
  });

  it('accepts a partial update and only changes what was sent', async () => {
    const agent = agentFor(app);
    await registerAndLogin(agent, { name: 'Ana' });
    const updated = await agent.patch('/users/me').send({ timezone: 'Europe/Lisbon' }).expect(200);
    expect(updated.body).toMatchObject({ name: 'Ana', timezone: 'Europe/Lisbon' });
  });

  it('rejects a timezone that is not IANA with a 400 VALIDATION_ERROR', async () => {
    const agent = agentFor(app);
    await registerAndLogin(agent);
    const response = await agent.patch('/users/me').send({ timezone: 'Mars/Base' }).expect(400);
    expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(response.body.details).toEqual([
      expect.objectContaining({ path: 'timezone', message: 'Fuso horário inválido' }),
    ]);
    expect((await agent.get('/auth/me').expect(200)).body.timezone).toBe('America/Manaus');
  });

  it('rejects a blank name', async () => {
    const agent = agentFor(app);
    await registerAndLogin(agent);
    const response = await agent.patch('/users/me').send({ name: '   ' }).expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('only changes the user of the session', async () => {
    const first = agentFor(app);
    const second = agentFor(app);
    await registerAndLogin(first, { name: 'Primeiro' });
    await registerAndLogin(second, { name: 'Segundo' });
    await second.patch('/users/me').send({ name: 'Mudou' }).expect(200);
    expect((await first.get('/auth/me').expect(200)).body.name).toBe('Primeiro');
  });

  it('answers 401 without a session cookie', async () => {
    const response = await request(app.getHttpServer())
      .patch('/users/me')
      .send({ name: 'Samuel' })
      .expect(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });
});
