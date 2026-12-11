import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createThemeSchema,
  themeSchema,
  updateThemeSchema,
  type CreateThemeInput,
  type Theme,
  type UpdateThemeInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ThemesService } from './themes.service';

@ApiTags('themes')
@Controller('themes')
export class ThemesController {
  constructor(
    private readonly service: ThemesService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os temas do usuário, em ordem alfabética' })
  @ApiZodResponse(z.array(themeSchema))
  list(): Promise<Theme[]> {
    return this.service.list(this.currentUser.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cria um tema' })
  @ApiZodBody(createThemeSchema)
  @ApiZodResponse(themeSchema, 201)
  create(@Body(new ZodValidationPipe(createThemeSchema)) body: CreateThemeInput): Promise<Theme> {
    return this.service.create(this.currentUser.id, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Renomeia um tema e/ou muda a cor' })
  @ApiIdParam()
  @ApiZodBody(updateThemeSchema)
  @ApiZodResponse(themeSchema)
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(updateThemeSchema)) body: UpdateThemeInput,
  ): Promise<Theme> {
    return this.service.update(this.currentUser.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga um tema' })
  @ApiIdParam()
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.remove(this.currentUser.id, id);
  }
}
