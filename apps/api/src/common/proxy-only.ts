import type { RequestHandler } from 'express';
import { safeEqual } from './safe-equal';

/** Monitoring, and what Telegram, the scheduler and the job search call, each with its own secret. */
const OPEN_PATHS = new Set([
  '/health',
  '/telegram/webhook',
  '/telegram/daily',
  '/opportunities/import',
]);

/**
 * Only the web app may call the API: it proves who it is with a shared secret (`PROXY_SECRET`).
 * Only `OPEN_PATHS`, exactly as written, stay open.
 *
 * The host in front of the API overwrites `X-Forwarded-For` with the web server's own address, so
 * the visitor's comes in `X-Client-Ip`, believed only next to the secret. From here on it is the
 * forwarded address, which is what `req.ip` reads.
 */
export function proxyOnly(secret: string): RequestHandler {
  return (req, res, next) => {
    if (OPEN_PATHS.has(req.path)) return next();
    const given = req.get('x-proxy-secret');
    if (!given || !safeEqual(given, secret)) {
      res.status(403).json({ statusCode: 403, code: 'FORBIDDEN', message: 'Acesso negado.' });
      return;
    }
    const clientIp = req.get('x-client-ip');
    if (clientIp) req.headers['x-forwarded-for'] = clientIp;
    else delete req.headers['x-forwarded-for'];
    delete req.headers['x-proxy-secret']; // never reaches a log
    next();
  };
}
