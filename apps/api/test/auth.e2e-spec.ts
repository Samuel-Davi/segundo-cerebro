import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { APP_CONFIG } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, resetDatabase } from './test-app';

const credentials = { email: 'ana@example.com', password: 'cavalo-azul-42' };

/** The `name=value` pairs of the Set-Cookie headers, to replay them as a Cookie header. */
function cookiesOf(response: request.Response): Record<string, string> {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  return Object.fromEntries(
    (header ?? []).map((line) => {
      const [pair = ''] = line.split(';');
      const index = pair.indexOf('=');
      return [pair.slice(0, index), pair.slice(index + 1)];
    }),
  );
}
const cookieHeader = (jar: Record<string, string>) =>
  Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');

describe('Authentication (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder
        .overrideProvider(APP_CONFIG)
        .useValue({ ...loadEnv(), AUTH_RATE_LIMIT_MAX: 1000, COOKIE_SECURE: true }),
    ));
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  async function signup(email = credentials.email) {
    const response = await http()
      .post('/auth/register')
      .send({ ...credentials, email })
      .expect(201);
    return { response, jar: cookiesOf(response) };
  }

  it('requires a session on every route except the public ones', async () => {
    const me = await http().get('/auth/me').expect(401);
    expect(me.body.code).toBe('UNAUTHENTICATED');
    const update = await http().patch('/users/me').send({ name: 'X' }).expect(401);
    expect(update.body.code).toBe('UNAUTHENTICATED');
    await http().get('/health').expect(200);
    const config = await http().get('/auth/config').expect(200);
    expect(config.body).toEqual({ registrationEnabled: true });
  });

  it('registers, sets httpOnly Secure SameSite=Lax cookies and never returns the hash', async () => {
    const { response, jar } = await signup();
    expect(response.body).toMatchObject({ email: 'ana@example.com', name: 'ana' });
    expect(JSON.stringify(response.body)).not.toMatch(/hash|password/i);
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies).toHaveLength(2);
    for (const cookie of cookies) {
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/Secure/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
    }
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@example.com' } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain(credentials.password);

    const me = await http().get('/auth/me').set('Cookie', cookieHeader(jar)).expect(200);
    expect(me.body).toEqual({
      id: response.body.id,
      email: 'ana@example.com',
      name: 'ana',
      timezone: 'America/Manaus',
    });
  });

  it('rejects weak passwords and bad e-mails with field errors, and a duplicate with a 409 in pt-BR', async () => {
    const weak = await http()
      .post('/auth/register')
      .send({ email: 'a@b.co', password: 'curta' })
      .expect(400);
    expect(JSON.stringify(weak.body)).toContain('password');
    await http()
      .post('/auth/register')
      .send({ email: 'x', password: credentials.password })
      .expect(400);

    await signup();
    const duplicate = await http().post('/auth/register').send(credentials).expect(409);
    expect(duplicate.body.code).toBe('REGISTRATION_FAILED');
    // pt-BR, and deliberately generic: it does not confirm the e-mail has an account.
    expect(duplicate.body.message).toBe('Não foi possível concluir o cadastro com estes dados.');
    // The e-mail is normalized first, so a different case is still a duplicate.
    await http()
      .post('/auth/register')
      .send({ ...credentials, email: ' ANA@Example.com ' })
      .expect(409);
    expect(await prisma.user.count()).toBe(1);
  });

  it('logs in, and answers wrong password and unknown e-mail identically', async () => {
    await signup();
    const ok = await http().post('/auth/login').send(credentials).expect(200);
    expect(Object.keys(cookiesOf(ok))).toHaveLength(2);

    const wrongPassword = await http()
      .post('/auth/login')
      .send({ ...credentials, password: 'outra-senha-99' })
      .expect(401);
    const unknownEmail = await http()
      .post('/auth/login')
      .send({ email: 'ninguem@example.com', password: 'outra-senha-99' })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.message).toBe('E-mail ou senha incorretos.');
  });

  it('refuses tokens with another signature', async () => {
    await http().get('/auth/me').set('Authorization', 'Bearer not.a.token').expect(401);
    await http().get('/auth/me').set('Cookie', 'segundo_cerebro_at=not.a.token').expect(401);
  });

  it('rotates the refresh token and revokes the whole family when an old one is replayed', async () => {
    const { jar } = await signup();
    const first = jar['segundo_cerebro_rt'] as string;

    const rotated = await http().post('/auth/refresh').set('Cookie', cookieHeader(jar)).expect(200);
    const second = cookiesOf(rotated)['segundo_cerebro_rt'] as string;
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);

    // The old token is now "used": replaying it is treated as theft.
    await http().post('/auth/refresh').set('Cookie', `segundo_cerebro_rt=${first}`).expect(401);
    // ...which also kills the new token of the same login.
    await http().post('/auth/refresh').set('Cookie', `segundo_cerebro_rt=${second}`).expect(401);
    await http().post('/auth/refresh').expect(401);
  });

  it('logs out: the refresh token stops working and the cookies are cleared', async () => {
    const { jar } = await signup();
    const out = await http().post('/auth/logout').set('Cookie', cookieHeader(jar)).expect(204);
    expect((out.headers['set-cookie'] as unknown as string[]).join(' ')).toMatch(
      /Expires=Thu, 01 Jan 1970/,
    );
    await http().post('/auth/refresh').set('Cookie', cookieHeader(jar)).expect(401);
    // logging out twice, or without a session, is harmless
    await http().post('/auth/logout').expect(204);
  });

  it('sets security headers and a credentialed CORS allow-list', async () => {
    const response = await http().get('/health').set('Origin', 'http://localhost:3100').expect(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3100');

    // Another local app (3000) is a foreign origin: it gets no access.
    const otherApp = await http().get('/health').set('Origin', 'http://localhost:3000').expect(200);
    expect(otherApp.headers['access-control-allow-origin']).toBeUndefined();

    const stranger = await http().get('/health').set('Origin', 'https://evil.example').expect(200);
    expect(stranger.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('Authentication rate limit (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder.overrideProvider(APP_CONFIG).useValue({ ...loadEnv(), AUTH_RATE_LIMIT_MAX: 4 }),
    ));
    await resetDatabase(prisma);
  });
  afterAll(() => app.close());

  it('limits attempts per e-mail with a generic 429, and per IP at twice that', async () => {
    await http()
      .post('/auth/register')
      .send({ email: 'limite@example.com', password: 'cavalo-azul-42' })
      .expect(201);
    const attempt = (email: string) =>
      http().post('/auth/login').send({ email, password: 'errada-123456' });
    // 1 signup + 3 failed logins = the 4 attempts allowed for this e-mail
    for (let index = 0; index < 3; index += 1) await attempt('limite@example.com').expect(401);
    const blocked = await attempt('limite@example.com').expect(429);
    expect(blocked.body).toMatchObject({ code: 'RATE_LIMITED' });
    expect(blocked.body.message).not.toMatch(/e-mail|conta/i);

    // Another e-mail from the same IP still has budget (8 per IP, 5 already used) ...
    for (let index = 0; index < 3; index += 1)
      await attempt(`outro${index}@example.com`).expect(401);
    // ... until the IP itself is over the limit.
    await attempt('mais-um@example.com').expect(429);

    // Nothing that identifies the person is kept, and the window frees the key when it ends.
    const rows = await prisma.rateLimit.findMany();
    expect(rows.every(({ key }) => /^[0-9a-f]{64}$/.test(key))).toBe(true);
    await prisma.rateLimit.updateMany({ data: { expiresAt: new Date(0) } });
    await attempt('mais-um@example.com').expect(401);
    expect(await prisma.rateLimit.count()).toBe(2);
  });

  it('counts parallel attempts one by one', async () => {
    await resetDatabase(prisma);
    const statuses = await Promise.all(
      Array.from({ length: 10 }, () =>
        http().post('/auth/login').send({ email: 'junto@example.com', password: 'errada-123456' }),
      ),
    );
    expect(statuses.filter(({ status }) => status === 401)).toHaveLength(4);
  });
});

