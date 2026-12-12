import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  portfolioOrderSchema,
  portfolioSchema,
  setPortfolioProjectSchema,
  updatePortfolioSchema,
  type Portfolio,
  type PortfolioOrderInput,
  type SetPortfolioProjectInput,
  type UpdatePortfolioInput,
} from '@segundo-cerebro/shared';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PortfolioService } from './portfolio.service';

/** What the person is preparing to publish. Private like everything else: nothing is served publicly. */
@ApiTags('portfolio')
@Controller('portfolio')
export class PortfolioController {
  constructor(
    private readonly service: PortfolioService,
    private readonly currentUser: CurrentUser,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Apresentação e projetos escolhidos, na ordem da página' })
  @ApiZodResponse(portfolioSchema)
  get(): Promise<Portfolio> {
    return this.service.get(this.currentUser.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Edita a apresentação e os contatos' })
  @ApiZodBody(updatePortfolioSchema)
  @ApiZodResponse(portfolioSchema)
  update(
    @Body(new ZodValidationPipe(updatePortfolioSchema)) body: UpdatePortfolioInput,
  ): Promise<Portfolio> {
    return this.service.update(this.currentUser.id, body);
  }

  @Put('order')
  @ApiOperation({ summary: 'Muda a ordem dos projetos escolhidos' })
  @ApiZodBody(portfolioOrderSchema)
  @ApiZodResponse(portfolioSchema)
  reorder(
    @Body(new ZodValidationPipe(portfolioOrderSchema)) body: PortfolioOrderInput,
  ): Promise<Portfolio> {
    return this.service.reorder(this.currentUser.id, body);
  }

  @Put('projects/:id')
  @ApiOperation({ summary: 'Põe um projeto no portfólio ou troca o que ele conta' })
  @ApiIdParam()
  @ApiZodBody(setPortfolioProjectSchema)
  @ApiZodResponse(portfolioSchema)
  setProject(
    @Param('id', IdPipe) id: string,
    @Body(new ZodValidationPipe(setPortfolioProjectSchema)) body: SetPortfolioProjectInput,
  ): Promise<Portfolio> {
    return this.service.setProject(this.currentUser.id, id, body);
  }

  @Delete('projects/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Tira um projeto do portfólio (o projeto continua)' })
  @ApiIdParam()
  removeProject(@Param('id', IdPipe) id: string): Promise<void> {
    return this.service.removeProject(this.currentUser.id, id);
  }
}
