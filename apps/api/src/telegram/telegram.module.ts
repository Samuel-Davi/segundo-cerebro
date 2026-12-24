import { Logger, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { ProjectsModule } from '../projects/projects.module';
import { BotService } from './bot.service';
import { HttpTelegramClient, TelegramClient } from './telegram-client';
import { TELEGRAM_CONFIG, telegramConfig, type TelegramConfig } from './telegram-config';
import { TelegramController } from './telegram.controller';

@Module({
  imports: [ProjectsModule],
  controllers: [TelegramController],
  providers: [
    {
      provide: TELEGRAM_CONFIG,
      inject: [APP_CONFIG],
      useFactory: (env: AppConfig) => {
        const logger = new Logger('TelegramConfig');
        return telegramConfig(env, (message) => logger.warn(message));
      },
    },
    {
      provide: TelegramClient,
      inject: [TELEGRAM_CONFIG],
      useFactory: (config: TelegramConfig | null) => new HttpTelegramClient(config),
    },
    BotService,
  ],
})
export class TelegramModule {}
