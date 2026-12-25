import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  importOpportunitiesSchema,
  importResponseSchema,
  type ImportOpportunitiesInput,
  type ImportResponse,
} from '@segundo-cerebro/shared';
import { Public } from '../auth/public.decorator';
import { ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ImportGuard } from './import.guard';
import { ImportService } from './import.service';

/** Called by the daily job search, which is another project: see `docs/vagas-import.md`. */
@ApiTags('opportunities')
@Controller('opportunities')
export class ImportController {
  constructor(private readonly service: ImportService) {}

  @Public()
  @UseGuards(ImportGuard)
  @Post('import')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Recebe o que a busca diária encontrou (contrato em docs)' })
  @ApiZodBody(importOpportunitiesSchema)
  @ApiZodResponse(importResponseSchema)
  import(
    @Body(new ZodValidationPipe(importOpportunitiesSchema)) body: ImportOpportunitiesInput,
  ): Promise<ImportResponse> {
    return this.service.run(body.items);
  }
}
