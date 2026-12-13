import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

const digest = (text: string) => createHash('sha256').update(text).digest();

/**
 * Only the web app may call the API: it proves who it is with a shared secret (`PROXY_SECRET`).
 * `/health` stays open for monitoring.
 *
 * The host in front of the API overwrites `X-Forwarded-For` with the web server's own address, so
 * the visitor's comes in `X-Client-Ip`, believed only next to the secret. From here on it is the
 * forwarded address, which is what `req.ip` reads.
 */
export function proxyOnly(secret: string): RequestHandler {
  const expected = digest(secret);
  return (req, res, next) => {
    if (req.path === '/health') return next();
    const given = req.get('x-proxy-secret');
    if (!given || !timingSafeEqual(digest(given), expected)) {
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