describe('Changing the password (e2e)', () => {
  const OLD = 'cavalo-azul-42';
  const NEW = 'uma-frase-bem-longa-77';
  const email = 'troca@example.com';
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder.overrideProvider(APP_CONFIG).useValue({ ...loadEnv(), AUTH_RATE_LIMIT_MAX: 4 }),
    ));
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  const change = (agent: ReturnType<typeof agentFor>, currentPassword: string, newPassword = NEW) =>
    agent.put('/auth/password').send({ currentPassword, newPassword });

  it('keeps this device in, signs the others out, and only the new one opens the app', async () => {
    const here = agentFor(app);
    const there = agentFor(app);
    const stranger = agentFor(app);
    await here.post('/auth/register').send({ email, password: OLD }).expect(201);
    await there.post('/auth/login').send({ email, password: OLD }).expect(200);
    await stranger
      .post('/auth/register')
      .send({ email: 'outra@example.com', password: OLD })
      .expect(201);

    await change(here, OLD).expect(204);
    await here.post('/auth/refresh').expect(200);
    await there.post('/auth/refresh').expect(401);
    await stranger.post('/auth/refresh').expect(200);
    await agentFor(app).post('/auth/login').send({ email, password: OLD }).expect(401);
    await agentFor(app).post('/auth/login').send({ email, password: NEW }).expect(200);
  });

  it('refuses without a session, a wrong current password, a weak or an equal new one', async () => {
    await change(agentFor(app), OLD).expect(401);
    const agent = agentFor(app);
    await agent.post('/auth/register').send({ email, password: OLD }).expect(201);
    expect((await change(agent, OLD, 'curta1').expect(400)).body.code).toBe('VALIDATION_ERROR');
    expect((await change(agent, OLD, OLD).expect(400)).body.code).toBe('VALIDATION_ERROR');
    for (let n = 0; n < 4; n += 1) {
      expect((await change(agent, 'errada-123456').expect(400)).body.code).toBe('WRONG_PASSWORD');
    }
    await change(agent, OLD).expect(429);
    await agentFor(app).post('/auth/login').send({ email, password: OLD }).expect(200);
  });
});

