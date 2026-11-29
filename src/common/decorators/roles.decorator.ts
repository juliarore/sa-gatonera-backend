import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AUTH_COOKIE_NAME } from '../constants/auth.constants';
import { UserRole } from '../../modules/users/enums/user-role.enum';

export const ROLES_KEY = 'roles';

export function Roles(...roles: UserRole[]) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiCookieAuth(AUTH_COOKIE_NAME),
    ApiUnauthorizedResponse({ description: 'Missing or invalid session' }),
    ApiForbiddenResponse({ description: 'Role not allowed' }),
  );
}
