import { Logger, Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { IMPORT_CONFIG, importConfig } from './import-config';
import { ImportController } from './import.controller';
import { ImportGuard } from './import.guard';
import { ImportService } from './import.service';
import { OpportunitiesController } from './opportunities.controller';
import { OpportunitiesRepository } from './opportunities.repository';
import { OpportunitiesService } from './opportunities.service';

@Module({
  controllers: [OpportunitiesController, ImportController],
  providers: [
    {
      provide: IMPORT_CONFIG,
      inject: [APP_CONFIG],
      useFactory: (env: AppConfig) => {
        const logger = new Logger('ImportConfig');
        return importConfig(env, (message) => logger.warn(message));
      },
    },
    ImportGuard,
    ImportService,
    OpportunitiesRepository,
    OpportunitiesService,
  ],
  exports: [OpportunitiesService],
})
export class OpportunitiesModule {}
