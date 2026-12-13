import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Counts attempts per key in fixed windows, in the database: online the API runs as several
 * copies, and each would keep its own count in memory. Keys (e-mails, IPs) are stored only as a
 * keyed hash, and only until their window ends.
 */
@Injectable()
export class RateLimiter {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /**
   * Records an attempt; false when `key` is over `max` in its window. It counts in one statement,
   * so parallel attempts all count.
   */
  async allow(key: string, max: number, windowMs: number): Promise<boolean> {
    await this.prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "expiresAt" <= now()`;
    const [row] = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "expiresAt")
      VALUES (${this.hash(key)}, 1, now() + ${windowMs} * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET "count" = "RateLimit"."count" + 1
      RETURNING "count"`;
    return (row?.count ?? 0) <= max;
  }

  async reset(key: string): Promise<void> {
    await this.prisma.rateLimit.deleteMany({ where: { key: this.hash(key) } });
  }

  private hash(key: string): string {
    return createHmac('sha256', this.config.JWT_SECRET).update(`rate-limit:${key}`).digest('hex');
  }
}
