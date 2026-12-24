import type { INestApplication } from '@nestjs/common';
import type { Learning, Portfolio, Project } from '@segundo-cerebro/shared';
import type { PrismaService } from '../src/prisma/prisma.service';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

const EMPTY = {
  problem: null,
  contribution: null,
  result: null,
  technologies: [],
  learningIds: [],
};

describe('Portfolio (e2e)', () => {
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
  const portfolioOf = async (agent: Agent) =>
    (await agent.get('/portfolio').expect(200)).body as Portfolio;
  const createProject = async (agent: Agent, name: string) =>
    (await agent.post('/projects').send({ name, description: 'Sobre' }).expect(201))
      .body as Project;
  const choose = (agent: Agent, id: string, body: object = {}) =>
    agent.put(`/portfolio/projects/${id}`).send({ ...EMPTY, ...body });
  async function applied(agent: Agent, projectId: string, idea: string, appliedAt: string) {
    const learning = (
      await agent
        .post('/learnings')
        .send({
          sourceKind: 'CLASS',
          sourceTitle: 'Aula 7',
          idea,
          howToApply: 'privado',
          projectIds: [projectId],
        })
        .expect(201)
    ).body as Learning;
    await agent
      .put(`/learnings/${learning.id}/projects/${projectId}`)
      .send({ status: 'APPLIED', appliedAt })
      .expect(200);
    return learning.id;
  }

  it('asks for a session', () => agentFor(app).get('/portfolio').expect(401));

  it('starts empty and copies nothing from the account', async () => {
    expect(await portfolioOf(await signedIn())).toEqual({
      displayName: null,
      headline: null,
      about: null,
      email: null,
      linkedinUrl: null,
      githubUrl: null,
      resumeUrl: null,
      projects: [],
    });
  });

  it('saves part of the profile, keeps the rest, and clears with null', async () => {
    const agent = await signedIn();
    await agent
      .patch('/portfolio')
      .send({ displayName: 'Ana', email: 'ana@example.com' })
      .expect(200);
    const { body } = await agent
      .patch('/portfolio')
      .send({ email: null, headline: 'Dev' })
      .expect(200);
    expect(body).toMatchObject({ displayName: 'Ana', email: null, headline: 'Dev' });
  });

  it('refuses links that are not http(s)', async () => {
    const agent = await signedIn();
    await agent.patch('/portfolio').send({ linkedinUrl: 'javascript:alert(1)' }).expect(400);
  });

  it('tells a project with its data, its story and only the idea and date of a learning', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, 'Routinely');
    const older = await applied(agent, project.id, 'Índice composto', '2026-01-02');
    const newer = await applied(agent, project.id, 'Fila', '2026-02-03');
    await applied(agent, project.id, 'Não escolhido', '2026-02-04');
    const { body } = await choose(agent, project.id, {
      problem: 'Rotina perdida',
      technologies: ['NestJS'],
      learningIds: [older, newer],
    }).expect(200);
    expect(body.projects).toEqual([
      {
        projectId: project.id,
        name: 'Routinely',
        description: 'Sobre',
        url: null,
        problem: 'Rotina perdida',
        contribution: null,
        result: null,
        technologies: ['NestJS'],
        learnings: [
          { id: newer, idea: 'Fila', appliedAt: '2026-02-03' },
          { id: older, idea: 'Índice composto', appliedAt: '2026-01-02' },
        ],
      },
    ]);
  });

  it('shows nothing about the progress of a project', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, 'Site da padaria');
    await agent
      .patch(`/projects/${project.id}`)
      .send({ stage: 'ACTIVE', goal: 'meta-privada', dueOn: '2027-01-31', important: true })
      .expect(200);
    await agent.post(`/projects/${project.id}/steps`).send({ text: 'passo-privado' }).expect(201);
    await choose(agent, project.id).expect(200);
    await prisma.project.update({ where: { id: project.id }, data: { pushedAt: new Date() } });

    const portfolio = await portfolioOf(agent);
    expect(portfolio.projects).toHaveLength(1);
    const body = JSON.stringify(portfolio);
    for (const hidden of [
      'meta-privada',
      '2027-01-31',
      'passo-privado',
      'stage',
      'important',
      'progressAt',
      'pushedAt',
    ]) {
      expect(body).not.toContain(hidden);
    }
  });

  it('only shows learnings applied there, and drops one whose stamp is undone', async () => {
    const agent = await signedIn();
    const project = await createProject(agent, 'A');
    const other = await createProject(agent, 'B');
    const elsewhere = await applied(agent, other.id, 'De outro', '2026-01-02');
    const refused = await choose(agent, project.id, { learningIds: [elsewhere] }).expect(400);
    expect(refused.body.code).toBe('LEARNING_NOT_APPLIED');
    expect((await portfolioOf(agent)).projects).toEqual([]);

    const own = await applied(agent, project.id, 'Daqui', '2026-01-02');
    await choose(agent, project.id, { learningIds: [own] }).expect(200);
    await agent
      .put(`/learnings/${own}/projects/${project.id}`)
      .send({ status: 'PLANNED' })
      .expect(200);
    expect((await portfolioOf(agent)).projects[0]?.learnings).toEqual([]);
    await agent.delete(`/learnings/${own}`).expect(204);
    expect((await portfolioOf(agent)).projects).toHaveLength(1);
  });

  it('holds at five, even when asked twice at once, and edits one when full', async () => {
    const agent = await signedIn();
    const ids: string[] = [];
    for (const name of ['1', '2', '3', '4', '5', '6'])
      ids.push((await createProject(agent, name)).id);
    for (const id of ids.slice(0, 4)) await choose(agent, id).expect(200);
    const last = await Promise.all(ids.slice(4).map((id) => choose(agent, id)));
    expect(last.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(last.find(({ status }) => status === 409)?.body.code).toBe('PORTFOLIO_FULL');
    await choose(agent, ids[0] as string, { result: 'Novo' }).expect(200);
    const { projects } = await portfolioOf(agent);
    expect(projects).toHaveLength(5);
    expect(projects[0]?.result).toBe('Novo');
  });

  it('reorders the whole set only, and takes projects out without deleting them', async () => {
    const agent = await signedIn();
    const [a, b, c] = [
      await createProject(agent, 'A'),
      await createProject(agent, 'B'),
      await createProject(agent, 'C'),
    ];
    for (const { id } of [a, b, c]) await choose(agent, id).expect(200);
    const names = async () => (await portfolioOf(agent)).projects.map(({ name }) => name);
    await agent
      .put('/portfolio/order')
      .send({ projectIds: [c.id, a.id, b.id] })
      .expect(200);
    expect(await names()).toEqual(['C', 'A', 'B']);
    const partial = await agent
      .put('/portfolio/order')
      .send({ projectIds: [a.id, b.id] })
      .expect(409);
    expect(partial.body.code).toBe('PORTFOLIO_CHANGED');

    await agent.delete(`/portfolio/projects/${c.id}`).expect(204);
    await agent.delete(`/portfolio/projects/${c.id}`).expect(404);
    await agent.get(`/projects/${c.id}`).expect(200);
    await agent.delete(`/projects/${a.id}`).expect(204);
    expect(await names()).toEqual(['B']);
  });

  it("does not reach another person's projects", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const project = await createProject(owner, 'Meu');
    await choose(intruder, project.id).expect(404);
    await choose(owner, project.id).expect(200);
    await intruder.delete(`/portfolio/projects/${project.id}`).expect(404);
    await intruder
      .put('/portfolio/order')
      .send({ projectIds: [project.id] })
      .expect(409);
    expect((await portfolioOf(intruder)).projects).toEqual([]);
    expect((await portfolioOf(owner)).projects).toHaveLength(1);
  });
});
