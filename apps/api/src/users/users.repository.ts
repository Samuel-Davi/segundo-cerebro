import { Injectable } from '@nestjs/common';
import type { UpdateMeInput } from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  /** `email` as `emailSchema` leaves it, which is how accounts are stored. */
  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /**
   * Takes `day` for the morning summary: false when it, or a later one, was already taken. A
   * single statement, so that of two calls at once only one gets it.
   */
  async claimSummaryDay(userId: string, day: Date): Promise<boolean> {
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, OR: [{ summarySentOn: null }, { summarySentOn: { lt: day } }] },
      data: { summarySentOn: day },
    });
    return count > 0;
  }

  update(userId: string, data: UpdateMeInput) {
    return this.prisma.user.update({ where: { id: userId }, data });
  }
}
