import { Injectable } from '@nestjs/common';
import type { UpdateMeInput } from '@segundo-cerebro/shared';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  update(userId: string, data: UpdateMeInput) {
    return this.prisma.user.update({ where: { id: userId }, data });
  }
}
