import { Global, Module } from '@nestjs/common';
import { APP_CONFIG } from '../config/config.module';
import { LLM_TIMING, LlmClient, defaultTiming } from './llm-client';
import { LLM_PROVIDER } from './llm-provider';
import { createLlmProvider } from './providers/create-provider';

/**
 * Provider-agnostic AI layer (no use case yet). Quota and throttling come back with the first
 * feature that calls the model.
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
