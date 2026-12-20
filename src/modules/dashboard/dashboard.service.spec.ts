import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AdoptionRequest } from '../adoption-requests/entities/adoption-request.entity';
import { AdoptionRequestStatus } from '../adoption-requests/enums';
import { CatsService } from '../cats/cats.service';
import { Cat } from '../cats/entities/cat.entity';
import { CatStatus } from '../cats/enums';
import { ContactRequest } from '../contact-requests/entities/contact-request.entity';
import { ContactRequestStatus } from '../contact-requests/enums';
import { UserRole } from '../users/enums/user-role.enum';
import { DASHBOARD_LIST_LIMIT } from './constants/dashboard.constants';
import { DashboardService } from './dashboard.service';

type Call = [string, unknown[]];

const TERMINAL_RESULTS: Record<string, unknown> = {
  getRawOne: {
    available: '4',
    fostered: '2',
    reserved: '1',
    adopted: '7',
    urgent: '3',
  },
  getMany: [
    Object.assign(new Cat(), {
      id: 'c1',
      name: 'Nala',
      status: CatStatus.IN_FOSTER,
      images: [
        {
          imageUrl: '/uploads/cats/nala.jpeg',
          imageBase: null,
          altText: 'Nala',
        },
      ],
    }),
  ],
};

function queryBuilderMock(calls: Call[]): unknown {
  const qb: unknown = new Proxy(
    {},
    {
      get:
        (_target, method: string) =>
        (...args: unknown[]) => {
          calls.push([method, args]);
          return method in TERMINAL_RESULTS
            ? Promise.resolve(TERMINAL_RESULTS[method])
            : qb;
        },
    },
  );
  return qb;
}

