import { render, screen } from '@testing-library/react';
import { daysSinceBackup, LocalNotice } from './local-notice';

describe('daysSinceBackup', () => {
  const now = new Date('2026-12-20T15:00:00');

  it('reads the newest online backup and ignores the local ones', () => {
    const files = [
      'segundo-cerebro-online-2026-12-10.sql',
      'segundo-cerebro-online-2026-12-12.sql',
      'segundo-cerebro-2026-12-19.sql',
      'segundo-cerebro-online-2026-12-20.sql.partial',
    ];
    expect(daysSinceBackup(files, now)).toBe(8);
    expect(daysSinceBackup(['segundo-cerebro-online-2026-12-20.sql'], now)).toBe(0);
    expect(daysSinceBackup(['segundo-cerebro-2026-12-19.sql'], now)).toBeNull();
  });
});

describe('LocalNotice', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('is not there until the app is online', () => {
    vi.stubEnv('ONLINE_APP_URL', '');
    const { container } = render(<LocalNotice />);
    expect(container).toBeEmptyDOMElement();
  });

  it('points to the real app', () => {
    vi.stubEnv('ONLINE_APP_URL', 'https://app.example');
    render(<LocalNotice />);
    expect(screen.getByRole('link', { name: 'Abrir o app online' })).toHaveAttribute(
      'href',
      'https://app.example',
    );
  });
});
