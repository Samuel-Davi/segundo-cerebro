import { Inject, Injectable, Logger } from '@nestjs/common';
import { idSchema } from '@segundo-cerebro/shared';
import { Clock } from '../common/clock';
import { ProjectsService } from '../projects/projects.service';
import { StepsService } from '../projects/steps.service';
import { UsersRepository } from '../users/users.repository';
import {
  ALREADY_DONE,
  ALREADY_OPEN,
  ambiguousNameMessage,
  findByName,
  HELP,
  NAME_NOT_FOUND,
  nextStepsMessage,
  NOTHING_TODAY,
  pickDoneMessage,
  projectMessage,
  STEP_GONE,
  stepDoneMessage,
  stepUndoneMessage,
  todayMessage,
  TRY_AGAIN,
} from './messages';
import { TelegramClient, type BotMessage } from './telegram-client';
import { TELEGRAM_CONFIG, type TelegramConfig } from './telegram-config';
import type { TelegramUpdate } from './update.schema';

@Injectable()
export class BotService {
  private readonly logger = new Logger(BotService.name);

  constructor(
    @Inject(TELEGRAM_CONFIG) private readonly config: TelegramConfig | null,
    private readonly telegram: TelegramClient,
    private readonly users: UsersRepository,
    private readonly projects: ProjectsService,
    private readonly steps: StepsService,
    private readonly clock: Clock,
  ) {}

  /** Never throws. One attempt at each delivery: a step already changed stays changed. */
  async handle(update: TelegramUpdate): Promise<void> {
    const button = 'callback_query' in update ? update.callback_query : null;
    const { chat } = 'callback_query' in update ? update.callback_query.message : update.message;
    if (chat.id !== this.config?.chatId) return;

    const answer = await this.answer(update).catch((error: unknown) => {
      this.logFailure('Bot failed to answer', error);
      return TRY_AGAIN;
    });
    if (button) {
      await this.telegram
        .answerButton(button.id)
        .catch((error: unknown) => this.logFailure('Button not answered', error));
    }
    await this.telegram
      .send(answer)
      .catch((error: unknown) => this.logFailure('Message not sent', error));
  }

  /** The person the bot works for, whatever session the request may carry. */
  async owner(): Promise<{ id: string; timezone: string }> {
    const user = this.config && (await this.users.findByEmail(this.config.userEmail));
    if (!user) throw new Error('TELEGRAM_USER_EMAIL has no account');
    return { id: user.id, timezone: user.timezone };
  }

  private answer(update: TelegramUpdate): Promise<BotMessage> {
    return 'callback_query' in update
      ? this.press(update.callback_query.data)
      : this.command(update.message.text);
  }

  private async command(text: string): Promise<BotMessage> {
    // `/proximo@name_of_the_bot receitas`: the name after the @ is optional.
    const [, name, argument] = /^\/(\w+)(?:@\w+)?(?:\s+(.+))?$/s.exec(text.trim()) ?? [];
    if (name !== 'hoje' && name !== 'proximo' && name !== 'feito') return HELP;

    const { id: userId, timezone: timeZone } = await this.owner();
    const projects = await this.projects.list(userId);
    const when = { timeZone, now: this.clock.now() };
    if (name === 'hoje') {
      return todayMessage(projects, { ...when, appUrl: this.config?.appUrl }) ?? NOTHING_TODAY;
    }
    if (name === 'feito') return pickDoneMessage(projects, when);
    if (!argument) return nextStepsMessage(projects, when);

    const [found, ...others] = findByName(projects, argument);
    if (!found) return NAME_NOT_FOUND;
    if (others.length > 0) return ambiguousNameMessage([found, ...others]);
    return projectMessage(await this.projects.get(userId, found.id), when);
  }

  /**
   * Buttons may be old or delivered twice. Any write to a step dates the project's progress, so
   * what is already as asked is found out before writing.
   */
  private async press(data: string): Promise<BotMessage> {
    const [, action, id] = /^(feito|desfazer):(.+)$/.exec(data) ?? [];
    const stepId = idSchema.safeParse(id).data;
    if (!action || !stepId) return STEP_GONE;
    const { id: userId } = await this.owner();
    const step = await this.steps.find(userId, stepId);
    if (!step) return STEP_GONE;

    const done = action === 'feito';
    if (done === Boolean(step.doneOn)) return done ? ALREADY_DONE : ALREADY_OPEN;
    const project = await this.steps.update(userId, step.projectId, stepId, { done });
    return done
      ? stepDoneMessage({ id: stepId, text: step.text }, project.nextStep)
      : stepUndoneMessage(step.text);
  }

  private logFailure(what: string, error: unknown): void {
    this.logger.error(`${what}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
