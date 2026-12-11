import type { Clock } from '../common/clock';
import type { LearningRow } from './learnings.mapper';
import type { LearningsRepository } from './learnings.repository';
import { LearningsService } from './learnings.service';

const row: LearningRow = {
  id: 'l',
  number: 7,
  sourceKind: 'CLASS',
  sourceTitle: null,
  idea: 'Índices',
  howToApply: null,
  createdAt: new Date('2026-12-01T12:00:00Z'),
  updatedAt: new Date('2026-12-01T12:00:00Z'),
  themes: [],
  projects: [],
};

function setup(now: string, timezone = 'America/Manaus') {
  const setLink = jest.fn<Promise<LearningRow | null>, unknown[]>(() => Promise.resolve(row));
  const repository = {
    timezone: () => Promise.resolve(timezone),
    setLink,
    stats: () => Promise.resolve({ total: 8, applied: 3, thisWeek: 2 }),
    findOne: () => Promise.resolve(null),
    delete: () => Promise.resolve({ count: 0 }),
  } as unknown as LearningsRepository;
  const clock = { now: () => new Date(now) } as Clock;
  return { service: new LearningsService(repository, clock), setLink };
}

describe('LearningsService', () => {
  it('stamps today in the user time zone when no date is sent', async () => {
    const { service, setLink } = setup('2026-12-12T03:30:00Z');
    await service.setLink('u', 'l', 'p', { status: 'APPLIED' });
    expect(setLink).toHaveBeenCalledWith('u', 'l', 'p', 'APPLIED', new Date('2026-12-11'));
  });

  it('accepts today and past dates, refuses the next local day', async () => {
    const { service, setLink } = setup('2026-12-12T03:30:00Z');
    await service.setLink('u', 'l', 'p', { status: 'APPLIED', appliedAt: '2026-12-11' });
    await service.setLink('u', 'l', 'p', { status: 'APPLIED', appliedAt: '2025-01-31' });
    await expect(
      service.setLink('u', 'l', 'p', { status: 'APPLIED', appliedAt: '2026-12-12' }),
    ).rejects.toMatchObject({ code: 'APPLIED_DATE_IN_FUTURE', status: 400 });
    expect(setLink).toHaveBeenCalledTimes(2);
  });

  it('clears the stamp for PLANNED, even if a date is sent', async () => {
    const { service, setLink } = setup('2026-12-12T03:30:00Z');
    await service.setLink('u', 'l', 'p', { status: 'PLANNED', appliedAt: '2026-12-01' });
    expect(setLink).toHaveBeenCalledWith('u', 'l', 'p', 'PLANNED', null);
  });

  it('adds the rounded applied percent to the counts', async () => {
    const { service } = setup('2026-12-12T03:30:00Z');
    await expect(service.stats('u')).resolves.toEqual({
      total: 8,
      applied: 3,
      appliedPercent: 38,
      thisWeek: 2,
    });
  });

  it('answers 404 for a learning that is not the user’s', async () => {
    const { service } = setup('2026-12-12T03:30:00Z');
    const notFound = { code: 'NOT_FOUND', status: 404 };
    await expect(service.get('u', 'l')).rejects.toMatchObject(notFound);
    await expect(service.remove('u', 'l')).rejects.toMatchObject(notFound);
  });
});
