import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { FindOperator, QueryFailedError } from 'typeorm';
import { verifyPassword } from '../auth/utils/password-hash';
import { User } from './entities/user.entity';
import { UserErrorCode } from './enums/user-error-code.enum';
import { UserRole } from './enums/user-role.enum';
import { UsersService } from './users.service';

type Where = Partial<Record<keyof User, unknown>>;

class FakeUserRepository {
  readonly findCalls: unknown[] = [];
  failNextWith?: Error;

  constructor(readonly rows: Map<string, User>) {}

  private matches(user: User, where: Where): boolean {
    return Object.entries(where).every(([key, expected]) => {
      const actual = user[key as keyof User];
      if (key === 'id' && typeof expected === 'string') {
        return actual === expected.toLowerCase();
      }
      return expected instanceof FindOperator
        ? actual !== (expected.value as unknown)
        : actual === expected;
    });
  }

  find(options: { where: Where }): Promise<User[]> {
    this.findCalls.push(options);
    return Promise.resolve(
      [...this.rows.values()].filter((user) =>
        this.matches(user, options.where),
      ),
    );
  }

  findOne(options: { where: Where }): Promise<User | null> {
    return this.find(options).then(([user]) => user ?? null);
  }

  existsBy(where: Where): Promise<boolean> {
    return this.find({ where }).then((users) => users.length > 0);
  }

  create(data: Partial<User>): User {
    return Object.assign(new User(), data);
  }

  save(user: User): Promise<User> {
    if (this.failNextWith) {
      const error = this.failNextWith;
      this.failNextWith = undefined;
      return Promise.reject(error);
    }
    user.id ??= `generated-${this.rows.size + 1}`;
    this.rows.set(user.id, user);
    return Promise.resolve(user);
  }

  delete(id: string): Promise<void> {
    if (this.failNextWith) {
      const error = this.failNextWith;
      this.failNextWith = undefined;
      return Promise.reject(error);
    }
    this.rows.delete(id);
    return Promise.resolve();
  }

  update(id: string, data: Partial<User>): Promise<{ affected: number }> {
    const user = this.rows.get(id);
    if (user) Object.assign(user, data);
    return Promise.resolve({ affected: user ? 1 : 0 });
  }
}

const databaseError = (code: string) =>
  new QueryFailedError('query', [], Object.assign(new Error('db'), { code }));

const ADMIN_ID = 'admin-1';
const OTHER_ADMIN_ID = 'admin-2';
const CAT_ID = 'cat-1';

function makeUser(id: string, role: UserRole, isActive = true): User {
  return Object.assign(new User(), {
    id,
    email: `${id}@example.com`,
    name: id,
    role,
    isActive,
  });
}

