import { Prisma } from '@prisma/client';
import type { ThemesRepository } from './themes.repository';
import { ThemesService } from './themes.service';

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(code, { code, clientVersion: 'test' });

type Fake = Partial<Record<keyof ThemesRepository, () => Promise<unknown>>>;

function serviceWith(repository: Fake): ThemesService {
  return new ThemesService(repository as unknown as ThemesRepository);
}

describe('ThemesService', () => {
  const input = { name: 'Leitura', color: 'teal' as const };

  it('turns a unique violation into 409 THEME_NAME_TAKEN, on create and update', async () => {
    const fail = () => Promise.reject(prismaError('P2002'));
    const service = serviceWith({ create: fail, update: fail });
    const taken = { code: 'THEME_NAME_TAKEN', status: 409 };
    await expect(service.create('u', input)).rejects.toMatchObject(taken);
    await expect(service.update('u', 't', input)).rejects.toMatchObject(taken);
  });

  it('turns a missing row into 404 on update and delete', async () => {
    const service = serviceWith({
      update: () => Promise.reject(prismaError('P2025')),
      delete: () => Promise.resolve({ count: 0 }),
    });
    const notFound = { code: 'NOT_FOUND', status: 404 };
    await expect(service.update('u', 't', input)).rejects.toMatchObject(notFound);
    await expect(service.remove('u', 't')).rejects.toMatchObject(notFound);
  });

  it('lets unexpected errors through', async () => {
    const boom = new Error('boom');
    const service = serviceWith({ create: () => Promise.reject(boom) });
    await expect(service.create('u', input)).rejects.toBe(boom);
  });
});
