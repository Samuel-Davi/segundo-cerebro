import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createProjectSchema,
  projectDetailSchema,
  projectOrderSchema,
  projectSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type Project,
  type ProjectDetail,
  type ProjectOrderInput,
  type UpdateProjectInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly service: ProjectsService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista os projetos com contagens: fixados primeiro, na ordem escolhida',
  })
  @ApiZodResponse(z.array(projectSchema))
  list(): Promise<Project[]> {
    return this.service.list(this.currentUser.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cria um projeto' })
  @ApiZodBody(createProjectSchema)
  @ApiZodResponse(projectSchema, 201)
  create(
    @Body(new ZodValidationPipe(createProjectSchema)) body: CreateProjectInput,
  ): Promise<Project> {
    return this.service.create(this.currentUser.id, body);
  }

  @Put('order')
  @ApiOperation({ summary: 'Muda a ordem dos projetos (todos, na nova ordem)' })
  @ApiZodBody(projectOrderSchema)
  @ApiZodResponse(z.array(projectSchema))
  reorder(
    @Body(new ZodValidationPipe(projectOrderSchema)) body: ProjectOrderInput,
  ): Promise<Project[]> {
    return this.service.reorder(this.currentUser.id, body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Um projeto com o que falta aplicar e o que já foi aplicado' })
  @ApiIdParam()
  @ApiZodResponse(projectDetailSchema)
  get(@Param('id', IdPipe) id: string): Promise<ProjectDetail> {
    return this.service.get(this.currentUser.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita um projeto' })
  @ApiIdParam()
  @ApiZodBody(updateProjectSchema)
  @ApiZodResponse(projectSchema)
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(updateProjectSchema)) body: UpdateProjectInput,
  ): Promise<Project> {
    return this.service.update(this.currentUser.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga um projeto e suas ligações (os aprendizados ficam)' })
  @ApiIdParam()
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.remove(this.currentUser.id, id);
  }
}
