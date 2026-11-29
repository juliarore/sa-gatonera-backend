import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AUTH_COOKIE_NAME } from '../../../common/constants/auth.constants';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { coded } from '../../../common/errors/coded-exception';
import type { AuthenticatedRequest } from '../../../common/types/authenticated-request.type';
import { AuthService } from '../auth.service';
import { AuthErrorCode } from '../enums/auth-error-code.enum';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[AUTH_COOKIE_NAME];
    if (typeof token !== 'string' || !token) {
      throw coded(
        UnauthorizedException,
        'Authentication required',
        AuthErrorCode.Unauthenticated,
      );
    }
    request.user = await this.authService.authenticate(token);
    return true;
  }
}
