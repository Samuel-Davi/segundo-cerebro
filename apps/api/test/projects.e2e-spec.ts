import type { INestApplication } from '@nestjs/common';
import type { Learning, Project, ProjectDetail } from '@segundo-cerebro/shared';
import request from 'supertest';
import { Clock } from '../src/common/clock';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

/** Real time unless a test pins it. */
class FakeClock extends Clock {
  pinned: Date | null = null;
  override now(): Date {
    return this.pinned ?? new Date();
  }
}

describe('Projects (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const clock = new FakeClock();

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp((builder) =>
      builder.overrideProvider(Clock).useValue(clock),
    ));
  });
  beforeEach(async () => {
    clock.pinned = null;
    await resetDatabase(prisma);
  });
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
      stage: null,
      goal: null,
      dueOn: null,
      important: false,
      progressAt: null,
      pushedAt: null,
      nextStep: null,
      openSteps: 0,
      doneSteps: 0,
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

  it('forgets the last push only when the url really changes', async () => {
    const agent = await signedIn();
    const url = 'https://github.com/x/padaria';
    const project = await createProject(agent, { name: 'Padaria', url });
    const pushedAt = new Date('2026-12-20T12:00:00.000Z');
    await prisma.project.update({ where: { id: project.id }, data: { pushedAt } });

    for (const body of [{ name: 'Padaria nova' }, { url }]) {
      const kept = await agent.patch(`/projects/${project.id}`).send(body).expect(200);
      expect(kept.body.pushedAt).toBe(pushedAt.toISOString());
    }
    const moved = await agent
      .patch(`/projects/${project.id}`)
      .send({ url: 'https://github.com/x/outro' })
      .expect(200);
    expect(moved.body.pushedAt).toBeNull();
  });

  it('never takes pushedAt from the request', async () => {
    const agent = await signedIn();
    const pushedAt = '2026-12-20T12:00:00.000Z';
    const project = await createProject(agent, { name: 'Padaria', pushedAt });
    expect(project.pushedAt).toBeNull();
    await agent.patch(`/projects/${project.id}`).send({ pushedAt }).expect(400);
    const renamed = await agent
      .patch(`/projects/${project.id}`)
      .send({ name: 'Padaria nova', pushedAt })
      .expect(200);
    expect(renamed.body.pushedAt).toBeNull();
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

  const patch = async (agent: Agent, id: string, body: object) =>
    (await agent.patch(`/projects/${id}`).send(body).expect(200)).body as Project;

  it('stamps progressAt on create only when a stage is given', async () => {
    const agent = await signedIn();
    clock.pinned = new Date('2026-12-10T12:00:00.000Z');
    const project = await createProject(agent, {
      name: 'Padaria',
      stage: 'ACTIVE',
      goal: 'Publicar',
      dueOn: '2026-12-30',
      important: true,
    });
    expect(project).toMatchObject({
      stage: 'ACTIVE',
      goal: 'Publicar',
      dueOn: '2026-12-30',
      important: true,
      progressAt: '2026-12-10T12:00:00.000Z',
    });
    const unclassified = await createProject(agent, { name: 'Receitas', goal: 'Publicar' });
    expect(unclassified.progressAt).toBeNull();
  });

  it('keeps progressAt null while the project has no stage', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    expect(await patch(agent, project.id, { goal: 'Publicar' })).toMatchObject({
      goal: 'Publicar',
      stage: null,
      progressAt: null,
    });
    clock.pinned = new Date('2026-12-10T12:00:00.000Z');
    expect((await patch(agent, project.id, { stage: 'PAUSED' })).progressAt).toBe(
      '2026-12-10T12:00:00.000Z',
    );
  });

  it('keeps progressAt when only the name changes', async () => {
    const agent = await signedIn();
    clock.pinned = new Date('2026-12-10T12:00:00.000Z');
    const same = { stage: 'ACTIVE', goal: 'Publicar', dueOn: '2026-12-30', important: false };
    const project = await createProject(agent, { name: 'Padaria', ...same });
    clock.pinned = new Date('2026-12-11T12:00:00.000Z');

    const renamed = await patch(agent, project.id, { name: 'Padaria nova', ...same });
    expect(renamed.progressAt).toBe(project.progressAt);
    expect((await patch(agent, project.id, { pinned: true })).progressAt).toBe(project.progressAt);
    expect((await patch(agent, project.id, { important: true })).progressAt).toBe(
      '2026-12-11T12:00:00.000Z',
    );
  });

  it.each([{ stage: 'DONE' }, { goal: 'Vender' }, { dueOn: '2027-01-15' }, { dueOn: null }])(
    'moves progressAt on %j',
    async (change) => {
      const agent = await signedIn();
      clock.pinned = new Date('2026-12-10T12:00:00.000Z');
      const project = await createProject(agent, {
        name: 'Padaria',
        stage: 'ACTIVE',
        goal: 'Publicar',
        dueOn: '2026-12-30',
      });
      clock.pinned = new Date('2026-12-11T12:00:00.000Z');
      expect((await patch(agent, project.id, change)).progressAt).toBe('2026-12-11T12:00:00.000Z');
    },
  );

  it('clears goal and due date, but never the stage', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, {
      name: 'Padaria',
      stage: 'ACTIVE',
      goal: 'Publicar',
      dueOn: '2026-12-30',
    });
    await agent.patch(`/projects/${project.id}`).send({ stage: null }).expect(400);
    expect(await patch(agent, project.id, { goal: null, dueOn: null })).toMatchObject({
      stage: 'ACTIVE',
      goal: null,
      dueOn: null,
    });
    const detail = (await agent.get(`/projects/${project.id}`).expect(200)).body as ProjectDetail;
    expect(detail.steps).toEqual([]);
  });

  it('shows the next step, the counts and the steps: open in order, then newest done', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    const step = (
      text: string,
      position: number,
      minute: number,
      doneOn: string | null = null,
    ) => ({
      projectId: project.id,
      text,
      position,
      doneOn: doneOn ? new Date(doneOn) : null,
      createdAt: new Date(Date.UTC(2026, 11, 1, 12, minute)),
    });
    await prisma.projectStep.createMany({
      data: [
        step('Terceiro', 2, 0),
        step('Segundo', 1, 2),
        step('Primeiro', 1, 1),
        step('Feito antes', 0, 3, '2026-12-05'),
        step('Feito depois, mais antigo', 0, 4, '2026-12-09'),
        step('Feito depois, mais novo', 0, 5, '2026-12-09'),
      ],
    });

    const detail = (await agent.get(`/projects/${project.id}`).expect(200)).body as ProjectDetail;
    expect(detail.steps.map(({ text, doneOn }) => [text, doneOn])).toEqual([
      ['Primeiro', null],
      ['Segundo', null],
      ['Terceiro', null],
      ['Feito depois, mais novo', '2026-12-09'],
      ['Feito depois, mais antigo', '2026-12-09'],
      ['Feito antes', '2026-12-05'],
    ]);
    const counts = {
      nextStep: { id: detail.steps[0]?.id, text: 'Primeiro' },
      openSteps: 3,
      doneSteps: 3,
    };
    expect(detail).toMatchObject(counts);
    const listed = (await agent.get('/projects').expect(200)).body as Project[];
    expect(listed[0]).toMatchObject(counts);

    await agent.delete(`/projects/${project.id}`).expect(204);
    expect(await prisma.projectStep.count()).toBe(0);
  });

  it('answers 401 without a session cookie', async () => {
    await request(app.getHttpServer()).get('/projects').expect(401);
  });
});
