import { Injectable, Logger } from '@nestjs/common';
import { ProjectsRepository } from '../projects/projects.repository';
import { ProjectsService } from '../projects/projects.service';
import { GithubClient } from './github-client';
import { repositoryOf } from './repository-of';

@Injectable()
export class PushesService {
  private readonly logger = new Logger(PushesService.name);

  constructor(
    private readonly projects: ProjectsService,
    private readonly repository: ProjectsRepository,
    private readonly github: GithubClient,
  ) {}

  /**
   * Records the last push of every active project that lives on GitHub. Returns the names of
   * those whose read or write failed, in the order of the project list: they keep their old date.
   */
  async refresh(userId: string): Promise<string[]> {
    const projects = await this.projects.list(userId);
    const failed = await Promise.all(
      projects.map(async ({ id, name, url, stage }) => {
        const repository = stage === 'ACTIVE' ? repositoryOf(url) : null;
        if (!url || !repository) return null;
        try {
          const pushedAt = await this.github.pushedAt(repository);
          await this.repository.recordPush(userId, id, url, pushedAt);
          return null;
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `Last push not updated for ${repository.owner}/${repository.repo}: ${reason}`,
          );
          return name;
        }
      }),
    );
    return failed.filter((name) => name !== null);
  }
}
