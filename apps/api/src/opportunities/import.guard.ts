import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { ExpressAdapter } from '@nestjs/platform-express';
import type { Express, NextFunction, Request, Response } from 'express';
import { AppError } from '../common/app-error';
import { bearerToken } from '../common/bearer-token';
import { safeEqual } from '../common/safe-equal';
import { IMPORT_CONFIG, type ImportConfig } from './import-config';

const IMPORT_PATH = '/opportunities/import';

/** The job search proves who it is with `IMPORT_SECRET`. Without a configuration: 404. */
@Injectable()
export class ImportGuard implements CanActivate {
  constructor(@Inject(IMPORT_CONFIG) private readonly config: ImportConfig | null) {}

  canActivate(context: ExecutionContext): boolean {
    this.check(context.switchToHttp().getRequest<Request>());
    return true;
  }

  check(request: Request): void {
    if (!this.config) throw new AppError('NOT_FOUND', 'Não encontrado.', 404);
    const given = bearerToken(request);
    if (!given || !safeEqual(given, this.config.secret)) {
      throw AppError.unauthenticated('Acesso negado.');
    }
  }
}

/**
 * Reads the body of the import, only after its secret: Nest reads every body before any guard.
 * 100 full items take up to 3 MB, over the usual limit of 100 kB, which stays on the other routes.
 */
export function readImportBody(adapter: ExpressAdapter, guard: ImportGuard): void {
  const express = adapter.getInstance<Express>();
  express.post(IMPORT_PATH, (request, _response, next) => {
    guard.check(request);
    next();
  });
  adapter.useBodyParser('json', false, {
    limit: '4mb', // near the most that Vercel lets through
    type: (request) => request.method === 'POST' && (request as Request).path === IMPORT_PATH,
  });
  express.use(
    IMPORT_PATH,
    (error: unknown, _request: Request, _response: Response, next: NextFunction) =>
      next(error instanceof AppError ? error : unreadableBody(error)),
  );
  // Nest adds its own parser only when there is none: this one is for all the other routes.
  adapter.useBodyParser('json', false);
}

/** The parser's own message quotes part of the body. */
function unreadableBody(error: unknown): AppError {
  return (error as { status?: number }).status === 413
    ? new AppError('TOO_LARGE', 'O envio passa de 4 MB.', 413)
    : new AppError('INVALID_JSON', 'O corpo não é um JSON válido em UTF-8.');
}
