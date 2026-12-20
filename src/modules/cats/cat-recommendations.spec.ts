import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CatsService } from './cats.service';
import { CatRecommendationsRequestDto } from './dto/public/cat-recommendations.dto';
import { Cat } from './entities/cat.entity';
import { ActivityLevel, CatGender, CatStatus, Compatibility } from './enums';

async function invalidProperties(body: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(CatRecommendationsRequestDto, body),
    { whitelist: true, forbidNonWhitelisted: true },
  );
  return errors.map(({ property }) => property);
}

describe('Cat recommendations', () => {
  describe('CatRecommendationsRequestDto', () => {
    it('accepts a complete body', async () => {
      expect(
        await invalidProperties({
          age: 'senior',
          gender: 'male',
          needsCats: true,
          needsDogs: false,
          needsChildren: true,
          characteristics: ['playful'],
          activityLevel: 'low',
        }),
      ).toEqual([]);
    });

    it.each([
      ['age', 'old'],
      ['age', null],
      ['gender', 'any'],
      ['needsCats', 'true'],
      ['needsDogs', 1],
      ['needsChildren', null],
      ['characteristics', 'playful'],
      ['characteristics', [1]],
      ['activityLevel', 'extreme'],
      ['unknownField', true],
    ])('rejects %s = %j', async (property, value) => {
      expect(await invalidProperties({ [property]: value })).toEqual([
        property,
      ]);
    });
  });

  describe('CatsService.findRecommendations', () => {
    let service: CatsService;
    let where: jest.Mock;
    let getMany: jest.Mock;
    let andWhere: jest.Mock;
    let orderBy: jest.Mock;
    let take: jest.Mock;

    beforeEach(async () => {
      const qb = {
        leftJoinAndSelect: () => qb,
        where: jest.fn(),
        andWhere: (andWhere = jest.fn().mockReturnThis()),
        orderBy: (orderBy = jest.fn().mockReturnThis()),
        take: (take = jest.fn().mockReturnThis()),
        getMany: (getMany = jest.fn().mockResolvedValue([])),
      };
      where = qb.where.mockReturnValue(qb);
      const moduleRef = await Test.createTestingModule({
        providers: [
          CatsService,
          {
            provide: getRepositoryToken(Cat),
            useValue: { createQueryBuilder: () => qb },
          },
        ],
      }).compile();
      service = moduleRef.get(CatsService);
    });

    it.each([
      ['every answer indifferent', {}, []],
      [
        'only compatibilities',
        { needsDogs: true, needsChildren: true },
        ['cat.compatibleWithDogs', 'cat.compatibleWithChildren'],
      ],
    ])(
      'returns the longest-waiting cats at 100 with %s',
      async (_label, preferences, columns) => {
        const base = {
          birthDate: '2020-01-01',
          gender: CatGender.FEMALE,
          adoptionGroupId: 'g',
          characteristics: [],
          images: [],
        };
        getMany.mockResolvedValue(
          ['1', '2', '3'].map((id) => ({ ...base, id, slug: id, name: id })),
        );

        const { items } = await service.findRecommendations(preferences);

        expect(
          items.map(({ cat, pairedCat, score }) => [
            cat.slug,
            pairedCat,
            score,
          ]),
        ).toEqual([
          ['1', null, 100],
          ['2', null, 100],
          ['3', null, 100],
        ]);
        expect(andWhere.mock.calls.map(([condition]) => condition)).toEqual(
          columns.map((column) => `${column} = :compatible`),
        );
        expect(orderBy).toHaveBeenCalledWith({
          'cat.isUrgent': 'DESC',
          'cat.entryDate': 'ASC',
          'cat.createdAt': 'ASC',
          'cat.id': 'ASC',
        });
        expect(take).toHaveBeenCalledWith(3);
      },
    );

    it('only considers available cats', async () => {
      await expect(
        service.findRecommendations({ gender: CatGender.MALE }),
      ).resolves.toEqual({ items: [] });
      expect(where).toHaveBeenCalledWith('cat.status = :status', {
        status: CatStatus.AVAILABLE,
      });
    });

    it('scores the requested compatibility together with the preferences', async () => {
      getMany.mockResolvedValue([
        {
          id: '1',
          slug: 'nala',
          name: 'Nala',
          birthDate: '2020-01-01',
          gender: CatGender.FEMALE,
          compatibleWithDogs: Compatibility.YES,
          adoptionGroupId: null,
          characteristics: [],
          images: [],
        },
      ]);

      const { items } = await service.findRecommendations({
        gender: CatGender.MALE,
        needsDogs: true,
      });

      expect(items.map(({ score }) => score)).toEqual([92]);
    });

    it('rounds the score and maps the pair', async () => {
      const base = {
        birthDate: '2020-01-01',
        birthDateIsEstimated: false,
        gender: CatGender.FEMALE,
        activityLevel: ActivityLevel.LOW,
        compatibleWithCats: Compatibility.YES,
        adoptionGroupId: 'g',
        isUrgent: false,
        entryDate: '2025-01-01',
        createdAt: new Date(),
        characteristics: [],
        images: [],
      };
      getMany.mockResolvedValue([
        { ...base, id: '1', slug: 'nala', name: 'Nala' },
        { ...base, id: '2', slug: 'simba', name: 'Simba' },
      ]);

      const { items } = await service.findRecommendations({
        gender: CatGender.FEMALE,
        activityLevel: ActivityLevel.HIGH,
      });

      expect(items).toHaveLength(1);
      expect(items[0].score).toBe(77);
      expect(items[0].cat.slug).toBe('nala');
      expect(items[0].pairedCat).toEqual({
        slug: 'simba',
        name: 'Simba',
        gender: CatGender.FEMALE,
        coverImageUrl: null,
        coverImageAlt: null,
        coverImageBase: null,
        coverImageWidth: null,
        coverImageHeight: null,
      });
    });
  });
});