describe('API behind the web app (e2e)', () => {
  const PROXY_SECRET = 'segredo-de-teste-segredo-de-teste-123';
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder
        .overrideProvider(APP_CONFIG)
        .useValue({ ...loadEnv(), PROXY_SECRET, TRUST_PROXY: 1, AUTH_RATE_LIMIT_MAX: 2 }),
    ));
    await resetDatabase(prisma);
  });
  afterAll(() => app.close());

  const login = (email: string, headers: Record<string, string>) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set(headers)
      .send({ email, password: 'errada-123456' });

  it('answers only who knows the secret, except for the health check', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    const refused = await login('a@example.com', {}).expect(403);
    expect(refused.body.code).toBe('FORBIDDEN');
    await login('a@example.com', { 'x-proxy-secret': 'errado' }).expect(403);
    await login('a@example.com', { 'x-proxy-secret': PROXY_SECRET }).expect(401);
  });

  it('limits per visitor, whatever the address the host in front reports', async () => {
    await resetDatabase(prisma);
    const from = (ip: string, forwarded: string, email: string) =>
      login(email, {
        'x-proxy-secret': PROXY_SECRET,
        'x-client-ip': ip,
        'x-forwarded-for': forwarded,
      });
    // 4 per IP (twice the limit per e-mail).
    for (let n = 0; n < 4; n += 1)
      await from('203.0.113.1', `10.0.0.${n}`, `a${n}@x.com`).expect(401);
    await from('203.0.113.1', '10.0.0.9', 'a9@x.com').expect(429);
    await from('203.0.113.2', '10.0.0.0', 'b@x.com').expect(401);
  });
});
