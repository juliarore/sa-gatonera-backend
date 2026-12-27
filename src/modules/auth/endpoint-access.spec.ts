import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AUTH_COOKIE_NAME } from '../../common/constants/auth.constants';
import { AdoptionRequestsService } from '../adoption-requests/adoption-requests.service';
import { PublicAdoptionRequestsController } from '../adoption-requests/controllers/public-adoption-requests.controller';
import { CatImagesService } from '../cat-images/cat-images.service';
import { CatImagesController } from '../cat-images/controllers/admin-cat-images.controller';
import { CatsService } from '../cats/cats.service';
import { AdminCatsController } from '../cats/controllers/admin-cats.controller';
import { PublicCatsController } from '../cats/controllers/public-cats.controller';
import { CharacteristicsService } from '../characteristics/characteristics.service';
import { AdminCharacteristicsController } from '../characteristics/controllers/admin-characteristics.controller';
import { ContactRequestsService } from '../contact-requests/contact-requests.service';
import { AdminContactRequestsController } from '../contact-requests/controllers/admin-contact-requests.controller';
import { PublicContactRequestsController } from '../contact-requests/controllers/public-contact-requests.controller';
import { AdminDashboardController } from '../dashboard/controllers/admin-dashboard.controller';
import { DashboardService } from '../dashboard/dashboard.service';
import { User } from '../users/entities/user.entity';
import { ALL_USER_ROLES, UserRole } from '../users/enums/user-role.enum';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

type Method = 'get' | 'post' | 'patch' | 'delete';
type Endpoint = [Method, string];

const ID = '00000000-0000-4000-8000-000000000001';
const IMAGE_ID = '00000000-0000-4000-8000-000000000002';

const CAT_STAFF = [UserRole.Admin, UserRole.CatManager];
const REQUEST_STAFF = [UserRole.Admin, UserRole.RequestManager];

const RESTRICTED: [Method, string, UserRole[]][] = [
  ['get', '/admin/cats', CAT_STAFF],
  ['get', '/admin/cats/paired-cat-options', CAT_STAFF],
  ['get', '/admin/cats/featured-summary', CAT_STAFF],
  ['get', `/admin/cats/${ID}`, CAT_STAFF],
  ['post', '/admin/cats', CAT_STAFF],
  ['patch', `/admin/cats/${ID}`, CAT_STAFF],
  ['delete', `/admin/cats/${ID}`, CAT_STAFF],
  ['post', `/admin/cats/${ID}/images`, CAT_STAFF],
  ['patch', `/admin/cats/${ID}/images/${IMAGE_ID}`, CAT_STAFF],
  ['patch', `/admin/cats/${ID}/images/${IMAGE_ID}/position`, CAT_STAFF],
  ['delete', `/admin/cats/${ID}/images/${IMAGE_ID}`, CAT_STAFF],
  ['get', '/admin/characteristics', CAT_STAFF],
  ['get', '/admin/contact-requests', REQUEST_STAFF],
  ['get', `/admin/contact-requests/${ID}`, REQUEST_STAFF],
  ['patch', `/admin/contact-requests/${ID}`, REQUEST_STAFF],
  ['delete', `/admin/contact-requests/${ID}`, REQUEST_STAFF],
  ['get', '/admin/dashboard', ALL_USER_ROLES],
];

const PUBLIC: Endpoint[] = [
  ['get', '/cats'],
  ['get', '/cats/characteristics'],
  ['get', '/cats/featured'],
  ['get', '/cats/nala'],
  ['post', '/cats/recommendations'],
  ['post', '/adoption-requests'],
  ['post', '/contact-requests'],
];

describe('Endpoint access', () => {
  let app: NestExpressApplication;
  let jwt: JwtService;

  const handler = jest.fn().mockResolvedValue({});
  const serviceMock = (...methods: string[]) =>
    Object.fromEntries(methods.map((method) => [method, handler]));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({ secret: 'x'.repeat(32) }),
        ThrottlerModule.forRoot({ throttlers: [{ limit: 100, ttl: 60_000 }] }),
      ],
      controllers: [
        AdminCatsController,
        PublicCatsController,
        CatImagesController,
        AdminCharacteristicsController,
        AdminContactRequestsController,
        PublicContactRequestsController,
        PublicAdoptionRequestsController,
        AdminDashboardController,
      ],
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findById: (role: UserRole) =>
              Promise.resolve(
                Object.assign(new User(), { id: role, role, isActive: true }),
              ),
          },
        },
        {
          provide: CatsService,
          useValue: serviceMock(
            'findForAdmin',
            'findPairedCatOptions',
            'getFeaturedSummary',
            'findOneForAdmin',
            'createForAdmin',
            'updateForAdmin',
            'deleteForAdmin',
            'findPublicPage',
            'findPublicFeatured',
            'findPublicBySlug',
            'findRecommendations',
          ),
        },
        {
          provide: CatImagesService,
          useValue: serviceMock('add', 'updateAltText', 'move', 'remove'),
        },
        {
          provide: CharacteristicsService,
          useValue: serviceMock('findAll', 'findPublic'),
        },
        {
          provide: ContactRequestsService,
          useValue: serviceMock(
            'create',
            'findForAdmin',
            'findOneForAdmin',
            'updateForAdmin',
            'deleteForAdmin',
          ),
        },
        { provide: AdoptionRequestsService, useValue: serviceMock('create') },
        { provide: DashboardService, useValue: serviceMock('getDashboard') },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.use(cookieParser());
    await app.init();
    jwt = moduleRef.get(JwtService);
  });

  afterAll(() => app.close());

  beforeEach(() => handler.mockClear());

  const call = (method: Method, path: string, role?: UserRole) => {
    const req = request(app.getHttpServer())[method](path).send({});
    return role
      ? req.set('Cookie', `${AUTH_COOKIE_NAME}=${jwt.sign({ sub: role })}`)
      : req;
  };

  it.each(RESTRICTED)(
    '%s %s is only open to its roles',
    async (method, path, allowed) => {
      await call(method, path).expect(401);
      for (const role of ALL_USER_ROLES.filter((r) => !allowed.includes(r))) {
        const res = await call(method, path, role).expect(403);
        expect(res.body.code).toBe('FORBIDDEN');
      }
      expect(handler).not.toHaveBeenCalled();

      for (const role of allowed) {
        const res = await call(method, path, role);
        expect(res.status).toBeLessThan(300);
      }
      expect(handler).toHaveBeenCalledTimes(allowed.length);
    },
  );

  it.each(PUBLIC)('%s %s is open without a session', async (method, path) => {
    const res = await call(method, path);

    expect(res.status).toBeLessThan(300);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
