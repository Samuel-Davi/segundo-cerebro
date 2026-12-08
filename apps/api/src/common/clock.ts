import { Injectable } from '@nestjs/common';

/** Source of the current time; overridden in tests to make time-dependent code deterministic. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
