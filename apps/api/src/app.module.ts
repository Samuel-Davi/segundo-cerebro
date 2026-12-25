import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { APP_CONFIG, ConfigModule, type AppConfig } from './config/config.module';
import { GithubModule } from './github/github.module';
import { HealthModule } from './health/health.module';
import { LearningsModule } from './learnings/learnings.module';
import { OpportunitiesModule } from './opportunities/opportunities.module';
import { PortfolioModule } from './portfolio/portfolio.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProjectsModule } from './projects/projects.module';
import { ReferencesModule } from './references/references.module';
import { TelegramModule } from './telegram/telegram.module';
import { ThemesModule } from './themes/themes.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.LOG_LEVEL,
          // Service lines (including background jobs) must not carry the whole request object.
          quietReqLogger: true,
          // Structured JSON in production; readable output in development.
          transport:
            config.NODE_ENV === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              'req.headers["x-proxy-secret"]',
              'req.headers["x-telegram-bot-api-secret-token"]',
              'req.headers["x-goog-api-key"]',
              'req.headers["x-api-key"]',
              '*.apiKey',
              '*.GEMINI_API_KEY',
              '*.ANTHROPIC_API_KEY',
            ],
            censor: '[redacted]',
          },
          autoLogging: { ignore: (req) => req.url === '/health' },
        },
      }),
    }),
    PrismaModule,
    CommonModule,
    AuthModule,
    UsersModule,
    ThemesModule,
    ProjectsModule,
    OpportunitiesModule,
    GithubModule,
    LearningsModule,
    ReferencesModule,
    PortfolioModule,
    TelegramModule,
    AiModule,
    HealthModule,
  ],
})
export class AppModule {}
