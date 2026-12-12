import { ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AUTH_COOKIE_NAME } from '../../../common/constants/auth.constants';
import { AuthService } from '../../auth/auth.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { User } from '../entities/user.entity';
import { UserRole } from '../enums/user-role.enum';
import { UsersService } from '../users.service';
import { AdminUsersController } from './admin-users.controller';

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

function makeUser(id: string, role: UserRole, isActive = true): User {
  return Object.assign(new User(), {
    id,
    email: `${role}@example.com`,
    name: role,
    role,
    isActive,
    passwordHash: 'secret-hash',
    lastLoginAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  });
}

const CREATE_BODY = {
  email: 'new@example.com',
  name: 'New',
  role: 'cat_manager',
  password: 'a-long-password',
};

const ENDPOINTS: [string, string, string, object?][] = [
  ['list', 'get', '/admin/users'],
  ['detail', 'get', `/admin/users/${ID(9)}`],
  ['create', 'post', '/admin/users', CREATE_BODY],
  ['update', 'patch', `/admin/users/${ID(9)}`, { name: 'Renamed' }],
  ['status', 'patch', `/admin/users/${ID(9)}/status`, { isActive: false }],
  [
    'password',
    'put',
    `/admin/users/${ID(9)}/password`,
    { password: 'a-long-password' },
  ],
  ['delete', 'delete', `/admin/users/${ID(9)}`],
];

