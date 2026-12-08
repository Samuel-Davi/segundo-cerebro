import { Injectable } from '@nestjs/common';
import type { UpdateMeInput, User } from '@segundo-cerebro/shared';
import { AppError } from '../common/app-error';
import { toUser } from './user.mapper';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  /** Updates the signed-in user's own profile (name and/or timezone). */
  async updateMe(userId: string, input: UpdateMeInput): Promise<User> {
    if (!(await this.repository.findById(userId))) throw AppError.unauthenticated();
    return toUser(await this.repository.update(userId, input));
  }
}
