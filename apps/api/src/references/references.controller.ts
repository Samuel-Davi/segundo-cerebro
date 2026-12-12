import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createReferenceSchema,
  referenceSchema,
  updateReferenceSchema,
  type CreateReferenceInput,
  type Reference,
  type UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReferencesService } from './references.service';

@ApiTags('references')
@Controller('references')
export class ReferencesController {
  constructor(
    private readonly service: ReferencesService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as referências do jardim, da mais nova para a mais antiga' })
  @ApiZodResponse(z.array(referenceSchema))
  list(): Promise<Reference[]> {
    return this.service.list(this.currentUser.id);
  }

  @Post()
  @ApiOperation({ summary: 'Guarda uma referência (só o link e o tipo são obrigatórios)' })
  @ApiZodBody(createReferenceSchema)
  @ApiZodResponse(referenceSchema, 201)
  create(
    @Body(new ZodValidationPipe(createReferenceSchema)) body: CreateReferenceInput,
  ): Promise<Reference> {
    return this.service.create(this.currentUser.id, body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita uma referência (themeIds substitui o conjunto)' })
  @ApiIdParam()
  @ApiZodBody(updateReferenceSchema)
  @ApiZodResponse(referenceSchema)
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(updateReferenceSchema)) body: UpdateReferenceInput,
  ): Promise<Reference> {
    return this.service.update(this.currentUser.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga uma referência' })
  @ApiIdParam()
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.remove(this.currentUser.id, id);
  }
}
