import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../common/app-error';
import { safeEqual } from '../common/safe-equal';
import { TELEGRAM_CONFIG, type TelegramConfig } from './telegram-config';

/**
 * These routes are reached from outside the web app, so each one proves its caller with its own
 * secret, before the body is even looked at. With the bot off they do not exist.
 */
@Injectable()
abstract class SecretGuard implements CanActivate {
  constructor(@Inject(TELEGRAM_CONFIG) private readonly config: TelegramConfig | null) {}

  /** The secret the request brought and the one it must match. */
  protected abstract secrets(
    request: Request,
    config: TelegramConfig,
  ): { given: string | undefined; expected: string };

  canActivate(context: ExecutionContext): boolean {
    if (!this.config) throw new AppError('NOT_FOUND', 'Não encontrado.', 404);
    const { given, expected } = this.secrets(
      context.switchToHttp().getRequest<Request>(),
      this.config,
    );
    if (!given || !safeEqual(given, expected)) throw AppError.unauthenticated('Acesso negado.');
    return true;
  }
}

/** Telegram repeats, in a header, the secret registered with the webhook. */
@Injectable()
export class WebhookGuard extends SecretGuard {
  protected override secrets(request: Request, config: TelegramConfig) {
    return {
      given: request.get('x-telegram-bot-api-secret-token'),
      expected: config.webhookSecret,
    };
  }
}

/** Vercel calls its scheduled routes with `CRON_SECRET` as a bearer token. */
@Injectable()
export class CronGuard extends SecretGuard {
  protected override secrets(request: Request, config: TelegramConfig) {
    return {
      given: /^Bearer (.+)$/.exec(request.get('authorization') ?? '')?.[1],
      expected: config.cronSecret,
    };
  }
}
