import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { ROLES_KEY } from '../../../common/decorators/roles.decorator';
import { coded } from '../../../common/errors/coded-exception';
import type { AuthenticatedRequest } from '../../../common/types/authenticated-request.type';
import { UserRole } from '../../users/enums/user-role.enum';
import { AuthErrorCode } from '../enums/auth-error-code.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    const roles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      targets,
    );
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!roles?.length || !user || !roles.includes(user.role)) {
      throw coded(
        ForbiddenException,
        'You do not have permission to access this resource',
        AuthErrorCode.Forbidden,
      );
    }
    return true;
  }
}
