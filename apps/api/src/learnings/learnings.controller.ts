import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  createLearningSchema,
  learningFiltersSchema,
  learningSchema,
  learningStatsSchema,
  setLinkSchema,
  updateLearningSchema,
  type CreateLearningInput,
  type Learning,
  type LearningFilters,
  type LearningStats,
  type SetLinkInput,
  type UpdateLearningInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { LearningsService } from './learnings.service';

@ApiTags('learnings')
@Controller('learnings')
export class LearningsController {
  constructor(
    private readonly service: LearningsService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os aprendizados, do mais novo para o mais antigo' })
  @ApiQuery({ name: 'theme', required: false, schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({ name: 'project', required: false, schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({ name: 'status', required: false, enum: ['PLANNED', 'APPLIED', 'NONE'] })
  @ApiZodResponse(z.array(learningSchema))
  list(
    @Query(new ZodValidationPipe(learningFiltersSchema)) filters: LearningFilters,
  ): Promise<Learning[]> {
    return this.service.list(this.currentUser.id, filters);
  }

  // Declared before `:id` so "stats" is not taken for an id.
  @Get('stats')
  @ApiOperation({
    summary: 'Total, aplicados, % aplicado e criados nesta semana (fuso do usuário)',
  })
  @ApiZodResponse(learningStatsSchema)
  stats(): Promise<LearningStats> {
    return this.service.stats(this.currentUser.id);
  }

  @Post()
  @ApiOperation({
    summary: 'Registra um aprendizado (projetos escolhidos entram como "quero aplicar")',
  })
  @ApiZodBody(createLearningSchema)
  @ApiZodResponse(learningSchema, 201)
  create(
    @Body(new ZodValidationPipe(createLearningSchema)) body: CreateLearningInput,
  ): Promise<Learning> {
    return this.service.create(this.currentUser.id, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Um aprendizado' })
  @ApiIdParam()
  @ApiZodResponse(learningSchema)
  get(@Param('id', IdPipe) id: string): Promise<Learning> {
    return this.service.get(this.currentUser.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita um aprendizado (themeIds e projectIds substituem o conjunto)' })
  @ApiIdParam()
  @ApiZodBody(updateLearningSchema)
  @ApiZodResponse(learningSchema)
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(updateLearningSchema)) body: UpdateLearningInput,
  ): Promise<Learning> {
    return this.service.update(this.currentUser.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga um aprendizado (o número não é reaproveitado)' })
  @ApiIdParam()
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.remove(this.currentUser.id, id);
  }

  @Put(':id/projects/:projectId')
  @ApiOperation({ summary: 'Liga a um projeto ou muda a ligação (carimbo "aplicado")' })
  @ApiIdParam()
  @ApiIdParam('projectId')
  @ApiZodBody(setLinkSchema)
  @ApiZodResponse(learningSchema)
  setLink(
    @Param('id', IdPipe) id: string,
    @Param('projectId', IdPipe) projectId: string,
    @Body(new ZodValidationPipe(setLinkSchema)) body: SetLinkInput,
  ): Promise<Learning> {
    return this.service.setLink(this.currentUser.id, id, projectId, body);
  }

  @Delete(':id/projects/:projectId')
  @ApiOperation({ summary: 'Desliga o aprendizado do projeto' })
  @ApiIdParam()
  @ApiIdParam('projectId')
  @ApiZodResponse(learningSchema)
  removeLink(
    @Param('id', IdPipe) id: string,
    @Param('projectId', IdPipe) projectId: string,
  ): Promise<Learning> {
    return this.service.removeLink(this.currentUser.id, id, projectId);
  }
}
