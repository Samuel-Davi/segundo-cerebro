import { emailSchema } from '@segundo-cerebro/shared';
import type { AppConfig } from '../config/config.module';

export interface ImportConfig {
  secret: string;
  /** The account that receives the items, the same one the bot answers for. */
  userEmail: string;
}

/** The route is open to the internet and has no limit of attempts: the secret is what protects it. */
const MIN_SECRET_LENGTH = 32;

/** Provides `ImportConfig | null`: null means that the route does not exist. */
export const IMPORT_CONFIG = Symbol('IMPORT_CONFIG');

/** `warn` gets the name of the variable at fault, never a value or its length. */
export function importConfig(env: AppConfig, warn: (message: string) => void): ImportConfig | null {
  const secret = env.IMPORT_SECRET;
  if (!secret) return null;
  if (secret.length < MIN_SECRET_LENGTH) {
    warn(`The import of jobs is off. IMPORT_SECRET needs at least ${MIN_SECRET_LENGTH} characters`);
    return null;
  }
  const userEmail = emailSchema.safeParse(env.TELEGRAM_USER_EMAIL).data;
  if (userEmail) return { secret, userEmail };
  warn('The import of jobs is off. Missing or invalid: TELEGRAM_USER_EMAIL');
  return null;
}
