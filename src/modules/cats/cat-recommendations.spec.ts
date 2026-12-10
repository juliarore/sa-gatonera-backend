import { BadRequestException } from '@nestjs/common';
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

    beforeEach(async () => {
      const qb = {
        leftJoinAndSelect: () => qb,
        where: jest.fn(),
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
      ['an empty body', {}],
      ['only excluding criteria', { needsCats: true, needsDogs: true }],
    ])('rejects %s with a 400', async (_label, preferences) => {
      const result = service.findRecommendations(preferences);

      await expect(result).rejects.toThrow(BadRequestException);
      await expect(result).rejects.toThrow('at least one');
      expect(getMany).not.toHaveBeenCalled();
    });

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

      expect(items.map(({ score }) => score)).toEqual([75]);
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
      expect(items[0].score).toBe(25);
      expect(items[0].cat.slug).toBe('nala');
      expect(items[0].pairedCat).toEqual({
        slug: 'simba',
        name: 'Simba',
        gender: CatGender.FEMALE,
        coverImageUrl: null,
        coverImageAlt: null,
      });
    });
  });
});
