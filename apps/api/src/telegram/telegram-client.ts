import { z } from 'zod';
import type { TelegramConfig } from './telegram-config';

const TIMEOUT_MS = 8000;

const answerSchema = z.object({ ok: z.boolean(), description: z.string().optional() });

export type Button = { text: string; data: string } | { text: string; url: string };

export interface BotMessage {
  /** Plain text, sent as it is. */
  text: string;
  /** One per row. */
  buttons: Button[];
}

/** Both calls throw when Telegram does not accept them. */
export abstract class TelegramClient {
  /** Sends to the configured chat. */
  abstract send(message: BotMessage): Promise<void>;
  /** Tells Telegram that the touch on a button was received, which stops its loading state. */
  abstract answerButton(id: string): Promise<void>;
}

export class HttpTelegramClient extends TelegramClient {
  constructor(
    private readonly config: TelegramConfig | null,
    private readonly doFetch: typeof fetch = fetch,
  ) {
    super();
  }

  override async send({ text, buttons }: BotMessage): Promise<void> {
    const keyboard = buttons.map((button) => [
      'url' in button ? button : { text: button.text, callback_data: button.data },
    ]);
    await this.call('sendMessage', {
      chat_id: this.config?.chatId,
      text,
      ...(keyboard.length > 0 && { reply_markup: { inline_keyboard: keyboard } }),
    });
  }

  override async answerButton(id: string): Promise<void> {
    await this.call('answerCallbackQuery', { callback_query_id: id });
  }

  private async call(method: string, body: object): Promise<void> {
    if (!this.config) throw new Error('Telegram is not configured');
    const { token } = this.config;
    // The address carries the token, and `fetch` can quote the address in its errors.
    const failure = (reason: string) =>
      new Error(`Telegram ${method} failed: ${reason.replaceAll(token, '[redacted]')}`);

    const response = await this.doFetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch((error: unknown) => {
      throw failure(String(error));
    });
    const answer = answerSchema.safeParse(await response.json().catch(() => null)).data;
    if (!response.ok || !answer?.ok) {
      throw failure(`${response.status} ${answer?.description ?? ''}`.trim());
    }
  }
}