describe('UsersService admin management', () => {
  let repository: FakeUserRepository;
  let service: UsersService;
  let actor: User;

  function setup(users: User[]) {
    repository = new FakeUserRepository(new Map(users.map((u) => [u.id, u])));
    const transaction = <T>(work: (manager: unknown) => Promise<T>) =>
      work({ getRepository: () => repository });
    service = new UsersService({
      manager: { transaction },
      existsBy: (where: Where) => repository.existsBy(where),
      create: (data: Partial<User>) => repository.create(data),
      save: (user: User) => repository.save(user),
      update: (id: string, data: Partial<User>) => repository.update(id, data),
    } as never);
    actor = users[0];
  }

  const expectError = async (
    promise: Promise<unknown>,
    type: typeof BadRequestException | typeof ConflictException,
    code: UserErrorCode,
  ) => {
    await expect(promise).rejects.toBeInstanceOf(type);
    await expect(promise).rejects.toMatchObject({ response: { code } });
  };

  beforeEach(() => {
    setup([
      makeUser(ADMIN_ID, UserRole.Admin),
      makeUser(OTHER_ADMIN_ID, UserRole.Admin),
      makeUser(CAT_ID, UserRole.CatManager),
      makeUser('off-1', UserRole.RequestManager, false),
    ]);
  });

  describe('create', () => {
    const dto = {
      email: 'new@example.com',
      name: 'New',
      role: UserRole.ContentManager,
      password: 'a-long-password',
    };

    it('stores a hashed password and returns the created user', async () => {
      const user = await service.createForAdmin(dto);
      expect(user).toMatchObject({ email: dto.email, role: dto.role });
      expect(user.passwordHash).not.toBe(dto.password);
      expect(await verifyPassword(dto.password, user.passwordHash)).toBe(true);
    });

    it('rejects a duplicated email with EMAIL_TAKEN', async () => {
      const promise = service.createForAdmin({
        ...dto,
        email: `${CAT_ID}@example.com`,
      });
      await expectError(promise, ConflictException, UserErrorCode.EMAIL_TAKEN);
    });

    it('maps a concurrent unique violation to EMAIL_TAKEN', async () => {
      repository.failNextWith = databaseError('23505');
      await expectError(
        service.createForAdmin(dto),
        ConflictException,
        UserErrorCode.EMAIL_TAKEN,
      );
    });
  });

  describe('update', () => {
    it('lets an admin edit their own name and email', async () => {
      const user = await service.updateForAdmin(actor, ADMIN_ID, {
        name: 'Renamed',
        email: 'renamed@example.com',
      });
      expect(user).toMatchObject({
        name: 'Renamed',
        email: 'renamed@example.com',
      });
    });

    it('accepts an unchanged role for oneself', async () => {
      await expect(
        service.updateForAdmin(actor, ADMIN_ID, { role: UserRole.Admin }),
      ).resolves.toMatchObject({ role: UserRole.Admin });
    });

    it('changes the role of another user', async () => {
      await expect(
        service.updateForAdmin(actor, CAT_ID, { role: UserRole.Admin }),
      ).resolves.toMatchObject({ role: UserRole.Admin });
    });

    it('rejects changing the own role', async () => {
      const promise = service.updateForAdmin(actor, ADMIN_ID, {
        role: UserRole.CatManager,
      });
      await expectError(
        promise,
        BadRequestException,
        UserErrorCode.CANNOT_CHANGE_OWN_ROLE,
      );
      expect(repository.rows.get(ADMIN_ID)!.role).toBe(UserRole.Admin);
    });

    it('rejects an email used by another user', async () => {
      const promise = service.updateForAdmin(actor, CAT_ID, {
        email: `${OTHER_ADMIN_ID}@example.com`,
      });
      await expectError(promise, ConflictException, UserErrorCode.EMAIL_TAKEN);
    });

    it('maps a concurrent unique violation to EMAIL_TAKEN', async () => {
      repository.failNextWith = databaseError('23505');
      await expectError(
        service.updateForAdmin(actor, CAT_ID, { email: 'free@example.com' }),
        ConflictException,
        UserErrorCode.EMAIL_TAKEN,
      );
    });

    it('rejects demoting the last active admin', async () => {
      setup([
        makeUser(CAT_ID, UserRole.CatManager),
        makeUser(ADMIN_ID, UserRole.Admin),
      ]);
      const promise = service.updateForAdmin(actor, ADMIN_ID, {
        role: UserRole.ContentManager,
      });
      await expectError(
        promise,
        ConflictException,
        UserErrorCode.LAST_ACTIVE_ADMIN,
      );
      expect(repository.rows.get(ADMIN_ID)!.role).toBe(UserRole.Admin);
    });

    it('allows demoting an admin when another one is active', async () => {
      await expect(
        service.updateForAdmin(actor, OTHER_ADMIN_ID, {
          role: UserRole.CatManager,
        }),
      ).resolves.toMatchObject({ role: UserRole.CatManager });
    });

    it('returns 404 for an unknown user', async () => {
      await expect(
        service.updateForAdmin(actor, 'missing', { name: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('status', () => {
    it('deactivates and reactivates another user', async () => {
      await expect(
        service.setStatusForAdmin(actor, CAT_ID, false),
      ).resolves.toMatchObject({ isActive: false });
      await expect(
        service.setStatusForAdmin(actor, CAT_ID, true),
      ).resolves.toMatchObject({ isActive: true });
    });

    it('rejects deactivating oneself', async () => {
      const promise = service.setStatusForAdmin(actor, ADMIN_ID, false);
      await expectError(
        promise,
        BadRequestException,
        UserErrorCode.CANNOT_DEACTIVATE_SELF,
      );
      expect(repository.rows.get(ADMIN_ID)!.isActive).toBe(true);
    });

    it('rejects deactivating the last active admin', async () => {
      setup([
        makeUser(CAT_ID, UserRole.CatManager),
        makeUser(ADMIN_ID, UserRole.Admin),
        makeUser(OTHER_ADMIN_ID, UserRole.Admin, false),
      ]);
      const promise = service.setStatusForAdmin(actor, ADMIN_ID, false);
      await expectError(
        promise,
        ConflictException,
        UserErrorCode.LAST_ACTIVE_ADMIN,
      );
      expect(repository.rows.get(ADMIN_ID)!.isActive).toBe(true);
    });

    it('returns 404 for an unknown user', async () => {
      await expect(
        service.setStatusForAdmin(actor, 'missing', false),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('password reset', () => {
    it('sets a hashed password for another user', async () => {
      await service.resetPasswordForAdmin(actor, CAT_ID, 'brand-new-password');
      const stored = repository.rows.get(CAT_ID)!.passwordHash;
      expect(await verifyPassword('brand-new-password', stored)).toBe(true);
    });

    it('rejects resetting the own password', async () => {
      const promise = service.resetPasswordForAdmin(
        actor,
        ADMIN_ID,
        'brand-new-password',
      );
      await expectError(
        promise,
        BadRequestException,
        UserErrorCode.CANNOT_RESET_OWN_PASSWORD,
      );
      expect(repository.rows.get(ADMIN_ID)!.passwordHash).toBeUndefined();
    });

    it('returns 404 for an unknown user', async () => {
      await expect(
        service.resetPasswordForAdmin(actor, 'missing', 'brand-new-password'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('delete', () => {
    it('deletes a deactivated user', async () => {
      await service.deleteForAdmin(actor, 'off-1');
      expect(repository.rows.has('off-1')).toBe(false);
    });

    it('rejects deleting an active user with USER_STILL_ACTIVE', async () => {
      const promise = service.deleteForAdmin(actor, CAT_ID);
      await expectError(
        promise,
        ConflictException,
        UserErrorCode.USER_STILL_ACTIVE,
      );
      expect(repository.rows.has(CAT_ID)).toBe(true);
    });

    it('rejects deleting oneself', async () => {
      const promise = service.deleteForAdmin(actor, ADMIN_ID);
      await expectError(
        promise,
        BadRequestException,
        UserErrorCode.CANNOT_DELETE_SELF,
      );
      expect(repository.rows.has(ADMIN_ID)).toBe(true);
    });

    it('rejects deleting the last active admin', async () => {
      setup([
        makeUser(CAT_ID, UserRole.CatManager),
        makeUser(ADMIN_ID, UserRole.Admin),
      ]);
      const promise = service.deleteForAdmin(actor, ADMIN_ID);
      await expectError(
        promise,
        ConflictException,
        UserErrorCode.LAST_ACTIVE_ADMIN,
      );
      expect(repository.rows.has(ADMIN_ID)).toBe(true);
    });

    it('reports referenced users with USER_IN_USE instead of failing', async () => {
      repository.failNextWith = databaseError('23503');
      const promise = service.deleteForAdmin(actor, 'off-1');
      await expectError(promise, ConflictException, UserErrorCode.USER_IN_USE);
    });

    it('lets unexpected database errors through', async () => {
      repository.failNextWith = databaseError('XX000');
      await expect(
        service.deleteForAdmin(actor, 'off-1'),
      ).rejects.toBeInstanceOf(QueryFailedError);
    });

    it('returns 404 for an unknown user', async () => {
      await expect(
        service.deleteForAdmin(actor, 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  it.each([
    [
      'changing the own role',
      (id: string) =>
        service.updateForAdmin(actor, id, { role: UserRole.CatManager }),
      UserErrorCode.CANNOT_CHANGE_OWN_ROLE,
    ],
    [
      'deactivating oneself',
      (id: string) => service.setStatusForAdmin(actor, id, false),
      UserErrorCode.CANNOT_DEACTIVATE_SELF,
    ],
    [
      'resetting the own password',
      (id: string) =>
        service.resetPasswordForAdmin(actor, id, 'brand-new-password'),
      UserErrorCode.CANNOT_RESET_OWN_PASSWORD,
    ],
    [
      'deleting oneself',
      (id: string) => service.deleteForAdmin(actor, id),
      UserErrorCode.CANNOT_DELETE_SELF,
    ],
  ])('rejects %s with an uppercase id', async (_n, run, code) => {
    await expectError(run(ADMIN_ID.toUpperCase()), BadRequestException, code);
  });

  it.each([
    ['update', () => service.updateForAdmin(actor, CAT_ID, { name: 'x' })],
    ['status', () => service.setStatusForAdmin(actor, CAT_ID, false)],
    ['delete', () => service.deleteForAdmin(actor, 'off-1')],
  ])(
    '%s locks the active admins in id order before the target',
    async (_n, run) => {
      await run();
      expect(repository.findCalls[0]).toMatchObject({
        where: { role: UserRole.Admin, isActive: true },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(repository.findCalls[1]).toMatchObject({
        lock: { mode: 'pessimistic_write' },
      });
    },
  );
});
