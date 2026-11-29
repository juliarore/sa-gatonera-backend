import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

export function RateLimit(config: { limit: number; ttl: number }) {
  return applyDecorators(
    UseGuards(ThrottlerGuard),
    Throttle({ default: config }),
    ApiTooManyRequestsResponse({ description: 'Too many requests' }),
  );
}
