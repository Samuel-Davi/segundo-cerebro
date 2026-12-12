import { render, screen } from '@testing-library/react';
import { CatalogNumber } from './catalog-number';
import { Stamp } from './stamp';

const realMatchMedia = window.matchMedia;

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    ...realMatchMedia(query),
    matches: reduce && query.includes('prefers-reduced-motion: reduce'),
  })) as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe('Stamp', () => {
  it('prints APLICADO and the date as 11 DEZ 26', () => {
    render(<Stamp date="2026-12-11" project="Routinely" />);
    expect(screen.getByText('APLICADO')).toBeInTheDocument();
    expect(screen.getByText('11 DEZ 26')).toBeInTheDocument();
  });

  it('reads the full date and the project to assistive tech', () => {
    render(<Stamp date="2026-12-11" project="Routinely" />);
    expect(
      screen.getByRole('img', { name: 'Aplicado em 11 de dezembro de 2026 no Routinely' }),
    ).toBeInTheDocument();
  });

  it('keeps the calendar date, whatever the time zone (no Date parsing shift)', () => {
    render(<Stamp date="2027-01-01" />);
    expect(screen.getByText('01 JAN 27')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Aplicado em 1 de janeiro de 2027' }),
    ).toBeInTheDocument();
  });

  it('keeps the uneven ink on the frame, never on the words', () => {
    render(<Stamp date="2026-12-11" size="sm" />);
    for (const text of ['APLICADO', '11 DEZ 26'])
      expect(screen.getByText(text).closest('[filter]')).toBeNull();
  });

  it('settles with motion only when asked to animate', () => {
    mockReducedMotion(false);
    const { rerender } = render(<Stamp date="2026-12-11" project="Routinely" animate />);
    expect(screen.getByRole('img')).toHaveClass('stamp-settle');
    rerender(<Stamp date="2026-12-11" project="Routinely" />);
    expect(screen.getByRole('img')).not.toHaveClass('stamp-settle');
  });

  it('appears without motion when the visitor prefers reduced motion', () => {
    mockReducedMotion(true);
    render(<Stamp date="2026-12-11" project="Routinely" animate />);
    expect(screen.getByRole('img')).not.toHaveClass('stamp-settle');
  });
});

describe('CatalogNumber', () => {
  it('pads to three digits with tabular numerals', () => {
    render(<CatalogNumber value={24} />);
    const number = screen.getByText('nº 024');
    expect(number).toHaveClass('tabular-nums');
  });

  it('keeps every digit past 999', () => {
    render(<CatalogNumber value={1024} />);
    expect(screen.getByText('nº 1024')).toBeInTheDocument();
  });
});
