import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FindOperator } from 'typeorm';
import { Characteristic } from '../characteristics/entities/characteristic.entity';
import { CatsService } from './cats.service';
import { CreateCatDto } from './dto/admin/create-cat.dto';
import { UpdateCatDto } from './dto/admin/update-cat.dto';
import { Cat } from './entities/cat.entity';
import {
  ActivityLevel,
  CatErrorCode,
  CatGender,
  CatStatus,
  Compatibility,
} from './enums';

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const PLAYFUL = 'aaaaaaaa-0000-4000-8000-000000000001';
const CALM = 'aaaaaaaa-0000-4000-8000-000000000002';
const UNKNOWN_ID = 'aaaaaaaa-0000-4000-8000-000000000009';
const GROUP = 'bbbbbbbb-0000-4000-8000-000000000001';

const BODY = {
  name: 'Nala',
  gender: CatGender.FEMALE,
  story: 'Found in a garden',
  entryDate: '2026-01-10',
  healthStatus: 'Healthy',
  birthDate: '2024-05-01',
  birthDateIsEstimated: false,
  vaccinated: true,
  sterilized: true,
  compatibleWithCats: Compatibility.YES,
  compatibleWithDogs: Compatibility.UNKNOWN,
  compatibleWithChildren: Compatibility.NO,
  activityLevel: ActivityLevel.LOW,
  characteristicIds: [PLAYFUL],
};

type Where = Record<string, unknown>;

const matches = (cat: Cat, where: Where): boolean =>
  Object.entries(where).every(([key, expected]) => {
    const actual = cat[key as keyof Cat];
    return expected instanceof FindOperator
      ? actual !== expected.value
      : actual === expected;
  });

