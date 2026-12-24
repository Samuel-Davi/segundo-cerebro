import { TelegramClient, type BotMessage } from '../telegram/telegram-client';

/** Telegram for tests: keeps what would have been sent; `failing` makes every call throw. */
export class FakeTelegramClient extends TelegramClient {
  readonly sent: BotMessage[] = [];
  readonly answered: string[] = [];
  failing = false;

  override async send(message: BotMessage): Promise<void> {
    if (this.failing) throw new Error('FakeTelegramClient is failing');
    this.sent.push(message);
  }

  override async answerButton(id: string): Promise<void> {
    if (this.failing) throw new Error('FakeTelegramClient is failing');
    this.answered.push(id);
  }
}
