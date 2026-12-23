import { Body, Controller, Delete, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createProjectStepSchema,
  projectDetailSchema,
  projectStepOrderSchema,
  updateProjectStepSchema,
  type CreateProjectStepInput,
  type ProjectDetail,
  type ProjectStepOrderInput,
  type UpdateProjectStepInput,
} from '@segundo-cerebro/shared';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StepsService } from './steps.service';

@ApiTags('projects')
@Controller('projects/:id/steps')
export class StepsController {
  constructor(
    private readonly service: StepsService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Cria um passo, no fim dos abertos' })
  @ApiIdParam()
  @ApiZodBody(createProjectStepSchema)
  @ApiZodResponse(projectDetailSchema, 201)
  create(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(createProjectStepSchema)) body: CreateProjectStepInput,
  ): Promise<ProjectDetail> {
    return this.service.create(this.currentUser.id, id, body);
  }

  @Put('order')
  @ApiOperation({ summary: 'Muda a ordem dos passos (todos os abertos, na nova ordem)' })
  @ApiIdParam()
  @ApiZodBody(projectStepOrderSchema)
  @ApiZodResponse(projectDetailSchema)
  reorder(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(projectStepOrderSchema)) body: ProjectStepOrderInput,
  ): Promise<ProjectDetail> {
    return this.service.reorder(this.currentUser.id, id, body);
  }

  @Patch(':stepId')
  @ApiOperation({ summary: 'Edita, conclui ou reabre um passo' })
  @ApiIdParam()
  @ApiIdParam('stepId')
  @ApiZodBody(updateProjectStepSchema)
  @ApiZodResponse(projectDetailSchema)
  update(
    @Param('id', IdPipe) id: string,
    @Param('stepId', IdPipe) stepId: string,
    @Body(new ZodValidationPipe(updateProjectStepSchema)) body: UpdateProjectStepInput,
  ): Promise<ProjectDetail> {
    return this.service.update(this.currentUser.id, id, stepId, body);
  }

  @Delete(':stepId')
  @ApiOperation({ summary: 'Apaga um passo' })
  @ApiIdParam()
  @ApiIdParam('stepId')
  @ApiZodResponse(projectDetailSchema)
  remove(
    @Param('id', IdPipe) id: string,
    @Param('stepId', IdPipe) stepId: string,
  ): Promise<ProjectDetail> {
    return this.service.remove(this.currentUser.id, id, stepId);
  }
}
