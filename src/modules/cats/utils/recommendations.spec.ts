import { Cat } from '../entities/cat.entity';
import {
  ActivityLevel,
  AgeGroup,
  CatGender,
  Compatibility,
  CompatibleWith,
  RecommendationReasonCode,
} from '../enums';
import { recommendCats, scoreCat } from './recommendations';

const NOW = new Date('2026-06-15T00:00:00Z');

function cat(id: string, overrides: Partial<Cat> = {}): Cat {
  return Object.assign(new Cat(), {
    id,
    gender: CatGender.FEMALE,
    birthDate: '2022-01-01',
    activityLevel: ActivityLevel.MEDIUM,
    compatibleWithCats: Compatibility.YES,
    compatibleWithDogs: Compatibility.YES,
    compatibleWithChildren: Compatibility.YES,
    adoptionGroupId: null,
    isUrgent: false,
    entryDate: '2025-01-01',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    characteristics: [],
    ...overrides,
  });
}

const withCodes = (...codes: string[]) =>
  codes.map((code) => ({ code })) as Cat['characteristics'];

const ids = (cats: Cat[], preferences = { gender: CatGender.FEMALE }) =>
  recommendCats(cats, preferences, NOW).map((item) => item.cat.id);

describe('scoreCat', () => {
  it('counts the unanswered criteria as met: 120 of 130 points = 92.31', () => {
    const match = scoreCat(
      cat('a', {
        characteristics: withCodes('affectionate', 'playful', 'curious'),
      }),
      {
        age: AgeGroup.ADULT,
        gender: CatGender.FEMALE,
        characteristics: ['affectionate', 'playful', 'curious', 'shy'],
      },
      NOW,
    );

    expect(match.score).toBeCloseTo(92.307692, 5);
    expect(match.reasons).toEqual([
      { code: RecommendationReasonCode.AGE },
      { code: RecommendationReasonCode.GENDER },
      {
        code: RecommendationReasonCode.CHARACTERISTICS,
        characteristics: ['affectionate', 'playful', 'curious'],
      },
    ]);
  });

  it('scores no points and no reasons when nothing matches', () => {
    const match = scoreCat(
      cat('a'),
      {
        age: AgeGroup.KITTEN,
        gender: CatGender.MALE,
        characteristics: ['shy'],
        activityLevel: ActivityLevel.HIGH,
      },
      NOW,
    );

    expect(match).toMatchObject({ points: 0, reasons: [] });
  });

  it('adds the compatibility weight once, whatever the number of requirements', () => {
    const match = scoreCat(
      cat('a'),
      {
        activityLevel: ActivityLevel.HIGH,
        needsCats: true,
        needsDogs: false,
        needsChildren: true,
      },
      NOW,
    );

    expect(match.score).toBeCloseTo(76.923076, 5);
    expect(match.reasons).toEqual([
      {
        code: RecommendationReasonCode.COMPATIBILITY,
        with: [CompatibleWith.CATS, CompatibleWith.CHILDREN],
      },
    ]);
  });
});

