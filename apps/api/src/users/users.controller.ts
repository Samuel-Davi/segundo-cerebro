import { Body, Controller, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { updateMeSchema, userSchema, type UpdateMeInput, type User } from '@segundo-cerebro/shared';
import { CurrentUser } from '../common/current-user';
import { ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly service: UsersService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Patch('me')
  @ApiOperation({ summary: 'Altera o nome e/ou o fuso horário do usuário da sessão' })
  @ApiZodBody(updateMeSchema)
  @ApiZodResponse(userSchema)
  updateMe(@Body(new ZodValidationPipe(updateMeSchema)) body: UpdateMeInput): Promise<User> {
    return this.service.updateMe(this.currentUser.id, body);
  }
}
