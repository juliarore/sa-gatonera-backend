import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { NAME_PATTERN } from '../constants/name.constants';

export function Trim(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

export function IsRequiredText(): PropertyDecorator {
  return applyDecorators(Trim(), IsString(), IsNotEmpty());
}

export function NullableText(): PropertyDecorator {
  return applyDecorators(
    IsOptional(),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() || null : value,
    ),
    IsString(),
  );
}

export function MatchesName(): PropertyDecorator {
  return Matches(NAME_PATTERN, {
    message:
      '$property can only contain letters, spaces, hyphens, apostrophes and periods',
  });
}