describe('DashboardService', () => {
  let service: DashboardService;
  let calls: Call[];
  let adoptionFind: jest.Mock;
  let contactFind: jest.Mock;
  let findHomeFeatured: jest.Mock;

  beforeEach(async () => {
    calls = [];
    findHomeFeatured = jest.fn().mockResolvedValue([
      Object.assign(new Cat(), {
        id: 'f1',
        name: 'Luna',
        slug: 'luna',
        status: CatStatus.AVAILABLE,
        isUrgent: true,
        images: [
          {
            imageUrl: '/uploads/cats/luna-ab12cd-1272.jpg',
            imageBase: '/uploads/cats/luna-ab12cd',
            altText: 'Luna',
          },
        ],
      }),
      Object.assign(new Cat(), {
        id: 'f2',
        name: 'Max',
        slug: 'max',
        status: CatStatus.AVAILABLE,
        isUrgent: false,
        images: [],
      }),
    ]);
    adoptionFind = jest.fn().mockResolvedValue([
      Object.assign(new AdoptionRequest(), {
        id: 'a1',
        referenceNumber: 'AD-0001',
        firstName: 'Maria',
        lastName: 'Puig',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        cat: { name: 'Nala' },
      }),
    ]);
    contactFind = jest.fn().mockResolvedValue([
      Object.assign(new ContactRequest(), {
        id: 'r1',
        referenceNumber: 'CT-0001',
        firstName: 'Joan',
        lastName: null,
        subject: 'adoption',
        createdAt: new Date('2026-01-02T00:00:00Z'),
      }),
    ]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: CatsService, useValue: { findHomeFeatured } },
        {
          provide: getRepositoryToken(Cat),
          useValue: { createQueryBuilder: () => queryBuilderMock(calls) },
        },
        {
          provide: getRepositoryToken(AdoptionRequest),
          useValue: { countBy: () => Promise.resolve(8), find: adoptionFind },
        },
        {
          provide: getRepositoryToken(ContactRequest),
          useValue: { countBy: () => Promise.resolve(1), find: contactFind },
        },
      ],
    }).compile();
    service = moduleRef.get(DashboardService);
  });

  it.each([
    [
      UserRole.Admin,
      ['catCounts', 'cats', 'adoptionRequests', 'contactRequests'],
    ],
    [UserRole.CatManager, ['catCounts', 'cats']],
    [
      UserRole.RequestManager,
      ['catCounts', 'adoptionRequests', 'contactRequests'],
    ],
    [UserRole.ContentManager, ['catCounts']],
  ])('returns only the sections allowed for %s', async (role, sections) => {
    const dashboard = await service.getDashboard(role);
    expect(Object.keys(dashboard).sort()).toEqual([...sections].sort());
    expect(dashboard.catCounts).toEqual({
      available: 4,
      fostered: 2,
      reserved: 1,
      adopted: 7,
      urgent: 3,
    });
    if (!sections.includes('cats')) {
      expect(findHomeFeatured).not.toHaveBeenCalled();
      expect(calls.filter(([name]) => name === 'getMany')).toHaveLength(0);
      expect(calls.filter(([name]) => name === 'getRawOne')).toHaveLength(1);
    }
    if (!sections.includes('adoptionRequests')) {
      expect(adoptionFind).not.toHaveBeenCalled();
      expect(contactFind).not.toHaveBeenCalled();
    }
  });

  it('maps the cats section', async () => {
    const { cats } = await service.getDashboard(UserRole.CatManager);
    expect(cats).toEqual({
      featuredCats: [
        {
          id: 'f1',
          name: 'Luna',
          slug: 'luna',
          status: 'available',
          isUrgent: true,
          coverImageUrl: '/uploads/cats/luna-ab12cd-1272.jpg',
          coverImageAlt: 'Luna',
          coverImageBase: '/uploads/cats/luna-ab12cd',
        },
        {
          id: 'f2',
          name: 'Max',
          slug: 'max',
          status: 'available',
          isUrgent: false,
          coverImageUrl: null,
          coverImageAlt: null,
          coverImageBase: null,
        },
      ],
      urgentCats: [
        {
          id: 'c1',
          name: 'Nala',
          status: 'in_foster',
          coverImageUrl: '/uploads/cats/nala.jpeg',
          coverImageAlt: 'Nala',
          coverImageBase: null,
        },
      ],
    });
  });

  it('selects the cover base of the urgent cats', async () => {
    await service.getDashboard(UserRole.CatManager);

    expect(
      calls
        .filter(([name]) => name === 'addSelect')
        .flatMap(([, args]) => args.flat()),
    ).toContain('cover.imageBase');
  });

  it('applies limits, filters and order to the cat queries', async () => {
    await service.getDashboard(UserRole.Admin);
    const args = (method: string) =>
      calls.filter(([name]) => name === method).map(([, a]) => a);

    expect(args('limit')).toEqual([[DASHBOARD_LIST_LIMIT]]);
    expect(args('orderBy')).toEqual(
      expect.arrayContaining([['cat.entryDate', 'ASC']]),
    );
    expect(args('andWhere')).toEqual(
      expect.arrayContaining([
        ['cat.status <> :adopted', { adopted: CatStatus.ADOPTED }],
      ]),
    );
  });

  it('returns the most recent pending requests with limits and order', async () => {
    const dashboard = await service.getDashboard(UserRole.RequestManager);
    for (const [find, status] of [
      [adoptionFind, AdoptionRequestStatus.PENDING],
      [contactFind, ContactRequestStatus.PENDING],
    ] as const) {
      expect(find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status },
          order: { createdAt: 'DESC', id: 'DESC' },
          take: DASHBOARD_LIST_LIMIT,
        }),
      );
    }
    expect(dashboard.adoptionRequests).toEqual({
      pendingCount: 8,
      recentPending: [
        {
          id: 'a1',
          referenceNumber: 'AD-0001',
          catName: 'Nala',
          applicantName: 'Maria Puig',
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
    });
    expect(dashboard.contactRequests).toEqual({
      pendingCount: 1,
      recentPending: [
        {
          id: 'r1',
          referenceNumber: 'CT-0001',
          senderName: 'Joan',
          subject: 'adoption',
          createdAt: new Date('2026-01-02T00:00:00Z'),
        },
      ],
    });
  });
});
