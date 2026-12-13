import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { AuthUser } from '@segundo-cerebro/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
}

/** Boots the real application against the e2e database. */
export async function createTestApp(
  customize: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<TestApp> {
  const moduleRef = await customize(Test.createTestingModule({ imports: [AppModule] })).compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

/** Empties every table (users cascade to everything they own), attempt counts included. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "User", "RateLimit" CASCADE');
}

/** A signed access token for `userId`, as the login endpoint would issue. */
export function accessTokenFor(app: INestApplication, userId: string): string {
  return app.get(JwtService).sign({ sub: userId, typ: 'access' }, { expiresIn: 900 });
}

export type Agent = ReturnType<typeof request.agent>;

/** A cookie-keeping client for the app (each agent is one browser). */
export function agentFor(app: INestApplication): Agent {
  return request.agent(app.getHttpServer());
}

let userCounter = 0;

/**
 * Registers a fresh user through `POST /auth/register` with `agent`, which keeps the session
 * cookies: every later request made with the same agent is authenticated as that user.
 */
export async function registerAndLogin(
  agent: Agent,
  input: { email?: string; password?: string; name?: string } = {},
): Promise<AuthUser> {
  userCounter += 1;
  const response = await agent
    .post('/auth/register')
    .send({
      email: input.email ?? `user${userCounter}-${Date.now()}@example.com`,
      password: input.password ?? 'cavalo-azul-42',
      name: input.name,
    })
    .expect(201);
  return response.body as AuthUser;
}
