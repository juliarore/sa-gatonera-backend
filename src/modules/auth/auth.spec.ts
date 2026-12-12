import { Controller, Get, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { RATE_LIMIT_ERROR_MESSAGE } from '../../common/constants/rate-limit.constants';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { hashPassword, verifyPassword } from './utils/password-hash';

@Controller('test')
class TestController {
  @Public()
  @Get('public')
  publicRoute() {
    return { ok: true };
  }

  @Roles(UserRole.Admin, UserRole.CatManager)
  @Get('cats')
  catsRoute() {
    return { ok: true };
  }

  @Get('no-roles')
  noRolesRoute() {
    return { ok: true };
  }
}

const PASSWORD = 'correct-password';

describe('Auth', () => {
  let app: NestExpressApplication;
  let ipCounter = 0;
  let users: Map<string, User>;
  let recordLogin: jest.Mock;
  let findByIdWithPassword: jest.Mock;

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const make = (id: string, email: string, role: UserRole, isActive = true) =>
      Object.assign(new User(), {
        id,
        email,
        name: id,
        role,
        isActive,
        passwordHash,
      });
    users = new Map(
      [
        make('u-cat', 'cat@example.com', UserRole.CatManager),
        make('u-req', 'req@example.com', UserRole.RequestManager),
        make('u-off', 'off@example.com', UserRole.Admin, false),
      ].map((user) => [user.id, user]),
    );
    recordLogin = jest.fn();
    findByIdWithPassword = jest.fn((id: string) =>
      Promise.resolve(users.get(id) ?? null),
    );
    const usersService = {
      findById: (id: string) => Promise.resolve(users.get(id) ?? null),
      findByEmailWithPassword: (email: string) =>
        Promise.resolve(
          [...users.values()].find((u) => u.email === email) ?? null,
        ),
      recordLogin,
      findByIdWithPassword,
      updateName: (id: string, name: string) => {
        users.get(id)!.name = name;
        return Promise.resolve();
      },
      updatePasswordHash: (id: string, hash: string) => {
        users.get(id)!.passwordHash = hash;
        return Promise.resolve();
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'x'.repeat(32), JWT_EXPIRES_IN: '8h' })],
        }),
        ThrottlerModule.forRoot({
          throttlers: [{ limit: 100, ttl: 60_000 }],
          errorMessage: RATE_LIMIT_ERROR_MESSAGE,
        }),
        JwtModule.register({
          secret: 'x'.repeat(32),
          signOptions: { expiresIn: 28800 },
        }),
      ],
      controllers: [AuthController, TestController],
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', true);
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  const login = (
    email: string,
    password: string,
    ip = `10.0.0.${++ipCounter}`,
  ) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password });

  it('hashes with random salt and verifies', async () => {
    const [a, b] = await Promise.all([
      hashPassword(PASSWORD),
      hashPassword(PASSWORD),
    ]);
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(await verifyPassword(PASSWORD, a)).toBe(true);
    expect(await verifyPassword('wrong-password', a)).toBe(false);
    expect(await verifyPassword(PASSWORD, 'garbage')).toBe(false);
  });

  it('logs in, sets the cookie and normalizes email', async () => {
    const res = await login('  CAT@Example.com ', PASSWORD).expect(200);
    expect(res.body).toEqual({
      id: 'u-cat',
      name: 'u-cat',
      email: 'cat@example.com',
      role: 'cat_manager',
    });
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/access_token=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api/);
    expect(cookie).toMatch(/Max-Age=28800/);
    expect(cookie).not.toMatch(/Secure/);
    expect(recordLogin).toHaveBeenCalledWith('u-cat');
  });

  it.each([
    ['wrong password', 'cat@example.com', 'wrong-password'],
    ['unknown user', 'nobody@example.com', PASSWORD],
    ['inactive user', 'off@example.com', PASSWORD],
  ])('returns generic 401 for %s', async (_label, email, password) => {
    const res = await login(email, password).expect(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('rejects short passwords with 400', () =>
    login('cat@example.com', 'short').expect(400));

  it('applies @Public, auth and roles', async () => {
    const server = app.getHttpServer();
    await request(server).get('/test/public').expect(200);
    await request(server).get('/test/cats').expect(401);
    await request(server).get('/auth/me').expect(401);
    await request(server)
      .get('/test/cats')
      .set('Cookie', 'access_token=bad')
      .expect(401);

    const catCookie = (await login('cat@example.com', PASSWORD)).headers[
      'set-cookie'
    ];
    const reqCookie = (await login('req@example.com', PASSWORD)).headers[
      'set-cookie'
    ];
    await request(server)
      .get('/test/cats')
      .set('Cookie', catCookie)
      .expect(200);
    const forbidden = await request(server)
      .get('/test/cats')
      .set('Cookie', reqCookie)
      .expect(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');
    await request(server)
      .get('/test/no-roles')
      .set('Cookie', catCookie)
      .expect(403);
    const me = await request(server)
      .get('/auth/me')
      .set('Cookie', reqCookie)
      .expect(200);
    expect(me.body.role).toBe('request_manager');
  });

  it('uses current DB state on each request', async () => {
    const server = app.getHttpServer();
    const cookie = (await login('cat@example.com', PASSWORD)).headers[
      'set-cookie'
    ];
    const user = users.get('u-cat')!;
    user.role = UserRole.RequestManager;
    await request(server).get('/test/cats').set('Cookie', cookie).expect(403);
    user.role = UserRole.CatManager;
    user.isActive = false;
    await request(server).get('/auth/me').set('Cookie', cookie).expect(401);
    user.isActive = true;
    users.delete('u-cat');
    await request(server).get('/auth/me').set('Cookie', cookie).expect(401);
    users.set('u-cat', user);
  });

  it('signs only the subject and still accepts tokens that carry a role', async () => {
    const jwt = app.get(JwtService);
    const res = await login('cat@example.com', PASSWORD).expect(200);
    const token = /access_token=([^;]+)/.exec(
      String(res.headers['set-cookie']),
    )![1];
    expect(Object.keys(jwt.decode<object>(token)).sort()).toEqual([
      'exp',
      'iat',
      'sub',
    ]);

    const oldToken = jwt.sign({ sub: 'u-cat', role: UserRole.Admin });
    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', `access_token=${oldToken}`)
      .expect(200);
    expect(me.body.role).toBe('cat_manager');
  });

  it('logout clears the cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .expect(204);
    expect(String(res.headers['set-cookie'])).toMatch(
      /access_token=;.*Path=\/api/,
    );
  });

  it('limits login to 5 attempts per minute', async () => {
    for (let i = 0; i < 5; i++) {
      await login('cat@example.com', 'wrong-password', '10.9.9.9').expect(401);
    }
    const res = await login('cat@example.com', PASSWORD, '10.9.9.9').expect(
      429,
    );
    await login('cat@example.com', PASSWORD, '10.9.9.10').expect(200);
    expect(res.body.message).toBe('Too many requests, please try again later');
  });

  describe('profile', () => {
    const NEW_PASSWORD = 'brand-new-password';
    let ip: string;
    let cookie: string;
    let server: ReturnType<NestExpressApplication['getHttpServer']>;

    beforeEach(async () => {
      server = app.getHttpServer();
      ip = `10.1.${++ipCounter}.1`;
      const user = users.get('u-req')!;
      user.name = 'u-req';
      user.passwordHash = await hashPassword(PASSWORD);
      user.lastLoginAt = new Date('2026-01-02T03:04:05.000Z');
      cookie = (await login('req@example.com', PASSWORD)).headers['set-cookie'];
    });

    const send = (
      method: 'get' | 'patch' | 'put',
      path: string,
      body?: object,
      session: string | null = cookie,
    ) => {
      const req = request(server)[method](path).set('X-Forwarded-For', ip);
      if (session) req.set('Cookie', session);
      return body ? req.send(body) : req;
    };
    const changePassword = (currentPassword: string, newPassword: string) =>
      send('put', '/auth/me/password', { currentPassword, newPassword });

    it('returns the own profile without secrets', async () => {
      const res = await send('get', '/auth/me').expect(200);
      expect(res.body).toEqual({
        id: 'u-req',
        name: 'u-req',
        email: 'req@example.com',
        role: 'request_manager',
        lastLoginAt: '2026-01-02T03:04:05.000Z',
      });
    });

    it('updates only the trimmed name', async () => {
      const res = await send('patch', '/auth/me/name', {
        name: '  Anna Puig ',
      }).expect(200);
      expect(res.body).toMatchObject({
        name: 'Anna Puig',
        email: 'req@example.com',
        role: 'request_manager',
      });
      expect(users.get('u-req')!.name).toBe('Anna Puig');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it.each([
      ['empty', { name: '' }],
      ['blank', { name: '   ' }],
      ['too long', { name: 'a'.repeat(101) }],
      ['not a string', { name: 5 }],
      ['missing', {}],
      ['with email', { name: 'Anna', email: 'other@example.com' }],
      ['with role', { name: 'Anna', role: 'admin' }],
    ])('rejects name update: %s', async (_label, body) => {
      await send('patch', '/auth/me/name', body).expect(400);
      expect(users.get('u-req')!.name).toBe('u-req');
      expect(users.get('u-req')!.role).toBe(UserRole.RequestManager);
    });

    it('changes the password and keeps the session', async () => {
      await changePassword(PASSWORD, NEW_PASSWORD).expect(204);
      await send('get', '/auth/me').expect(200);
      expect(
        await verifyPassword(NEW_PASSWORD, users.get('u-req')!.passwordHash),
      ).toBe(true);
      await login('req@example.com', PASSWORD).expect(401);
      await login('req@example.com', NEW_PASSWORD).expect(200);
    });

    it('rejects a wrong current password with 400, never 401', async () => {
      const res = await changePassword('wrong-password', NEW_PASSWORD).expect(
        400,
      );
      expect(res.body.code).toBe('INVALID_CURRENT_PASSWORD');
      expect(
        await verifyPassword(PASSWORD, users.get('u-req')!.passwordHash),
      ).toBe(true);
    });

    it('rejects a new password equal to the current one', async () => {
      const res = await changePassword(PASSWORD, PASSWORD).expect(400);
      expect(res.body.code).toBe('PASSWORD_UNCHANGED');
    });

    it.each([
      ['too short', 'short'],
      ['too long', 'a'.repeat(129)],
    ])('rejects a new password that is %s', async (_label, newPassword) => {
      await changePassword(PASSWORD, newPassword).expect(400);
    });

    it('limits password changes to 5 per minute', async () => {
      for (let i = 0; i < 5; i++) {
        await changePassword('wrong-password', NEW_PASSWORD).expect(400);
      }
      const res = await changePassword(PASSWORD, NEW_PASSWORD).expect(429);
      expect(res.body.message).toBe(RATE_LIMIT_ERROR_MESSAGE);
    });

    it('returns 401 when the user disappears before the password check', async () => {
      findByIdWithPassword.mockResolvedValueOnce(null);
      const res = await changePassword(PASSWORD, NEW_PASSWORD).expect(401);
      expect(res.body.code).toBe('UNAUTHENTICATED');
    });

    it('requires a session and an active user', async () => {
      await send('get', '/auth/me', undefined, null).expect(401);
      await send('patch', '/auth/me/name', { name: 'A' }, null).expect(401);
      await changePassword(PASSWORD, NEW_PASSWORD)
        .set('Cookie', 'access_token=bad')
        .expect(401);

      users.get('u-req')!.isActive = false;
      await send('patch', '/auth/me/name', { name: 'A' }).expect(401);
      await changePassword(PASSWORD, NEW_PASSWORD).expect(401);
      users.get('u-req')!.isActive = true;
    });
  });
});
