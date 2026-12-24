import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { BotService } from './bot.service';
import { DailyService } from './daily.service';
import { CronGuard, WebhookGuard } from './telegram.guard';
import { telegramUpdateSchema } from './update.schema';

@ApiTags('telegram')
@Controller('telegram')
export class TelegramController {
  constructor(
    private readonly bot: BotService,
    private readonly summary: DailyService,
  ) {}

  /** Called by the schedule in `vercel.json`. A failure answers 5xx, so that it shows there. */
  @Public()
  @UseGuards(CronGuard)
  @Get('daily')
  daily(): Promise<{ sent: boolean }> {
    return this.summary.run();
  }

  /** Always 200 past the guard: any other answer makes Telegram deliver the update again. */
  @Public()
  @UseGuards(WebhookGuard)
  @Post('webhook')
  @HttpCode(200)
  async webhook(@Body() body: unknown): Promise<void> {
    const update = telegramUpdateSchema.safeParse(body);
    if (update.success) await this.bot.handle(update.data);
  }
}