describe('AdminUsersController', () => {
  let app: NestExpressApplication;
  let jwt: JwtService;
  let accounts: Map<string, User>;
  const service = {
    findById: jest.fn(),
    findAllForAdmin: jest.fn(),
    findOneForAdmin: jest.fn(),
    createForAdmin: jest.fn(),
    updateForAdmin: jest.fn(),
    setStatusForAdmin: jest.fn(),
    resetPasswordForAdmin: jest.fn(),
    deleteForAdmin: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'x'.repeat(32) })],
      controllers: [AdminUsersController],
      providers: [
        AuthService,
        { provide: UsersService, useValue: service },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    jwt = moduleRef.get(JwtService);
  });

  afterAll(() => app.close());

  beforeEach(() => {
    jest.resetAllMocks();
    accounts = new Map(
      [
        makeUser(ID(1), UserRole.Admin),
        makeUser(ID(2), UserRole.CatManager),
        makeUser(ID(3), UserRole.RequestManager),
        makeUser(ID(4), UserRole.ContentManager),
      ].map((user) => [user.id, user]),
    );
    service.findById.mockImplementation((id: string) =>
      Promise.resolve(accounts.get(id) ?? null),
    );
    const target = makeUser(ID(9), UserRole.CatManager, false);
    service.findAllForAdmin.mockResolvedValue([target]);
    service.findOneForAdmin.mockResolvedValue(target);
    service.createForAdmin.mockResolvedValue(target);
    service.updateForAdmin.mockResolvedValue(target);
    service.setStatusForAdmin.mockResolvedValue(target);
    service.resetPasswordForAdmin.mockResolvedValue(undefined);
    service.deleteForAdmin.mockResolvedValue(undefined);
  });

  const as = (userId: string, role: UserRole) =>
    `${AUTH_COOKIE_NAME}=${jwt.sign({ sub: userId, role })}`;
  const call = (
    method: string,
    path: string,
    cookie?: string,
    body?: object,
  ) => {
    const req = (
      request(app.getHttpServer()) as never as Record<
        string,
        (p: string) => request.Test
      >
    )[method](path);
    if (cookie) void req.set('Cookie', cookie);
    return body ? req.send(body) : req;
  };

  describe.each(ENDPOINTS)('%s', (_name, method, path, body) => {
    it('answers 401 without a session', async () => {
      await call(method, path, undefined, body).expect(401);
    });

    it.each([
      [ID(2), UserRole.CatManager],
      [ID(3), UserRole.RequestManager],
      [ID(4), UserRole.ContentManager],
    ])('answers 403 for %s (%s)', async (id, role) => {
      await call(method, path, as(id, role), body).expect(403);
    });

    it('is allowed for an admin', async () => {
      const res = await call(method, path, as(ID(1), UserRole.Admin), body);
      expect(res.status).toBeLessThan(300);
    });
  });

  it('reads role and status from the database on every request', async () => {
    await call('get', '/admin/users', as(ID(2), UserRole.Admin)).expect(403);
    accounts.get(ID(1))!.isActive = false;
    await call('get', '/admin/users', as(ID(1), UserRole.Admin)).expect(401);
    accounts.get(ID(1))!.isActive = true;
    accounts.get(ID(1))!.role = UserRole.ContentManager;
    await call('get', '/admin/users', as(ID(1), UserRole.Admin)).expect(403);
  });

  it('never exposes passwordHash', async () => {
    const admin = as(ID(1), UserRole.Admin);
    const responses = await Promise.all([
      call('get', '/admin/users', admin),
      call('get', `/admin/users/${ID(9)}`, admin),
      call('post', '/admin/users', admin, CREATE_BODY),
      call('patch', `/admin/users/${ID(9)}`, admin, { name: 'x' }),
      call('patch', `/admin/users/${ID(9)}/status`, admin, { isActive: true }),
    ]);
    for (const res of responses) {
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|secret-hash/);
    }
    expect(Object.keys(responses[1].body as object)).toEqual([
      'id',
      'name',
      'email',
      'role',
      'isActive',
      'lastLoginAt',
      'createdAt',
    ]);
  });

  it('passes the authenticated user as actor', async () => {
    await call('delete', `/admin/users/${ID(9)}`, as(ID(1), UserRole.Admin));
    expect(service.deleteForAdmin).toHaveBeenCalledWith(
      accounts.get(ID(1)),
      ID(9),
    );
  });

  describe('validation', () => {
    const admin = () => as(ID(1), UserRole.Admin);

    it.each([
      [
        'passwordHash on create',
        'post',
        '/admin/users',
        { ...CREATE_BODY, passwordHash: 'x' },
      ],
      [
        'passwordHash on update',
        'patch',
        `/admin/users/${ID(9)}`,
        { passwordHash: 'x' },
      ],
      [
        'isActive on update',
        'patch',
        `/admin/users/${ID(9)}`,
        { isActive: false },
      ],
      [
        'unknown field on status',
        'patch',
        `/admin/users/${ID(9)}/status`,
        { isActive: true, role: 'admin' },
      ],
      [
        'unknown field on password',
        'put',
        `/admin/users/${ID(9)}/password`,
        { password: 'a-long-password', currentPassword: 'x' },
      ],
      [
        'short password on create',
        'post',
        '/admin/users',
        { ...CREATE_BODY, password: 'short' },
      ],
      [
        'long password on reset',
        'put',
        `/admin/users/${ID(9)}/password`,
        { password: 'x'.repeat(129) },
      ],
      [
        'invalid role',
        'post',
        '/admin/users',
        { ...CREATE_BODY, role: 'owner' },
      ],
      [
        'non-boolean status',
        'patch',
        `/admin/users/${ID(9)}/status`,
        { isActive: 'no' },
      ],
    ])('rejects %s with 400', async (_name, method, path, body) => {
      await call(method, path, admin(), body).expect(400);
    });

    it('rejects a malformed id with 400', async () => {
      await call('get', '/admin/users/not-a-uuid', admin()).expect(400);
    });

    it('lowercases the email on create and update', async () => {
      await call('post', '/admin/users', admin(), {
        ...CREATE_BODY,
        email: '  New@Example.COM ',
      }).expect(201);
      expect(service.createForAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'new@example.com' }),
      );
      await call('patch', `/admin/users/${ID(9)}`, admin(), {
        email: 'Other@Example.com',
      }).expect(200);
      expect(service.updateForAdmin).toHaveBeenCalledWith(
        expect.anything(),
        ID(9),
        { email: 'other@example.com' },
      );
    });

    it('answers 204 on password reset and delete', async () => {
      await call('put', `/admin/users/${ID(9)}/password`, admin(), {
        password: 'a-long-password',
      }).expect(204);
      await call('delete', `/admin/users/${ID(9)}`, admin()).expect(204);
    });
  });
});
