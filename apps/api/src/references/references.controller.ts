import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  createPrintSchema,
  createReferenceSchema,
  linkPreviewInputSchema,
  linkPreviewSchema,
  PRINT_MAX_BYTES,
  PRINT_MIME_TYPES,
  referenceSchema,
  referenceSuggestionSchema,
  suggestionStatusSchema,
  suggestReferenceSchema,
  updateReferenceSchema,
  type CreatePrintInput,
  type CreateReferenceInput,
  type LinkPreview,
  type LinkPreviewInput,
  type Reference,
  type ReferenceSuggestion,
  type SuggestionStatus,
  type SuggestReferenceInput,
  type UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from '../common/app-error';
import { CurrentUser } from '../common/current-user';
import { IdPipe } from '../common/id.pipe';
import { RateLimiter } from '../common/rate-limiter';
import { ApiIdParam, ApiZodBody, ApiZodResponse } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PageReader } from '../links/page-reader';
import { ReferencesService } from './references.service';
import { SuggestionService } from './suggestion.service';

const MINUTE_MS = 60_000;

@ApiTags('references')
@Controller('references')
export class ReferencesController {
  constructor(
    private readonly service: ReferencesService,
    private readonly suggestions: SuggestionService,
    private readonly pages: PageReader,
    private readonly limiter: RateLimiter,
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

  @Post('prints')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: PRINT_MAX_BYTES, files: 1, fields: 1 } }),
  )
  @ApiOperation({ summary: 'Guarda um print (PNG, JPEG ou WebP de até 4 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: { type: 'string', format: 'binary' },
        data: { type: 'string', description: 'JSON com title, whyKeep, url e themeIds' },
      },
    },
  })
  @ApiZodResponse(referenceSchema, 201)
  createPrint(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body('data') data: unknown,
  ): Promise<Reference> {
    return this.service.createPrint(this.currentUser.id, printInput(data), file?.buffer);
  }

  @Get(':id/image')
  @ApiOperation({ summary: 'A imagem de um print' })
  @ApiIdParam()
  @ApiProduces(...PRINT_MIME_TYPES)
  async image(
    @Param('id', IdPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { data, mimeType } = await this.service.image(this.currentUser.id, id);
    // The image never changes, but it is one person's. Set only now: an error must not be cached.
    res.setHeader('Cache-Control', 'private, max-age=86400');
    return new StreamableFile(data, { type: mimeType, disposition: 'inline' });
  }

  @Post('preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Busca o título da página de um link (null quando não dá)' })
  @ApiZodBody(linkPreviewInputSchema)
  @ApiZodResponse(linkPreviewSchema)
  async preview(
    @Body(new ZodValidationPipe(linkPreviewInputSchema)) body: LinkPreviewInput,
  ): Promise<LinkPreview> {
    // Each preview makes this server open a page somewhere: nobody needs more than this by hand.
    if (!(await this.limiter.allow(`preview:${this.currentUser.id}`, 30, MINUTE_MS))) {
      throw AppError.tooManyRequests('Muitos títulos em pouco tempo. Tente em um minuto.');
    }
    const { title } = await this.pages.read(body.url);
    return { title };
  }

  @Get('suggestion')
  @ApiOperation({ summary: 'Se a sugestão da IA está configurada' })
  @ApiZodResponse(suggestionStatusSchema)
  suggestionStatus(): SuggestionStatus {
    return { available: this.suggestions.isAvailable() };
  }

  @Post('suggestion')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pede à IA tipo e temas para algo que está sendo guardado' })
  @ApiZodBody(suggestReferenceSchema)
  @ApiZodResponse(referenceSuggestionSchema)
  suggest(
    @Body(new ZodValidationPipe(suggestReferenceSchema)) body: SuggestReferenceInput,
  ): Promise<ReferenceSuggestion> {
    return this.suggestions.suggest(this.currentUser.id, body);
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

/** A multipart form carries text only: the words of a print come as one JSON field. */
function printInput(data: unknown): CreatePrintInput {
  if (data === undefined) return {};
  let value: unknown;
  try {
    value = JSON.parse(String(data));
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Dados inválidos');
  }
  return createPrintSchema.parse(value);
}
