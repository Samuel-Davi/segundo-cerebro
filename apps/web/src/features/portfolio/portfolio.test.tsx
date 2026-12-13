import { readFileSync } from 'node:fs';
import type { Portfolio, PortfolioProject, ProjectDetail } from '@segundo-cerebro/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { PAGE_COLORS } from './page-css';
import { PortfolioScreen } from './portfolio-screen';
import { PreviewScreen } from './preview-screen';
import { readiness } from './readiness';
import { renderPage } from './render-page';

vi.mock('./render-page', async (original) => ({
  ...(await original<typeof import('./render-page')>()),
  loadPageFonts: () => Promise.resolve({ inter: 'SU5URVI=', piazzolla: 'UElBWg==' }),
}));

const makeProject = (
  seed: number,
  overrides: Partial<PortfolioProject> = {},
): PortfolioProject => ({
  projectId: uuid(seed),
  name: `Projeto ${seed}`,
  description: null,
  url: null,
  problem: null,
  contribution: null,
  result: null,
  technologies: [],
  learnings: [],
  ...overrides,
});
const empty: Portfolio = {
  displayName: null,
  headline: null,
  about: null,
  email: null,
  linkedinUrl: null,
  githubUrl: null,
  resumeUrl: null,
  projects: [],
};
const ready: Portfolio = {
  ...empty,
  displayName: 'Ana',
  headline: 'Faço APIs',
  email: 'ana@example.com',
  projects: [makeProject(1, { problem: 'Caos' })],
};

const parse = async (portfolio: Portfolio) => ({
  doc: new DOMParser().parseFromString(await renderPage(portfolio, null), 'text/html'),
});

describe('the published page', () => {
  it('leaves no trace of an empty field', async () => {
    const { doc } = await parse({ ...empty, displayName: 'Ana', projects: [makeProject(1)] });
    expect(doc.querySelector('h1')?.textContent).toBe('Ana');
    expect(doc.querySelectorAll('a, dl, .about, .applied')).toHaveLength(0);
    expect(doc.body.textContent).not.toMatch(/null|undefined/);
  });

  it('keeps whatever was typed as text: no markup, no script', async () => {
    const attack = '"><script>alert(1)</script><img src=x onerror=alert(1)>';
    const { doc } = await parse({
      ...ready,
      displayName: attack,
      headline: attack,
      about: attack,
      projects: [makeProject(1, { name: attack, problem: attack, technologies: [attack] })],
    });
    expect(doc.querySelectorAll('script, img')).toHaveLength(0);
    expect(doc.querySelector('h1')?.textContent).toBe(attack);
    expect(doc.querySelector('meta[http-equiv]')?.getAttribute('content')).toMatch(
      /^default-src 'none'/,
    );
  });

  it('asks nothing of other sites: only links lead out', async () => {
    const { doc } = await parse(ready);
    expect(doc.querySelectorAll('link, [src]')).toHaveLength(0);
  });

  it('puts the contact at the top and at the end; LinkedIn takes over without an e-mail', async () => {
    const calls = (doc: Document) =>
      [...doc.querySelectorAll('.call')].map((link) => link.getAttribute('href'));
    const mail = 'mailto:ana@example.com?subject=Contato%20pelo%20portf%C3%B3lio';
    expect(calls((await parse(ready)).doc)).toEqual([mail, mail]);
    const linkedinUrl = 'https://www.linkedin.com/in/ana';
    const { doc } = await parse({ ...ready, email: null, linkedinUrl });
    expect(calls(doc)).toEqual([linkedinUrl, linkedinUrl]);
  });

  it('shows the chosen learnings with their stamps, and names the link by where it goes', async () => {
    const { doc } = await parse({
      ...ready,
      projects: [
        makeProject(1, {
          url: 'https://github.com/ana/app',
          learnings: [{ id: uuid(9), idea: 'Índice composto', appliedAt: '2026-01-02' }],
        }),
        makeProject(2, { url: 'https://app.example.com' }),
      ],
    });
    expect(doc.querySelector('.applied li p')?.textContent).toBe('Índice composto');
    expect(doc.querySelector('.stamp')?.getAttribute('aria-label')).toBe(
      'Aplicado em 2 de janeiro de 2026 no Projeto 1',
    );
    expect([...doc.querySelectorAll('.project a')].map((link) => link.textContent)).toEqual([
      'Ver o código de Projeto 1',
      'Ver o projeto de Projeto 2',
    ]);
  });

  it("uses the notebook's colours, as globals.css has them", () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    const [light = '', dark = ''] = css.split(":root[data-theme='dark']");
    for (const [theme, source] of [
      ['light', light],
      ['dark', dark.split('/* Layer 2')[0] ?? ''],
    ] as const) {
      for (const [name, value] of Object.entries(PAGE_COLORS[theme])) {
        expect(source, `${theme} ${name}`).toContain(`--${name}: ${value};`);
      }
    }
  });
});

