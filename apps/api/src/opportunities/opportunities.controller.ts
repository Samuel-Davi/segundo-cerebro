import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createOpportunitySchema,
  opportunitySchema,
  updateOpportunitySchema,
  type CreateOpportunityInput,
  type Opportunity,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { OpportunitiesService } from './opportunities.service';

@ApiTags('opportunities')
@Controller('opportunities')
export class OpportunitiesController {
  constructor(
    private readonly service: OpportunitiesService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as vagas e os concursos, do mais novo ao mais antigo' })
  @ApiZodResponse(z.array(opportunitySchema))
  list(): Promise<Opportunity[]> {
    return this.service.list(this.currentUser.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra uma vaga ou um concurso' })
  @ApiZodBody(createOpportunitySchema)
  @ApiZodResponse(opportunitySchema, 201)
  create(
    @Body(new ZodValidationPipe(createOpportunitySchema)) body: CreateOpportunityInput,
  ): Promise<Opportunity> {
    return this.service.create(this.currentUser.id, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Uma vaga ou um concurso' })
  @ApiIdParam()
  @ApiZodResponse(opportunitySchema)
  get(@Param('id', IdPipe) id: string): Promise<Opportunity> {
    return this.service.get(this.currentUser.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita, muda a etapa, registra resposta, encerra ou reabre' })
  @ApiIdParam()
  @ApiZodBody(updateOpportunitySchema)
  @ApiZodResponse(opportunitySchema)
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(updateOpportunitySchema)) body: UpdateOpportunityInput,
  ): Promise<Opportunity> {
    return this.service.update(this.currentUser.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga um item cadastrado à mão (o que veio da busca se encerra)' })
  @ApiIdParam()
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.remove(this.currentUser.id, id);
  }
}
