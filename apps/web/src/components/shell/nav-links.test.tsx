import { render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { uuid } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { API, server } from '@/test/server';
import { AppShell } from './app-shell';
import { SidebarLinks, TabBarLinks } from './nav-links';

let pathname = '/jardim';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const TABS = [
  ['Aprendizados', '/aprendizados'],
  ['Projetos', '/projetos'],
  ['Vagas', '/vagas'],
  ['Jardim', '/jardim'],
  ['Portfólio', '/portfolio'],
];

describe.each([
  ['sidebar', SidebarLinks, [...TABS, ['Ajustes', '/ajustes']]],
  ['tab bar', TabBarLinks, TABS],
])('%s navigation', (_name, Links, expected) => {
  it('shows exactly its destinations, in order', () => {
    render(<Links />);
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual(expected);
  });

  it('marks the current section from the pathname', () => {
    pathname = '/vagas/1';
    render(<Links />);
    const current = screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'));
    expect(current.map((link) => link.textContent)).toEqual(['Vagas']);
  });
});

describe('phone top bar', () => {
  const topBar = async () => {
    server.use(
      http.get(`${API}/auth/me`, () =>
        HttpResponse.json({
          id: uuid(1),
          email: 'ana@example.com',
          name: 'Ana',
          timezone: 'America/Manaus',
        }),
      ),
    );
    renderWithProviders(<AppShell>conteúdo</AppShell>);
    const bar = within(screen.getByRole('banner'));
    await bar.findByRole('button', { name: 'Sair da conta' });
    return bar;
  };

  it('leads to Ajustes, next to the theme and the way out', async () => {
    pathname = '/projetos';
    const bar = await topBar();
    const link = bar.getByRole('link', { name: 'Ajustes' });
    expect(link).toHaveAttribute('href', '/ajustes');
    expect(link).not.toHaveAttribute('aria-current');
    expect(bar.getByRole('button', { name: /Tocar para trocar/ })).toBeInTheDocument();
  });

  it('says when Ajustes is the current page', async () => {
    pathname = '/ajustes';
    const bar = await topBar();
    expect(bar.getByRole('link', { name: 'Ajustes' })).toHaveAttribute('aria-current', 'page');
  });
});
