import { Inject, Injectable } from '@nestjs/common';
import { localToday } from '@segundo-cerebro/shared';
import { Clock } from '../common/clock';
import { PushesService } from '../github/pushes.service';
import { fromLocalDate } from '../learnings/learnings.mapper';
import { OpportunitiesService } from '../opportunities/opportunities.service';
import { ProjectsService } from '../projects/projects.service';
import { UsersRepository } from '../users/users.repository';
import { BotService } from './bot.service';
import { dayMessage } from './messages';
import { TelegramClient } from './telegram-client';
import { TELEGRAM_CONFIG, type TelegramConfig } from './telegram-config';

/** The morning summary: at most one a day, and only when something needs attention. */
@Injectable()
export class DailyService {
  constructor(
    @Inject(TELEGRAM_CONFIG) private readonly config: TelegramConfig | null,
    private readonly telegram: TelegramClient,
    private readonly bot: BotService,
    private readonly users: UsersRepository,
    private readonly pushes: PushesService,
    private readonly projects: ProjectsService,
    private readonly opportunities: OpportunitiesService,
    private readonly clock: Clock,
  ) {}

  /**
   * The day is taken before anything else, so a second call cannot send it again. It stays taken
   * when there is nothing to say and when sending fails, which is thrown.
   */
  async run(): Promise<{ sent: boolean }> {
    const { id: userId, timezone: timeZone } = await this.bot.owner();
    const now = this.clock.now();
    const today = fromLocalDate(localToday(timeZone, now));
    if (!(await this.users.claimSummaryDay(userId, today))) return { sent: false };

    const unread = await this.pushes.refresh(userId);
    const projects = await this.projects.list(userId);
    const message = dayMessage(projects, await this.opportunities.list(userId), {
      timeZone,
      now,
      appUrl: this.config?.appUrl,
      greeting: true,
      unread,
    });
    if (!message) return { sent: false };
    await this.telegram.send(message);
    return { sent: true };
  }
}
