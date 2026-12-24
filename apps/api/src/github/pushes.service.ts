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
   * those that could not be read, in the order of the project list: they keep their old date.
   */
  async refresh(userId: string): Promise<string[]> {
    const projects = await this.projects.list(userId);
    const failed = await Promise.all(
      projects.map(async ({ id, name, url, stage }) => {
        const repository = stage === 'ACTIVE' ? repositoryOf(url) : null;
        if (!url || !repository) return null;
        let pushedAt: Date;
        try {
          pushedAt = await this.github.pushedAt(repository);
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `GitHub read failed for ${repository.owner}/${repository.repo}: ${reason}`,
          );
          return name;
        }
        await this.repository.recordPush(userId, id, url, pushedAt);
        return null;
      }),
    );
    return failed.filter((name) => name !== null);
  }
}
