import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { ProjectsModule } from '../projects/projects.module';
import { GithubClient, HttpGithubClient } from './github-client';
import { PushesService } from './pushes.service';

@Module({
  imports: [ProjectsModule],
  providers: [
    {
      provide: GithubClient,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new HttpGithubClient(config),
    },
    PushesService,
  ],
  exports: [PushesService],
})
export class GithubModule {}
