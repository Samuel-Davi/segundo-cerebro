import { emailSchema } from '@segundo-cerebro/shared';
import { z } from 'zod';
import type { AppConfig } from '../config/config.module';

export interface TelegramConfig {
  token: string;
  /** The only chat the bot talks to. */
  chatId: string;
  /** The account the bot answers for. */
  userEmail: string;
  webhookSecret: string;
  cronSecret: string;
  appUrl?: string;
}

/** Telegram refuses a button with any other address, and the whole message with it. */
const httpsUrlSchema = z.url({ protocol: /^https$/ });

/** Provides `TelegramConfig | null`: null turns the bot off. */
export const TELEGRAM_CONFIG = Symbol('TELEGRAM_CONFIG');

/**
 * All or nothing: with only part of the variables the bot stays off and `warn` gets the names of
 * the others, never a value. A mistake here must not stop the API from starting.
 */
export function telegramConfig(
  env: AppConfig,
  warn: (message: string) => void,
): TelegramConfig | null {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  const userEmail = emailSchema.safeParse(env.TELEGRAM_USER_EMAIL).data;
  const webhookSecret = env.TELEGRAM_WEBHOOK_SECRET;
  const cronSecret = env.CRON_SECRET;
  if (token && chatId && userEmail && webhookSecret && cronSecret) {
    const appUrl = httpsUrlSchema.safeParse(env.APP_URL).data?.replace(/\/+$/, '');
    return { token, chatId, userEmail, webhookSecret, cronSecret, appUrl };
  }
  if (token || chatId || env.TELEGRAM_USER_EMAIL || webhookSecret || cronSecret) {
    const missing = Object.entries({
      TELEGRAM_BOT_TOKEN: token,
      TELEGRAM_CHAT_ID: chatId,
      TELEGRAM_USER_EMAIL: userEmail,
      TELEGRAM_WEBHOOK_SECRET: webhookSecret,
      CRON_SECRET: cronSecret,
    }).flatMap(([name, value]) => (value ? [] : [name]));
    warn(`The Telegram bot is off. Missing or invalid: ${missing.join(', ')}`);
  }
  return null;
}