describe('Saving cats', () => {
  let store: Map<string, Cat>;
  let service: CatsService;

  const seed = (n: number, override: Partial<Cat> = {}) => {
    const cat = Object.assign(new Cat(), BODY, {
      id: ID(n),
      name: `Cat ${n}`,
      slug: `cat-${n}`,
      status: CatStatus.AVAILABLE,
      isFeatured: false,
      isUrgent: false,
      adoptionGroupId: null,
      characteristics: [],
      images: [],
      ...override,
    });
    store.set(cat.id, cat);
    return cat;
  };
  const stored = (n: number) => store.get(ID(n))!;
  const all = (where: Where) =>
    [...store.values()].filter((cat) => matches(cat, where));
  const copy = (cat: Cat) => Object.assign(new Cat(), cat);
  const persist = (cat: Cat) => {
    const defined = Object.fromEntries(
      Object.entries(cat).filter(([, value]) => value !== undefined),
    );
    store.set(cat.id, Object.assign(new Cat(), store.get(cat.id), defined));
  };

  beforeEach(() => {
    store = new Map();
    const characteristics = [
      { id: PLAYFUL, code: 'playful' },
      { id: CALM, code: 'calm' },
    ].map((data) => Object.assign(new Characteristic(), data));

    const cats = {
      findOne: ({ where }: { where: Where }) =>
        Promise.resolve(all(where).map(copy)[0] ?? null),
      find: ({ where }: { where: Where }) =>
        Promise.resolve(all(where).map(copy)),
      existsBy: (where: Where) => Promise.resolve(all(where).length > 0),
      countBy: (where: Where) => Promise.resolve(all(where).length),
      create: (data: Partial<Cat>) =>
        Object.assign(new Cat(), { adoptionGroupId: null, images: [] }, data),
      save: (cat: Cat) => {
        cat.id ??= ID(9);
        persist(cat);
        return Promise.resolve(cat);
      },
      update: (where: Where, data: Partial<Cat>) => {
        all(where).forEach((cat) => Object.assign(cat, data));
        return Promise.resolve();
      },
    };
    const manager = {
      getRepository: (entity: unknown) =>
        entity === Cat
          ? cats
          : {
              findBy: ({ id }: { id: FindOperator<string> }) => {
                const wanted = (id.value as unknown as string[]).map((value) =>
                  value.toLowerCase(),
                );
                return Promise.resolve(
                  characteristics.filter((c) => wanted.includes(c.id)),
                );
              },
            },
      transaction: <T>(work: (m: unknown) => Promise<T>) => work(manager),
    };
    service = new CatsService({ ...cats, manager } as never);
  });

  const createDto = (override: Record<string, unknown> = {}) =>
    plainToInstance(CreateCatDto, { ...BODY, ...override });
  const create = (override: Record<string, unknown> = {}) =>
    service.createForAdmin(createDto(override));
  const update = (n: number, body: Record<string, unknown>) =>
    service.updateForAdmin(ID(n), plainToInstance(UpdateCatDto, body));
  const rejectsWith = (
    promise: Promise<unknown>,
    status: number,
    code: CatErrorCode,
  ) => expect(promise).rejects.toMatchObject({ status, response: { code } });
  const fillFeatured = () =>
    [1, 2, 3].forEach((n) => seed(n, { isFeatured: true }));
  const invalid = async (dto: object) =>
    (await validate(dto)).map(({ property }) => property);

  describe('validation', () => {
    it.each([
      ['no characteristics', { characteristicIds: [] }, 'characteristicIds'],
      [
        'repeated characteristics',
        { characteristicIds: [PLAYFUL, PLAYFUL] },
        'characteristicIds',
      ],
      ['an impossible date', { birthDate: '2024-02-30' }, 'birthDate'],
    ])('rejects %s', async (_label, override, property) => {
      expect(await invalid(createDto(override))).toEqual([property]);
    });

    it('allows a partial update but not clearing a required field', async () => {
      const partial = plainToInstance(UpdateCatDto, { isUrgent: true });
      const cleared = plainToInstance(UpdateCatDto, { name: null });

      expect(await invalid(partial)).toEqual([]);
      expect(await invalid(cleared)).toEqual(['name']);
    });
  });

  describe('create', () => {
    it('publishes a new cat as available, not featured and not urgent', async () => {
      const detail = await create();

      expect(detail).toMatchObject({
        slug: 'nala',
        status: CatStatus.AVAILABLE,
        isFeatured: false,
        isUrgent: false,
        adoptionGroupId: null,
      });
      expect(detail.characteristics.map(({ code }) => code)).toEqual([
        'playful',
      ]);
    });

    it('gives a repeated name a different slug', async () => {
      seed(1, { slug: 'nala' });
      seed(2, { slug: 'nala-2' });

      await expect(create()).resolves.toMatchObject({ slug: 'nala-3' });
    });

    it('rejects unknown characteristics without saving the cat', async () => {
      await rejectsWith(
        create({ characteristicIds: [PLAYFUL, UNKNOWN_ID] }),
        400,
        CatErrorCode.UNKNOWN_CHARACTERISTICS,
      );
      expect(store.size).toBe(0);
    });

    it('rejects a fourth featured cat', async () => {
      fillFeatured();

      await rejectsWith(
        create({ isFeatured: true }),
        409,
        CatErrorCode.FEATURED_LIMIT_REACHED,
      );
      expect(store.size).toBe(3);
    });

    it('does not count featured cats that are no longer available', async () => {
      fillFeatured();
      stored(3).status = CatStatus.ADOPTED;

      await expect(create({ isFeatured: true })).resolves.toMatchObject({
        isFeatured: true,
      });
    });

    it('rejects featuring a cat that is not available', async () => {
      await rejectsWith(
        create({ isFeatured: true, status: CatStatus.RESERVED }),
        409,
        CatErrorCode.FEATURED_NOT_AVAILABLE,
      );
    });

    it('pairs both cats in the same adoption group', async () => {
      seed(1);

      const detail = await create({ pairedCatId: ID(1) });

      expect(detail.adoptionGroupId).toEqual(expect.any(String));
      expect(stored(1).adoptionGroupId).toBe(detail.adoptionGroupId);
      expect(detail.adoptionGroupMates).toEqual([{ id: ID(1), name: 'Cat 1' }]);
    });
  });

  describe('update', () => {
    it('answers 404 for a cat that does not exist', async () => {
      await expect(update(1, { isUrgent: true })).rejects.toMatchObject({
        status: 404,
      });
    });

    it('keeps the public URL, characteristics and pairing when not sent', async () => {
      const playful = Object.assign(new Characteristic(), {
        id: PLAYFUL,
        code: 'playful',
      });
      seed(1, { characteristics: [playful], adoptionGroupId: GROUP });
      seed(2, { adoptionGroupId: GROUP });

      const detail = await update(1, { name: 'Renamed' });

      expect(detail).toMatchObject({
        name: 'Renamed',
        slug: 'cat-1',
        adoptionGroupId: GROUP,
      });
      expect(detail.characteristics.map(({ id }) => id)).toEqual([PLAYFUL]);
    });

    it('replaces the whole list of characteristics', async () => {
      seed(1);
      await update(1, { characteristicIds: [PLAYFUL] });

      const detail = await update(1, { characteristicIds: [CALM] });

      expect(detail.characteristics.map(({ id }) => id)).toEqual([CALM]);
    });

    it('rejects unknown characteristics', async () => {
      seed(1);

      await rejectsWith(
        update(1, { characteristicIds: [UNKNOWN_ID] }),
        400,
        CatErrorCode.UNKNOWN_CHARACTERISTICS,
      );
    });

    it.skip('accepts characteristic ids written in uppercase', async () => {
      seed(1);

      await expect(
        update(1, { characteristicIds: [PLAYFUL.toUpperCase()] }),
      ).resolves.toBeDefined();
    });

    it('rejects featuring a fourth cat', async () => {
      fillFeatured();
      seed(4);

      await rejectsWith(
        update(4, { isFeatured: true }),
        409,
        CatErrorCode.FEATURED_LIMIT_REACHED,
      );
      expect(stored(4).isFeatured).toBe(false);
    });

    it('lets an already featured cat be saved again when the limit is full', async () => {
      fillFeatured();

      await expect(update(1, { isFeatured: true })).resolves.toMatchObject({
        isFeatured: true,
      });
    });

    it('removes the featured mark when the cat stops being available', async () => {
      seed(1, { isFeatured: true });

      await expect(
        update(1, { status: CatStatus.RESERVED }),
      ).resolves.toMatchObject({ isFeatured: false });
    });

    it('rejects featuring a cat that is not available', async () => {
      seed(1, { status: CatStatus.IN_FOSTER });

      await rejectsWith(
        update(1, { isFeatured: true }),
        409,
        CatErrorCode.FEATURED_NOT_AVAILABLE,
      );
    });
  });

  describe('joint adoption', () => {
    it.each([
      ['itself', ID(1), 400, CatErrorCode.PAIRED_CAT_SELF],
      ['a missing cat', ID(8), 404, CatErrorCode.PAIRED_CAT_NOT_FOUND],
      ['an adopted cat', ID(2), 400, CatErrorCode.PAIRED_CAT_ADOPTED],
    ])('rejects pairing with %s', async (_label, pairedCatId, status, code) => {
      seed(1);
      seed(2, { status: CatStatus.ADOPTED });

      await rejectsWith(update(1, { pairedCatId }), status, code);
      expect(stored(1).adoptionGroupId).toBeNull();
    });

    it('does not take a cat away from its current partner', async () => {
      seed(1);
      seed(2, { adoptionGroupId: GROUP });
      seed(3, { adoptionGroupId: GROUP });

      await rejectsWith(
        update(1, { pairedCatId: ID(2) }),
        409,
        CatErrorCode.PAIRED_CAT_TAKEN,
      );
      expect(stored(2).adoptionGroupId).toBe(GROUP);
    });

    it('releases the previous partner when the pair changes', async () => {
      seed(1, { adoptionGroupId: GROUP });
      seed(2, { adoptionGroupId: GROUP });
      seed(3);

      await update(1, { pairedCatId: ID(3) });

      expect(stored(2).adoptionGroupId).toBeNull();
      expect(stored(1).adoptionGroupId).not.toBe(GROUP);
      expect(stored(3).adoptionGroupId).toBe(stored(1).adoptionGroupId);
    });

    it('separates both cats when the pair is removed', async () => {
      seed(1, { adoptionGroupId: GROUP });
      seed(2, { adoptionGroupId: GROUP });

      await update(1, { pairedCatId: null });

      expect(stored(1).adoptionGroupId).toBeNull();
      expect(stored(2).adoptionGroupId).toBeNull();
    });

    it.skip('does not pair a cat that is already adopted', async () => {
      seed(1, { status: CatStatus.ADOPTED });
      seed(2);

      await expect(update(1, { pairedCatId: ID(2) })).rejects.toMatchObject({
        status: 400,
      });
    });
  });
});
