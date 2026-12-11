import { render, screen } from '@testing-library/react';
import { DESTINATIONS, SidebarLinks, TabBarLinks } from './nav-links';

let pathname = '/jardim';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const EXPECTED = [
  ['Aprendizados', '/aprendizados'],
  ['Projetos', '/projetos'],
  ['Jardim', '/jardim'],
  ['Portfólio', '/portfolio'],
  ['Ajustes', '/ajustes'],
];

describe.each([
  ['sidebar', SidebarLinks],
  ['tab bar', TabBarLinks],
])('%s navigation', (_name, Links) => {
  it('shows exactly the five destinations, in order', () => {
    render(<Links />);
    expect(
      screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual(EXPECTED);
    expect(DESTINATIONS).toHaveLength(5);
  });

  it('marks the current section from the pathname', () => {
    pathname = '/portfolio';
    render(<Links />);
    const current = screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'));
    expect(current.map((link) => link.textContent)).toEqual(['Portfólio']);
  });
});
