import { HttpStatus, Injectable } from '@nestjs/common';
import {
  LINK_KINDS,
  normalizeName,
  type ReferenceSuggestion,
  type SuggestReferenceInput,
} from '@segundo-cerebro/shared';
import { z } from 'zod';
import { LlmClient } from '../ai/llm-client';
import { isLlmError } from '../ai/llm-provider';
import { loadPrompt, sanitizeForPrompt } from '../ai/prompt-loader';
import { RateLimiter } from '../auth/rate-limiter';
import { AppError } from '../common/app-error';
import { PageReader } from '../links/page-reader';
import { ThemesService } from '../themes/themes.service';

const DAY_MS = 24 * 60 * 60 * 1000;
// The model's daily quota is shared with another app of the same person (PRODUCT.md).
const SUGGESTIONS_PER_DAY = 40;

const outputSchema = z.object({
  kind: z.enum(LINK_KINDS),
  themes: z.array(z.string()).max(3),
  newTheme: z.string().nullable(),
});

/** Type and themes for something being kept. It only suggests: nothing is stored here. */
@Injectable()
export class SuggestionService {
  // In memory, so restarting the API resets the count: enough while it runs on one machine.
  private readonly limiter = new RateLimiter(SUGGESTIONS_PER_DAY, DAY_MS);

  constructor(
    private readonly llm: LlmClient,
    private readonly pages: PageReader,
    private readonly themes: ThemesService,
  ) {}

  isAvailable(): boolean {
    return this.llm.isConfigured();
  }

  async suggest(userId: string, input: SuggestReferenceInput): Promise<ReferenceSuggestion> {
    if (!this.isAvailable()) throw unavailable();
    if (!this.limiter.allow(userId)) {
      throw AppError.tooManyRequests(
        'Você já usou as sugestões de hoje. Escolha o tipo e os temas.',
      );
    }
    const [themes, page] = await Promise.all([
      this.themes.list(userId),
      input.url ? this.pages.read(input.url) : null,
    ]);
    // `<` and `>` go too, so no text can close the <item> block.
    const line = (label: string, text: string | null | undefined, max: number) =>
      text ? [`${label}: ${sanitizeForPrompt(text.replace(/[<>]/g, ' '), max)}`] : [];
    const prompt = [
      `Temas da pessoa: ${JSON.stringify(themes.map((theme) => theme.name))}`,
      '<item>',
      ...line('Endereço', input.url && addressOf(input.url), 300),
      ...line('Título', input.title ?? page?.title, 200),
      ...line('Descrição da página', page?.description, 500),
      ...line('Por que a pessoa guardou', input.whyKeep, 500),
      '</item>',
    ].join('\n');

    let output: z.infer<typeof outputSchema>;
    try {
      output = await this.llm.generateStructured({
        name: 'suggestReference',
        system: loadPrompt('suggest-reference.system'),
        prompt,
        schema: outputSchema,
      });
    } catch (error) {
      if (!isLlmError(error)) throw error;
      if (error.kind === 'RATE_LIMIT') {
        throw AppError.tooManyRequests('A cota da IA acabou por agora. Escolha o tipo e os temas.');
      }
      throw unavailable();
    }

    // The model answers with names; only themes the person really has become ids.
    const byName = new Map(themes.map((theme) => [normalizeName(theme.name), theme.id]));
    const themeIds = new Set<string>();
    for (const name of output.themes) {
      const id = byName.get(normalizeName(name));
      if (id) themeIds.add(id);
    }
    const proposed = output.newTheme?.replace(/\s+/g, ' ').trim().slice(0, 40).trim() ?? '';
    const existing = byName.get(normalizeName(proposed));
    if (existing) themeIds.add(existing);
    return {
      kind: output.kind,
      themeIds: [...themeIds],
      newTheme: proposed && themeIds.size === 0 ? proposed : null,
    };
  }
}

const unavailable = () =>
  new AppError(
    'AI_UNAVAILABLE',
    'A IA não respondeu. Escolha o tipo e os temas.',
    HttpStatus.SERVICE_UNAVAILABLE,
  );

/** Host and path: query strings may carry session ids and other things that are not the subject. */
function addressOf(url: string): string {
  const { hostname, pathname } = new URL(url);
  return `${hostname}${pathname}`;
}