describe('recommendCats', () => {
  it.each([
    ['needsCats', 'compatibleWithCats'],
    ['needsDogs', 'compatibleWithDogs'],
    ['needsChildren', 'compatibleWithChildren'],
  ] as const)('%s keeps only the cats marked "yes"', (need, column) => {
    const cats = Object.values(Compatibility).map((value) =>
      cat(value, { [column]: value }),
    );

    const result = recommendCats(
      cats,
      { gender: CatGender.FEMALE, [need]: true },
      NOW,
    );

    expect(result.map((item) => item.cat.id)).toEqual(['yes']);
  });

  it('gives a pair one slot, represented by its best match', () => {
    const result = recommendCats(
      [
        cat('worse', { adoptionGroupId: 'g', gender: CatGender.MALE }),
        cat('best', { adoptionGroupId: 'g' }),
        cat('single', { entryDate: '2026-01-01' }),
      ],
      { gender: CatGender.FEMALE },
      NOW,
    );

    expect(result.map((item) => [item.cat.id, item.pairedCat?.id])).toEqual([
      ['best', 'worse'],
      ['single', undefined],
    ]);
  });

  it('keeps a cat that only matches the requested compatibility', () => {
    const result = recommendCats(
      [cat('a')],
      { gender: CatGender.MALE, needsDogs: true },
      NOW,
    );

    expect(result.map((item) => Math.round(item.score))).toEqual([92]);
  });

  it('discards a cat with no matches', () => {
    expect(
      ids([cat('match'), cat('no-match', { gender: CatGender.MALE })]),
    ).toEqual(['match']);
  });

  it('keeps a pair whose representative matches even if the other scores 0', () => {
    const result = recommendCats(
      [
        cat('zero', { adoptionGroupId: 'g', gender: CatGender.MALE }),
        cat('match', { adoptionGroupId: 'g' }),
      ],
      { gender: CatGender.FEMALE },
      NOW,
    );

    expect(result.map((item) => [item.cat.id, item.pairedCat?.id])).toEqual([
      ['match', 'zero'],
    ]);
  });

  it('returns nothing when no cat scores points', () => {
    expect(
      ids([
        cat('single', { gender: CatGender.MALE }),
        cat('p1', { adoptionGroupId: 'g', gender: CatGender.MALE }),
        cat('p2', { adoptionGroupId: 'g', gender: CatGender.MALE }),
      ]),
    ).toEqual([]);
  });

  it('discards a cat whose partner is not available', () => {
    expect(ids([cat('alone', { adoptionGroupId: 'g' })])).toEqual([]);
  });

  it('discards a pair if one cat does not meet the requirements', () => {
    const cats = [
      cat('a', { adoptionGroupId: 'g' }),
      cat('b', {
        adoptionGroupId: 'g',
        compatibleWithDogs: Compatibility.UNKNOWN,
      }),
    ];

    expect(
      recommendCats(cats, { gender: CatGender.FEMALE, needsDogs: true }, NOW),
    ).toEqual([]);
  });

  it('orders by score, then urgency, then waiting time', () => {
    const cats = [
      cat('low-score', { gender: CatGender.MALE, isUrgent: true }),
      cat('recent', { entryDate: '2026-01-01' }),
      cat('oldest', { entryDate: '2024-01-01' }),
      cat('urgent', { entryDate: '2026-02-01', isUrgent: true }),
    ];

    expect(ids(cats)).toEqual(['urgent', 'oldest', 'recent']);
    const result = recommendCats(
      [cats[0], cats[1]],
      { gender: CatGender.FEMALE, activityLevel: ActivityLevel.MEDIUM },
      NOW,
    );

    expect(result.map((item) => item.cat.id)).toEqual(['recent', 'low-score']);
  });

  it('treats scores that round to the same number as a tie', () => {
    const codes = Array.from({ length: 41 }, (_, index) => `c${index}`);
    const cats = [
      cat('53.85'),
      cat('53.66-urgent', {
        gender: CatGender.MALE,
        isUrgent: true,
        characteristics: withCodes(...codes.slice(0, 10)),
      }),
    ];

    const result = recommendCats(
      cats,
      {
        age: AgeGroup.KITTEN,
        gender: CatGender.FEMALE,
        characteristics: codes,
      },
      NOW,
    );

    expect(result.map((item) => item.cat.id)).toEqual([
      '53.66-urgent',
      '53.85',
    ]);
  });

  it('returns at most 3, counting each pair once', () => {
    const cats = [
      cat('p1', { adoptionGroupId: 'g', entryDate: '2020-01-01' }),
      cat('p2', { adoptionGroupId: 'g', entryDate: '2020-02-01' }),
      cat('a', { entryDate: '2021-01-01' }),
      cat('b', { entryDate: '2022-01-01' }),
      cat('c', { entryDate: '2023-01-01' }),
    ];

    expect(ids(cats)).toEqual(['p1', 'a', 'b']);
  });

  it('shows 77 to the two best matches of a partly answered request', () => {
    const result = recommendCats(
      [
        cat('caramelo', {
          gender: CatGender.MALE,
          birthDate: '2025-05-10',
          activityLevel: ActivityLevel.HIGH,
        }),
        cat('leia', { adoptionGroupId: 'g', birthDate: '2025-08-20' }),
        cat('neo', {
          adoptionGroupId: 'g',
          gender: CatGender.MALE,
          birthDate: '2025-08-20',
          activityLevel: ActivityLevel.LOW,
        }),
      ],
      {
        age: AgeGroup.YOUNG,
        gender: CatGender.MALE,
        needsDogs: true,
        needsChildren: true,
        activityLevel: ActivityLevel.MEDIUM,
      },
      NOW,
    );

    expect(
      result.map((item) => [
        item.cat.id,
        item.pairedCat?.id,
        Math.round(item.score),
      ]),
    ).toEqual([
      ['caramelo', undefined, 77],
      ['leia', 'neo', 77],
    ]);
  });

  it('discards a cat that fails the only requested age', () => {
    expect(recommendCats([cat('a')], { age: AgeGroup.SENIOR }, NOW)).toEqual(
      [],
    );
  });

  it('keeps the plain percentage when every criterion is answered', () => {
    const match = scoreCat(
      cat('a', { characteristics: withCodes('playful') }),
      {
        age: AgeGroup.ADULT,
        gender: CatGender.MALE,
        characteristics: ['playful', 'shy'],
        activityLevel: ActivityLevel.MEDIUM,
        needsCats: true,
      },
      NOW,
    );

    expect(match.points).toBe(100);
    expect(match.score).toBeCloseTo((100 / 130) * 100, 5);
  });

  it('returns nothing when there are no candidates', () => {
    expect(ids([])).toEqual([]);
  });
});
