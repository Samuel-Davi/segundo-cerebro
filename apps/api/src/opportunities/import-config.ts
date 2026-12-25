import { emailSchema } from '@segundo-cerebro/shared';
import type { AppConfig } from '../config/config.module';

export interface ImportConfig {
  secret: string;
  /** The account that receives the items, the same one the bot answers for. */
  userEmail: string;
}

/** Provides `ImportConfig | null`: null means that the route does not exist. */
export const IMPORT_CONFIG = Symbol('IMPORT_CONFIG');

/** `warn` gets the name of the missing variable, never a value. */
export function importConfig(env: AppConfig, warn: (message: string) => void): ImportConfig | null {
  const secret = env.IMPORT_SECRET;
  if (!secret) return null;
  const userEmail = emailSchema.safeParse(env.TELEGRAM_USER_EMAIL).data;
  if (userEmail) return { secret, userEmail };
  warn('The import of jobs is off. Missing or invalid: TELEGRAM_USER_EMAIL');
  return null;
}
