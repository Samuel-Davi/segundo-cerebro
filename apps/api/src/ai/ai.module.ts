import { Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module';
import { LLM_TIMING, LlmClient, defaultTiming } from './llm-client';
import { LLM_PROVIDER } from './llm-provider';
import { createLlmProvider } from './providers/create-provider';

/**
 * Provider-agnostic AI layer. Each feature that calls the model sets its own limit per person
 * (see `SuggestionService`).
 */
@Global()
@Module({
  providers: [
    { provide: LLM_PROVIDER, inject: [APP_CONFIG], useFactory: createLlmProvider },
    { provide: LLM_TIMING, useValue: defaultTiming },
    LlmClient,
  ],
  exports: [LlmClient, LLM_PROVIDER],
})
export class AiModule {}
