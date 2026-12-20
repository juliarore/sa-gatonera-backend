import { CatsService } from './cats.service';
import { Cat } from './entities/cat.entity';
import { AdminCatsSort, CatStatus } from './enums';
import { AdminCatsQueryDto } from './dto/admin/admin-cats-query.dto';

type Call = [string, unknown[]];

function queryBuilderMock(calls: Call[], cats: Cat[]): unknown {
  const qb: unknown = new Proxy(
    {},
    {
      get:
        (_target, method: string) =>
        (...args: unknown[]) => {
          calls.push([method, args]);
          return method === 'getManyAndCount'
            ? Promise.resolve([cats, cats.length])
            : qb;
        },
    },
  );
  return qb;
}

const cat = (id: string, images: object[]) =>
  Object.assign(new Cat(), {
    id,
    name: id,
    slug: id,
    gender: 'female',
    birthDate: '2020-01-01',
    birthDateIsEstimated: false,
    status: CatStatus.AVAILABLE,
    isUrgent: false,
    isFeatured: false,
    entryDate: '2024-01-01',
    images,
  });

describe('CatsService.findForAdmin', () => {
  const query = Object.assign(new AdminCatsQueryDto(), {
    page: 1,
    limit: 20,
    sort: AdminCatsSort.ENTRY_DATE,
  });

  async function list(cats: Cat[]) {
    const calls: Call[] = [];
    const service = new CatsService({
      createQueryBuilder: () => queryBuilderMock(calls, cats),
    } as never);

    return { calls, page: await service.findForAdmin(query) };
  }

  it('returns the cover base for converted covers and null for legacy ones', async () => {
    const { page } = await list([
      cat('nala', [
        {
          imageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
          imageBase: '/uploads/cats/nala-ab12cd',
          altText: 'Nala',
        },
      ]),
      cat('tango', [
        {
          imageUrl: '/uploads/cats/tango.jpeg',
          imageBase: null,
          altText: 'Tango',
        },
      ]),
      cat('kai', []),
    ]);

    expect(
      page.items.map(
        ({ id, coverImageUrl, coverImageAlt, coverImageBase }) => ({
          id,
          coverImageUrl,
          coverImageAlt,
          coverImageBase,
        }),
      ),
    ).toEqual([
      {
        id: 'nala',
        coverImageUrl: '/uploads/cats/nala-ab12cd-1272.jpg',
        coverImageAlt: 'Nala',
        coverImageBase: '/uploads/cats/nala-ab12cd',
      },
      {
        id: 'tango',
        coverImageUrl: '/uploads/cats/tango.jpeg',
        coverImageAlt: 'Tango',
        coverImageBase: null,
      },
      {
        id: 'kai',
        coverImageUrl: null,
        coverImageAlt: null,
        coverImageBase: null,
      },
    ]);
  });

  it('selects the cover base', async () => {
    const { calls } = await list([]);

    expect(
      calls
        .filter(([name]) => name === 'addSelect')
        .flatMap(([, args]) => args.flat()),
    ).toContain('cover.imageBase');
  });
});
