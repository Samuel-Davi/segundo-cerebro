import { Logger, type INestApplication } from '@nestjs/common';
import type { Project } from '@segundo-cerebro/shared';
import { GithubClient } from '../src/github/github-client';
import { PushesService } from '../src/github/pushes.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { ProjectsRepository } from '../src/projects/projects.repository';
import { FakeGithubClient } from '../src/testing/fake-github-client';
import { agentFor, createTestApp, registerAndLogin, resetDatabase, type Agent } from './test-app';

const before = new Date('2026-12-01T10:00:00Z');
const after = new Date('2026-12-21T14:30:00Z');
const repo = (name: string) => `https://github.com/ana/${name}`;

describe('Last pushes from GitHub (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let github: FakeGithubClient;

  beforeAll(async () => {
    github = new FakeGithubClient();
    ({ app, prisma } = await createTestApp((builder) =>
      builder.overrideProvider(GithubClient).useValue(github),
    ));
  });
  beforeEach(async () => {
    jest.restoreAllMocks();
    github.calls.length = 0;
    github.replies.clear();
    await resetDatabase(prisma);
  });
  afterAll(() => app.close());

  async function signedIn() {
    const agent = agentFor(app);
    const user = await registerAndLogin(agent);
    return { agent, userId: user.id };
  }

  async function createProject(agent: Agent, name: string, url?: string, stage = 'ACTIVE') {
    const response = await agent.post('/projects').send({ name, url, stage }).expect(201);
    return response.body as Project;
  }

  const stored = (id: string) => prisma.project.findUniqueOrThrow({ where: { id } });
  const refresh = (userId: string) => app.get(PushesService).refresh(userId);

  it("reads only the person's active projects that have a repository", async () => {
    const { agent, userId } = await signedIn();
    const horta = await createProject(agent, 'Horta', repo('horta'));
    const paused = await createProject(agent, 'Pausado', repo('pausado'), 'PAUSED');
    await createProject(agent, 'Sem link');
    await createProject(agent, 'Outro site', 'https://gitlab.com/ana/outro');
    const other = await signedIn();
    const theirs = await createProject(other.agent, 'Alheio', repo('alheio'));
    github.replies.set('ana/horta', after);

    await expect(refresh(userId)).resolves.toEqual([]);

    expect(github.calls).toEqual([{ owner: 'ana', repo: 'horta' }]);
    expect((await stored(horta.id)).pushedAt).toEqual(after);
    expect((await stored(paused.id)).pushedAt).toBeNull();
    expect((await stored(theirs.id)).pushedAt).toBeNull();
  });

  it('a failed read keeps the old date, names the project and spares the others', async () => {
    const { agent, userId } = await signedIn();
    const horta = await createProject(agent, 'Horta', repo('horta'));
    const treinos = await createProject(agent, 'App de treinos', repo('treinos'));
    await prisma.project.update({ where: { id: treinos.id }, data: { pushedAt: before } });
    const { progressAt } = await stored(horta.id);
    github.replies.set('ana/horta', after).set('ana/treinos', new Error('GitHub answered 404'));

    await expect(refresh(userId)).resolves.toEqual(['App de treinos']);

    expect((await stored(treinos.id)).pushedAt).toEqual(before);
    expect(await stored(horta.id)).toMatchObject({ pushedAt: after, progressAt });
  });

  it('a failed write names the project, is logged and spares the others', async () => {
    const { agent, userId } = await signedIn();
    const agenda = await createProject(agent, 'Agenda', repo('agenda'));
    const horta = await createProject(agent, 'Horta', repo('horta'));
    const zelador = await createProject(agent, 'Zelador', repo('zelador'));
    for (const name of ['agenda', 'horta', 'zelador']) github.replies.set(`ana/${name}`, after);
    const repository = app.get(ProjectsRepository);
    const recordPush = repository.recordPush.bind(repository);
    jest.spyOn(repository, 'recordPush').mockImplementation((user, id, url, pushedAt) => {
      if (id === agenda.id) throw new Error('Connection lost');
      return recordPush(user, id, url, pushedAt);
    });
    const warn = jest.spyOn(Logger.prototype, 'warn');

    await expect(refresh(userId)).resolves.toEqual(['Agenda']);

    expect((await stored(agenda.id)).pushedAt).toBeNull();
    expect((await stored(horta.id)).pushedAt).toEqual(after);
    expect((await stored(zelador.id)).pushedAt).toEqual(after);
    expect(warn.mock.calls).toEqual([['Last push not updated for ana/agenda: Connection lost']]);
  });

  it('names the failures in the order of the project list', async () => {
    const { agent, userId } = await signedIn();
    await createProject(agent, 'Agenda', repo('agenda'));
    const zelador = await createProject(agent, 'Zelador', repo('zelador'));
    await agent.patch(`/projects/${zelador.id}`).send({ pinned: true }).expect(200);

    // No reply scripted: both reads fail.
    await expect(refresh(userId)).resolves.toEqual(['Zelador', 'Agenda']);
  });

  it('writes nothing when the url changes while GitHub is being read', async () => {
    const { agent, userId } = await signedIn();
    const horta = await createProject(agent, 'Horta', repo('horta'));
    jest.spyOn(github, 'pushedAt').mockImplementationOnce(async () => {
      await agent
        .patch(`/projects/${horta.id}`)
        .send({ url: repo('pomar') })
        .expect(200);
      return after;
    });

    await expect(refresh(userId)).resolves.toEqual([]);

    expect(await stored(horta.id)).toMatchObject({ url: repo('pomar'), pushedAt: null });
  });
});
