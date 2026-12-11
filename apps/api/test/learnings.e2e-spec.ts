import type { INestApplication } from '@nestjs/common';
import type { Learning, LearningStats, Project, Theme } from '@segundo-cerebro/shared';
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

describe('Learnings (e2e)', () => {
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

  async function createLearning(agent: Agent, body: object = {}) {
    const response = await agent
      .post('/learnings')
      .send({ sourceKind: 'CLASS', idea: 'Índices', ...body })
      .expect(201);
    return response.body as Learning;
  }

  async function createProject(agent: Agent, name = 'Routinely') {
    return (await agent.post('/projects').send({ name }).expect(201)).body as Project;
  }

  async function createTheme(agent: Agent, name = 'Banco de dados', color = 'teal') {
    return (await agent.post('/themes').send({ name, color }).expect(201)).body as Theme;
  }

  const setLink = (agent: Agent, learningId: string, projectId: string, body: object) =>
    agent.put(`/learnings/${learningId}/projects/${projectId}`).send(body);

  const ideas = async (agent: Agent, query = '') =>
    ((await agent.get(`/learnings${query}`).expect(200)).body as Learning[]).map((l) => l.idea);

  it('creates with only sourceKind and idea', async () => {
    const agent = await signedIn();
    const learning = await createLearning(agent);
    expect(learning).toEqual({
      id: expect.any(String),
      number: 1,
      sourceKind: 'CLASS',
      sourceTitle: null,
      idea: 'Índices',
      howToApply: null,
      themes: [],
      projects: [],
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect((await agent.get(`/learnings/${learning.id}`).expect(200)).body).toEqual(learning);
  });

  it('numbers per user and never reuses a number', async () => {
    const agent = await signedIn();
    expect((await createLearning(agent)).number).toBe(1);
    const second = await createLearning(agent);
    expect(second.number).toBe(2);
    await agent.delete(`/learnings/${second.id}`).expect(204);
    expect((await createLearning(agent)).number).toBe(3);
    expect((await createLearning(await signedIn())).number).toBe(1);
  });

  it('creates with themes and projects (linked as PLANNED), listed newest first', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    const project = await createProject(agent);
    await createLearning(agent, { idea: 'Primeiro' });
    const learning = await createLearning(agent, {
      idea: 'Segundo',
      sourceTitle: 'Banco de Dados, aula 7',
      howToApply: 'Indexar a busca',
      themeIds: [theme.id],
      projectIds: [project.id],
    });
    expect(learning).toMatchObject({
      sourceTitle: 'Banco de Dados, aula 7',
      howToApply: 'Indexar a busca',
      themes: [{ id: theme.id, name: theme.name, color: theme.color }],
      projects: [
        { projectId: project.id, projectName: 'Routinely', status: 'PLANNED', appliedAt: null },
      ],
    });
    expect(await ideas(agent)).toEqual(['Segundo', 'Primeiro']);
  });

  it("rejects another user's theme or project ids with 404 and creates nothing", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const theme = await createTheme(owner);
    const project = await createProject(owner);

    for (const body of [{ themeIds: [theme.id] }, { projectIds: [project.id] }]) {
      const response = await intruder
        .post('/learnings')
        .send({ sourceKind: 'BOOK', idea: 'x', ...body })
        .expect(404);
      expect(response.body.code).toBe('NOT_FOUND');
    }
    expect(await ideas(intruder)).toEqual([]);
    // The failed attempts did not burn numbers either.
    expect((await createLearning(intruder)).number).toBe(1);
    expect(await prisma.learningTheme.count()).toBe(0);
    expect(await prisma.learningProject.count()).toBe(0);
  });

  it("hides another user's learning and refuses links to it or to their project", async () => {
    const owner = await signedIn();
    const intruder = await signedIn();
    const learning = await createLearning(owner);
    const ownerProject = await createProject(owner);
    const intruderProject = await createProject(intruder, 'Meu');
    const mine = await createLearning(intruder);

    await intruder.get(`/learnings/${learning.id}`).expect(404);
    await intruder.patch(`/learnings/${learning.id}`).send({ idea: 'Invadido' }).expect(404);
    await intruder.delete(`/learnings/${learning.id}`).expect(404);
    await setLink(intruder, learning.id, intruderProject.id, { status: 'PLANNED' }).expect(404);
    await setLink(intruder, mine.id, ownerProject.id, { status: 'PLANNED' }).expect(404);
    await intruder.delete(`/learnings/${learning.id}/projects/${ownerProject.id}`).expect(404);
    await intruder
      .patch(`/learnings/${mine.id}`)
      .send({ projectIds: [ownerProject.id] })
      .expect(404);
    expect(await prisma.learningProject.count()).toBe(0);
    expect((await owner.get(`/learnings/${learning.id}`).expect(200)).body).toEqual(learning);
  });

  it('stamps "applied today" with the date in the user time zone near midnight', async () => {
    const agent = await signedIn(); // America/Manaus by default
    const learning = await createLearning(agent);
    const project = await createProject(agent);
    clock.pinned = new Date('2026-12-12T03:30:00Z'); // 23:30 on Dec 11 in Manaus

    const response = await setLink(agent, learning.id, project.id, { status: 'APPLIED' }).expect(
      200,
    );
    expect((response.body as Learning).projects).toEqual([
      {
        projectId: project.id,
        projectName: 'Routinely',
        status: 'APPLIED',
        appliedAt: '2026-12-11',
      },
    ]);
  });

  it('rejects a stamp date in the future of the user time zone', async () => {
    const agent = await signedIn();
    const learning = await createLearning(agent);
    const project = await createProject(agent);
    clock.pinned = new Date('2026-12-12T03:30:00Z'); // Dec 11 in Manaus, Dec 12 in UTC

    const future = await setLink(agent, learning.id, project.id, {
      status: 'APPLIED',
      appliedAt: '2026-12-12',
    }).expect(400);
    expect(future.body.code).toBe('APPLIED_DATE_IN_FUTURE');
    expect(await prisma.learningProject.count()).toBe(0);
    await setLink(agent, learning.id, project.id, {
      status: 'APPLIED',
      appliedAt: '2026-12-11',
    }).expect(200);
  });

  it('undoing a stamp (PLANNED after APPLIED) clears the date; DELETE removes the link', async () => {
    const agent = await signedIn();
    const learning = await createLearning(agent);
    const project = await createProject(agent);
    await setLink(agent, learning.id, project.id, { status: 'APPLIED', appliedAt: '2026-12-01' });

    const planned = await setLink(agent, learning.id, project.id, { status: 'PLANNED' }).expect(
      200,
    );
    expect((planned.body as Learning).projects).toEqual([
      { projectId: project.id, projectName: 'Routinely', status: 'PLANNED', appliedAt: null },
    ]);
    const removed = await agent
      .delete(`/learnings/${learning.id}/projects/${project.id}`)
      .expect(200);
    expect((removed.body as Learning).projects).toEqual([]);
  });

  it('updates fields, clears optional ones and replaces themes and projects', async () => {
    const agent = await signedIn();
    const [t1, t2] = [await createTheme(agent, 'A'), await createTheme(agent, 'B')];
    const [p1, p2] = [await createProject(agent, 'P1'), await createProject(agent, 'P2')];
    const learning = await createLearning(agent, {
      sourceTitle: 'Aula 7',
      howToApply: 'Assim',
      themeIds: [t1.id],
      projectIds: [p1.id],
    });
    await setLink(agent, learning.id, p1.id, { status: 'APPLIED', appliedAt: '2026-12-01' });

    const response = await agent
      .patch(`/learnings/${learning.id}`)
      .send({
        idea: 'Nova ideia',
        sourceTitle: null,
        howToApply: null,
        themeIds: [t2.id],
        projectIds: [p1.id, p2.id],
      })
      .expect(200);
    const updated = response.body as Learning;
    expect(updated).toMatchObject({
      number: learning.number,
      idea: 'Nova ideia',
      sourceTitle: null,
      howToApply: null,
      themes: [{ id: t2.id }],
    });
    // A project that stays keeps its stamp; a new one comes in as PLANNED.
    expect(updated.projects).toEqual([
      { projectId: p1.id, projectName: 'P1', status: 'APPLIED', appliedAt: '2026-12-01' },
      { projectId: p2.id, projectName: 'P2', status: 'PLANNED', appliedAt: null },
    ]);

    const cleared = await agent
      .patch(`/learnings/${learning.id}`)
      .send({ themeIds: [], projectIds: [] })
      .expect(200);
    expect(cleared.body).toMatchObject({ themes: [], projects: [] });
  });

  it('filters by theme, project and status, combined with AND', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    const [p1, p2] = [await createProject(agent, 'P1'), await createProject(agent, 'P2')];
    const applied = await createLearning(agent, {
      idea: 'applied-p1',
      themeIds: [theme.id],
      projectIds: [p1.id, p2.id],
    });
    await setLink(agent, applied.id, p1.id, { status: 'APPLIED' }).expect(200);
    await createLearning(agent, { idea: 'planned-p2', themeIds: [theme.id], projectIds: [p2.id] });
    await createLearning(agent, { idea: 'none-theme', themeIds: [theme.id] });
    await createLearning(agent, { idea: 'none' });

    expect(await ideas(agent, `?theme=${theme.id}`)).toEqual([
      'none-theme',
      'planned-p2',
      'applied-p1',
    ]);
    expect(await ideas(agent, `?project=${p2.id}`)).toEqual(['planned-p2', 'applied-p1']);
    expect(await ideas(agent, '?status=APPLIED')).toEqual(['applied-p1']);
    expect(await ideas(agent, '?status=PLANNED')).toEqual(['planned-p2', 'applied-p1']);
    expect(await ideas(agent, '?status=NONE')).toEqual(['none', 'none-theme']);
    expect(await ideas(agent, `?theme=${theme.id}&status=NONE`)).toEqual(['none-theme']);
    // With a project, the status is the status of the link to that project.
    expect(await ideas(agent, `?project=${p2.id}&status=APPLIED`)).toEqual([]);
    expect(await ideas(agent, `?project=${p1.id}&status=APPLIED`)).toEqual(['applied-p1']);
    expect(await ideas(agent, `?project=${p2.id}&status=PLANNED`)).toEqual([
      'planned-p2',
      'applied-p1',
    ]);
    await agent.get('/learnings?status=DONE').expect(400);
    await agent.get('/learnings?theme=nope').expect(400);
  });

  it('counts stats with the local week', async () => {
    const agent = await signedIn();
    const project = await createProject(agent);
    const empty = (await agent.get('/learnings/stats').expect(200)).body as LearningStats;
    expect(empty).toEqual({ total: 0, applied: 0, appliedPercent: 0, thisWeek: 0 });

    const created: Learning[] = [];
    for (let i = 0; i < 4; i += 1)
      created.push(await createLearning(agent, { projectIds: [project.id] }));
    const [mondayStart, sundayLate, lastWeek, nextWeek] = created as [
      Learning,
      Learning,
      Learning,
      Learning,
    ];
    await setLink(agent, mondayStart.id, project.id, {
      status: 'APPLIED',
      appliedAt: '2026-12-01',
    });
    // Week of Dec 7 in Manaus: Monday 00:00 and Sunday 23:00 are in, the edges around are out.
    const createdAt: [Learning, string][] = [
      [mondayStart, '2026-12-07T00:00:00-04:00'],
      [sundayLate, '2026-12-13T23:00:00-04:00'],
      [lastWeek, '2026-12-06T23:59:00-04:00'],
      [nextWeek, '2026-12-14T00:00:00-04:00'],
    ];
    for (const [learning, at] of createdAt) {
      await prisma.learning.update({
        where: { id: learning.id },
        data: { createdAt: new Date(at) },
      });
    }
    clock.pinned = new Date('2026-12-14T03:30:00Z'); // Sunday Dec 13, 23:30 in Manaus

    const stats = (await agent.get('/learnings/stats').expect(200)).body as LearningStats;
    expect(stats).toEqual({ total: 4, applied: 1, appliedPercent: 25, thisWeek: 2 });
  });

  it('deleting a theme in use keeps the learning, without the theme', async () => {
    const agent = await signedIn();
    const theme = await createTheme(agent);
    const learning = await createLearning(agent, { themeIds: [theme.id] });
    await agent.delete(`/themes/${theme.id}`).expect(204);
    const after = (await agent.get(`/learnings/${learning.id}`).expect(200)).body as Learning;
    expect(after.themes).toEqual([]);
    expect(after.idea).toBe(learning.idea);
  });

  it('validates input with 400', async () => {
    const agent = await signedIn();
    await agent.post('/learnings').send({ sourceKind: 'CLASS', idea: '  ' }).expect(400);
    await agent.post('/learnings').send({ idea: 'x' }).expect(400);
    const learning = await createLearning(agent);
    await agent.patch(`/learnings/${learning.id}`).send({}).expect(400);
    const project = await createProject(agent);
    await setLink(agent, learning.id, project.id, {
      status: 'APPLIED',
      appliedAt: '2026-13-01',
    }).expect(400);
  });

  it('answers 401 without a session cookie', async () => {
    await request(app.getHttpServer()).get('/learnings').expect(401);
  });
});
