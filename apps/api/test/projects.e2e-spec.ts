import type { INestApplication } from '@nestjs/common';
import type { Learning, Project, ProjectDetail } from '@segundo-cerebro/shared';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

describe('Projects (e2e)', () => {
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

  async function createProject(agent: Agent, body: object = { name: 'Routinely' }) {
    return (await agent.post('/projects').send(body).expect(201)).body as Project;
  }

  async function createLearning(agent: Agent, idea: string, projectIds: string[]) {
    const response = await agent
      .post('/learnings')
      .send({ sourceKind: 'CLASS', idea, projectIds })
      .expect(201);
    return response.body as Learning;
  }

  it('creates a project with zero counts and lists it', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, {
      name: 'Routinely',
      description: 'Rotinas',
      url: 'https://github.com/x/routinely',
    });
    expect(project).toEqual({
      id: expect.any(String),
      name: 'Routinely',
      description: 'Rotinas',
      url: 'https://github.com/x/routinely',
      pinned: false,
      plannedCount: 0,
      appliedCount: 0,
      createdAt: expect.any(String),
    });
    expect((await agent.get('/projects').expect(200)).body).toEqual([project]);
  });

  it('rejects the same name with other case and spaces: 409 PROJECT_NAME_TAKEN', async () => {
    const agent = await signedIn();
    await createProject(agent);
    const response = await agent.post('/projects').send({ name: ' routinely ' }).expect(409);
    expect(response.body.code).toBe('PROJECT_NAME_TAKEN');
    const other = await createProject(agent, { name: 'Portfólio' });
    const renamed = await agent.patch(`/projects/${other.id}`).send({ name: 'ROUTINELY' });
    expect(renamed.status).toBe(409);
    expect(renamed.body.code).toBe('PROJECT_NAME_TAKEN');
  });

  it('lists projects by name the pt-BR way', async () => {
    const agent = await signedIn();
    for (const name of ['Zeta', 'beta', 'Álbum']) await createProject(agent, { name });
    const names = (await agent.get('/projects').expect(200)).body.map((p: Project) => p.name);
    expect(names).toEqual(['Álbum', 'beta', 'Zeta']);
  });

  it('keeps the chosen order, with pinned projects first and new ones last', async () => {
    const agent = await signedIn();
    const [a, b, c] = [
      await createProject(agent, { name: 'A' }),
      await createProject(agent, { name: 'B' }),
      await createProject(agent, { name: 'C' }),
    ];
    const names = async () =>
      ((await agent.get('/projects').expect(200)).body as Project[]).map(({ name }) => name);

    const moved = await agent
      .put('/projects/order')
      .send({ projectIds: [c.id, a.id, b.id] })
      .expect(200);
    expect((moved.body as Project[]).map(({ name }) => name)).toEqual(['C', 'A', 'B']);
    await createProject(agent, { name: 'AA' });
    expect(await names()).toEqual(['C', 'A', 'B', 'AA']);

    const pinned = await agent.patch(`/projects/${b.id}`).send({ pinned: true }).expect(200);
    expect(pinned.body.pinned).toBe(true);
    expect(await names()).toEqual(['B', 'C', 'A', 'AA']);
    // Unpinned, it goes back to its place.
    await agent.patch(`/projects/${b.id}`).send({ pinned: false }).expect(200);
    expect(await names()).toEqual(['C', 'A', 'B', 'AA']);
  });

  it("rejects an order that is not exactly the user's projects", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const a = await createProject(owner, { name: 'A' });
    const b = await createProject(owner, { name: 'B' });
    const order = (agent: Agent, projectIds: string[]) =>
      agent.put('/projects/order').send({ projectIds });
    expect((await order(owner, [b.id]).expect(409)).body.code).toBe('PROJECTS_CHANGED');
    await order(owner, [a.id, a.id]).expect(400);
    await order(intruder, [b.id, a.id]).expect(409);
    await intruder.patch(`/projects/${b.id}`).send({ pinned: true }).expect(404);
    const list = (await owner.get('/projects').expect(200)).body as Project[];
    expect(list.map(({ name, pinned }) => [name, pinned])).toEqual([
      ['A', false],
      ['B', false],
    ]);
  });

  it('edits and clears description and url', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, {
      name: 'App',
      description: 'x',
      url: 'https://a.b',
    });
    const response = await agent
      .patch(`/projects/${project.id}`)
      .send({ description: null, url: null })
      .expect(200);
    expect(response.body).toEqual({ ...project, description: null, url: null });
  });

  it("hides another user's project: 404 on GET, PATCH and DELETE", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const project = await createProject(owner);

    expect((await intruder.get('/projects').expect(200)).body).toEqual([]);
    expect((await intruder.get(`/projects/${project.id}`).expect(404)).body.code).toBe('NOT_FOUND');
    await intruder.patch(`/projects/${project.id}`).send({ name: 'Invadido' }).expect(404);
    await intruder.delete(`/projects/${project.id}`).expect(404);
    expect((await owner.get('/projects').expect(200)).body).toEqual([project]);
  });

  it('shows counts and items: planned newest first, then applied by stamp, newest first', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    const a = await createLearning(agent, 'A', [project.id]);
    const b = await createLearning(agent, 'B', [project.id]);
    const c = await createLearning(agent, 'C', [project.id]);
    const d = await createLearning(agent, 'D', [project.id]);
    await agent
      .put(`/learnings/${a.id}/projects/${project.id}`)
      .send({ status: 'APPLIED', appliedAt: '2026-11-02' })
      .expect(200);
    await agent
      .put(`/learnings/${b.id}/projects/${project.id}`)
      .send({ status: 'APPLIED', appliedAt: '2026-11-20' })
      .expect(200);

    const detail = (await agent.get(`/projects/${project.id}`).expect(200)).body as ProjectDetail;
    expect(detail).toMatchObject({ plannedCount: 2, appliedCount: 2 });
    expect(detail.items.map((item) => [item.learning.idea, item.status, item.appliedAt])).toEqual([
      ['D', 'PLANNED', null],
      ['C', 'PLANNED', null],
      ['B', 'APPLIED', '2026-11-20'],
      ['A', 'APPLIED', '2026-11-02'],
    ]);
    expect(detail.items[0]?.learning).toEqual({
      id: d.id,
      number: d.number,
      idea: 'D',
      sourceKind: 'CLASS',
      sourceTitle: null,
    });
    const listed = (await agent.get('/projects').expect(200)).body as Project[];
    expect(listed[0]).toMatchObject({ plannedCount: 2, appliedCount: 2 });
    expect(c.number).toBe(3);
  });

  it('deleting a project deletes its links; the learning stays', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    const learning = await createLearning(agent, 'Índices', [project.id]);
    await agent.delete(`/projects/${project.id}`).expect(204);
    await agent.get(`/projects/${project.id}`).expect(404);
    const after = (await agent.get(`/learnings/${learning.id}`).expect(200)).body as Learning;
    expect(after.projects).toEqual([]);
    expect(after.idea).toBe('Índices');
  });

  it('answers 401 without a session cookie', async () => {
    await request(app.getHttpServer()).get('/projects').expect(401);
  });
});
