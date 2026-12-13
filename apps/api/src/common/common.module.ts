import { Global, Module } from '@nestjs/common';
import { Clock } from './clock';
import { CurrentUser } from './current-user';
import { RateLimiter } from './rate-limiter';

@Global()
@Module({
  providers: [CurrentUser, Clock, RateLimiter],
  exports: [CurrentUser, Clock, RateLimiter],
})
export class CommonModule {}
