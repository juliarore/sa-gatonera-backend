import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { UserRole } from '../../users/enums/user-role.enum';
import { AdminAdoptionRequestsController } from './admin-adoption-requests.controller';

describe('AdminAdoptionRequestsController roles', () => {
  const guard = new RolesGuard(new Reflector());
  const contextFor = (role: UserRole) =>
    ({
      getHandler: () =>
        Object.getOwnPropertyDescriptor(
          AdminAdoptionRequestsController.prototype,
          'findCats',
        )?.value as () => unknown,
      getClass: () => AdminAdoptionRequestsController,
      switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
    }) as unknown as ExecutionContext;

  it.each([UserRole.Admin, UserRole.RequestManager])(
    'allows %s to list cats with requests',
    (role) => {
      expect(guard.canActivate(contextFor(role))).toBe(true);
    },
  );

  it.each([UserRole.CatManager, UserRole.ContentManager])(
    'forbids %s',
    (role) => {
      expect(() => guard.canActivate(contextFor(role))).toThrow(
        ForbiddenException,
      );
    },
  );

  it('declares the cats route before :id', () => {
    const methods = Object.getOwnPropertyNames(
      AdminAdoptionRequestsController.prototype,
    );
    expect(methods.indexOf('findCats')).toBeLessThan(
      methods.indexOf('findOne'),
    );
  });
});