describe('readiness', () => {
  it('names what is missing, and only advises about the rest', () => {
    expect(readiness(empty).missing).toHaveLength(3);
    expect(readiness({ ...ready, email: null }).missing).toEqual([
      'um contato (e-mail ou LinkedIn)',
    ]);
    expect(readiness(ready)).toEqual({ missing: [], advice: [] });
    const untold = { ...ready, headline: null, projects: [makeProject(1)] };
    expect(readiness(untold)).toMatchObject({ missing: [], advice: { length: 2 } });
  });
});

describe('the app screens', () => {
  let portfolio: Portfolio;
  let sent: unknown[];
  const save = async ({ request }: { request: Request }) => {
    sent.push(await request.json());
    return HttpResponse.json(portfolio);
  };
  const item = (seed: number, status: 'APPLIED' | 'PLANNED'): ProjectDetail['items'][number] => ({
    status,
    appliedAt: status === 'APPLIED' ? '2026-01-02' : null,
    learning: {
      id: uuid(seed),
      number: seed,
      idea: `Ideia ${seed}`,
      sourceKind: 'CLASS',
      sourceTitle: null,
    },
  });
  const listed = (seed: number) => ({
    id: uuid(seed),
    name: `Projeto ${seed}`,
    description: null,
    url: null,
    pinned: false,
    plannedCount: 0,
    appliedCount: 0,
    createdAt: '2026-12-12T12:00:00.000Z',
  });

  beforeEach(() => {
    portfolio = ready;
    sent = [];
    server.use(
      http.get(`${API}/portfolio`, () => HttpResponse.json(portfolio)),
      http.patch(`${API}/portfolio`, save),
      http.put(`${API}/portfolio/order`, save),
      http.put(`${API}/portfolio/projects/:id`, save),
      http.get(`${API}/projects`, () => HttpResponse.json([listed(1), listed(2)])),
      http.get(`${API}/projects/:id`, () =>
        HttpResponse.json({
          ...listed(1),
          items: [51, 52, 53, 54].map((seed) => item(seed, 'APPLIED')).concat(item(55, 'PLANNED')),
        }),
      ),
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json({
          id: uuid(90),
          name: 'Conta',
          email: 'conta@example.com',
          timezone: 'America/Manaus',
          createdAt: '2026-12-12T12:00:00.000Z',
        }),
      ),
    );
  });

  it('never offers the account e-mail, and sends null for a blank field', async () => {
    portfolio = empty;
    renderWithProviders(<PortfolioScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar apresentação' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('E-mail para contato')).toHaveValue('');
    await userEvent.type(within(dialog).getByLabelText('Frase de apresentação'), 'Dev');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ headline: 'Dev', email: null, linkedinUrl: null });
  });

  it('marks no learning by itself, offers only applied ones and stops at three', async () => {
    renderWithProviders(<PortfolioScreen />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Editar Projeto 1 no portfólio' }),
    );
    const dialog = await screen.findByRole('dialog');
    const boxes = await within(dialog).findAllByRole('checkbox');
    expect(boxes).toHaveLength(4);
    for (const box of boxes) expect(box).not.toBeChecked();
    for (const box of boxes.slice(0, 3)) await userEvent.click(box);
    expect(boxes[3]).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Tecnologias'), 'React, , NestJS,React');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      problem: 'Caos',
      contribution: null,
      result: null,
      technologies: ['React', 'NestJS'],
      learningIds: [uuid(51), uuid(52), uuid(53)],
    });
  });

  it('adds a project that is not there yet, and moves one within the ends', async () => {
    portfolio = { ...ready, projects: [makeProject(1)] };
    const { unmount } = renderWithProviders(<PortfolioScreen />);
    const select = await screen.findByLabelText('Adicionar projeto');
    expect(within(select).queryByRole('option', { name: 'Projeto 1' })).not.toBeInTheDocument();
    await userEvent.selectOptions(select, 'Projeto 2');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    unmount();

    sent = [];
    portfolio = { ...ready, projects: [makeProject(1), makeProject(2)] };
    renderWithProviders(<PortfolioScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Subir Projeto 1' }));
    expect(sent).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Subir Projeto 2' }));
    await waitFor(() => expect(sent).toEqual([{ projectIds: [uuid(2), uuid(1)] }]));
  });

  it('downloads exactly what the isolated preview shows', async () => {
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return 'blob:test';
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderWithProviders(<PreviewScreen />);
    const frame = await screen.findByTitle('Prévia da página');
    expect(frame.getAttribute('sandbox')).not.toMatch(/allow-scripts|allow-same-origin/);
    const button = screen.getByRole('button', { name: 'Baixar página' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(click).toHaveBeenCalledOnce();
    expect(blobs[0]?.size).toBe(new Blob([frame.getAttribute('srcdoc') ?? '']).size);
    vi.restoreAllMocks();
  });

  it('does not hand over a page without a contact', async () => {
    portfolio = { ...ready, email: null };
    renderWithProviders(<PreviewScreen />);
    expect(await screen.findByText('Falta um contato (e-mail ou LinkedIn).')).toBeInTheDocument();
    await screen.findByTitle('Prévia da página');
    expect(screen.getByRole('button', { name: 'Baixar página' })).toBeDisabled();
  });
});
