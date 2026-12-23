import type { INestApplication } from '@nestjs/common';
import type { Project, ProjectDetail } from '@segundo-cerebro/shared';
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

describe('Project steps (e2e)', () => {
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

  async function createProject(agent: Agent, body: object = { name: 'Horta', stage: 'ACTIVE' }) {
    return (await agent.post('/projects').send(body).expect(201)).body as Project;
  }

  async function addStep(agent: Agent, projectId: string, text: string) {
    const response = await agent.post(`/projects/${projectId}/steps`).send({ text }).expect(201);
    return response.body as ProjectDetail;
  }

  /** A project with the given open steps, and a way to find each step's id by its text. */
  async function withSteps(agent: Agent, texts: string[], body?: object) {
    const project = await createProject(agent, body);
    let detail = (await agent.get(`/projects/${project.id}`).expect(200)).body as ProjectDetail;
    for (const text of texts) detail = await addStep(agent, project.id, text);
    const id = (text: string) => detail.steps.find((step) => step.text === text)!.id;
    return { project, detail, id };
  }

  async function patchStep(agent: Agent, projectId: string, stepId: string, body: object) {
    const response = await agent
      .patch(`/projects/${projectId}/steps/${stepId}`)
      .send(body)
      .expect(200);
    return response.body as ProjectDetail;
  }

  async function detailOf(agent: Agent, projectId: string) {
    return (await agent.get(`/projects/${projectId}`).expect(200)).body as ProjectDetail;
  }

  const openTexts = (detail: ProjectDetail) =>
    detail.steps.filter((step) => !step.doneOn).map((step) => step.text);

  it('the first open step is the next one', async () => {
    const agent = await signedIn();
    const { project, detail, id } = await withSteps(agent, ['A', 'B', 'C']);
    expect(openTexts(detail)).toEqual(['A', 'B', 'C']);
    expect(detail).toMatchObject({ nextStep: { id: id('A'), text: 'A' }, openSteps: 3 });

    const after = await patchStep(agent, project.id, id('A'), { done: true });
    const counts = { nextStep: { id: id('B'), text: 'B' }, openSteps: 2, doneSteps: 1 };
    expect(after).toMatchObject(counts);
    expect((await agent.get('/projects').expect(200)).body).toMatchObject([counts]);
  });

  it('reopening puts the step back on top', async () => {
    const agent = await signedIn();
    const { project, id } = await withSteps(agent, ['A', 'B', 'C']);
    await patchStep(agent, project.id, id('C'), { done: true });
    const reopened = await patchStep(agent, project.id, id('C'), { done: false });
    expect(openTexts(reopened)).toEqual(['C', 'A', 'B']);
    expect(reopened.nextStep).toEqual({ id: id('C'), text: 'C' });
    // Already open: it keeps its place.
    const again = await patchStep(agent, project.id, id('B'), { done: false });
    expect(openTexts(again)).toEqual(['C', 'A', 'B']);
  });

  it('stamps the day in the user time zone', async () => {
    const agent = await signedIn();
    const { project, id } = await withSteps(agent, ['A']);
    clock.pinned = new Date('2026-12-24T03:30:00Z');
    const done = await patchStep(agent, project.id, id('A'), { done: true });
    expect(done.steps[0]).toMatchObject({ doneOn: '2026-12-23' });

    clock.pinned = new Date('2026-12-25T03:30:00Z');
    const again = await patchStep(agent, project.id, id('A'), { done: true, text: 'A2' });
    expect(again.steps[0]).toEqual({ id: id('A'), text: 'A2', doneOn: '2026-12-23' });
  });

  it('reorders open steps only', async () => {
    const agent = await signedIn();
    const { project, id } = await withSteps(agent, ['A', 'B', 'C', 'D']);
    const other = await withSteps(agent, ['X'], { name: 'Oficina' });
    await patchStep(agent, project.id, id('D'), { done: true });
    const order = (stepIds: string[]) =>
      agent.put(`/projects/${project.id}/steps/order`).send({ stepIds });

    const moved = await order([id('C'), id('A'), id('B')]).expect(200);
    expect(openTexts(moved.body as ProjectDetail)).toEqual(['C', 'A', 'B']);

    for (const stepIds of [
      [id('A'), id('B')],
      [id('A'), id('B'), other.id('X')],
      [id('A'), id('B'), id('D')],
    ]) {
      const response = await order(stepIds).expect(409);
      expect(response.body.code).toBe('STEPS_CHANGED');
    }
    await order([id('A'), id('A'), id('B')]).expect(400);
    expect(openTexts(await detailOf(agent, project.id))).toEqual(['C', 'A', 'B']);
  });

  it('counts as progress', async () => {
    const agent = await signedIn();
    for (const [name, stage] of [
      ['Horta', 'ACTIVE'],
      ['Oficina', undefined],
    ] as const) {
      clock.pinned = null;
      const project = await createProject(agent, { name, stage });
      const url = `/projects/${project.id}/steps`;
      let day = 0;
      /** Runs one write on its own day and checks the date the project got. */
      const stamps = async (write: () => Promise<unknown>) => {
        clock.pinned = new Date(Date.UTC(2027, 0, ++day, 12));
        await write();
        const { progressAt } = await detailOf(agent, project.id);
        expect(progressAt).toBe(stage ? clock.pinned.toISOString() : null);
      };
      let ids: string[] = [];

      await stamps(async () => {
        ids = [(await addStep(agent, project.id, 'A')).steps[0]!.id];
      });
      await stamps(async () => {
        ids.push((await addStep(agent, project.id, 'B')).steps[1]!.id);
      });
      const [a, b] = ids as [string, string];
      await stamps(() => patchStep(agent, project.id, a, { text: 'A2' }));
      await stamps(() => patchStep(agent, project.id, a, { done: true }));
      await stamps(() => patchStep(agent, project.id, a, { done: false }));
      await stamps(() =>
        agent
          .put(`${url}/order`)
          .send({ stepIds: [b, a] })
          .expect(200),
      );
      await stamps(() => agent.delete(`${url}/${a}`).expect(200));
    }
  });

  it('stops at 100 steps', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    await prisma.projectStep.createMany({
      data: Array.from({ length: 100 }, (_, position) => ({
        projectId: project.id,
        text: `Passo ${position}`,
        position,
        doneOn: position < 50 ? new Date('2026-12-01') : null,
      })),
    });
    const response = await agent
      .post(`/projects/${project.id}/steps`)
      .send({ text: 'Mais um' })
      .expect(409);
    expect(response.body).toMatchObject({
      code: 'PROJECT_STEPS_LIMIT',
      message: 'Este projeto já tem 100 passos. Apague alguns para continuar.',
    });
    expect(await prisma.projectStep.count()).toBe(100);
  });

  it("hides another user's steps", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const { project, id } = await withSteps(owner, ['A']);
    const other = await createProject(owner, { name: 'Oficina' });

    for (const [agent, projectId] of [
      [intruder, project.id],
      [owner, other.id],
    ] as const) {
      const url = `/projects/${projectId}/steps`;
      const requests = [
        agent.patch(`${url}/${id('A')}`).send({ done: true }),
        agent.delete(`${url}/${id('A')}`),
        // Creating and ordering name no step: only someone else's project hides them.
        ...(agent === intruder
          ? [agent.post(url).send({ text: 'B' }), agent.put(`${url}/order`).send({ stepIds: [] })]
          : []),
      ];
      for (const request of requests) {
        expect((await request.expect(404)).body.code).toBe('NOT_FOUND');
      }
    }
    expect((await detailOf(owner, project.id)).steps).toEqual([
      { id: id('A'), text: 'A', doneOn: null },
    ]);
  });

  it('deletes the steps with the project', async () => {
    const agent = await signedIn();
    const { project } = await withSteps(agent, ['A', 'B']);
    await agent.delete(`/projects/${project.id}`).expect(204);
    expect(await prisma.projectStep.count()).toBe(0);
  });
});
