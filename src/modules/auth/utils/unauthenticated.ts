import { HttpException, UnauthorizedException } from '@nestjs/common';
import { coded } from '../../../common/errors/coded-exception';
import { AuthErrorCode } from '../enums/auth-error-code.enum';

export function unauthenticated(): HttpException {
  return coded(
    UnauthorizedException,
    'Authentication required',
    AuthErrorCode.Unauthenticated,
  );
}
