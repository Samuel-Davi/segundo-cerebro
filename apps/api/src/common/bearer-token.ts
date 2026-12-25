import type { Request } from 'express';

/** What comes after `Authorization: Bearer`. */
export const bearerToken = (request: Request): string | undefined =>
  /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
