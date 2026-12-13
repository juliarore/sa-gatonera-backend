import {
  CatRecommendationsRequestDto,
  RecommendationReasonDto,
} from '../dto/public/cat-recommendations.dto';
import { COMPATIBILITY_FIELDS } from '../constants/recommendation.constants';
import { Cat } from '../entities/cat.entity';
import {
  Compatibility,
  CompatibleWith,
  RecommendationReasonCode,
} from '../enums';
import { getAgeGroup } from './age-group';

const WEIGHTS = {
  age: 20,
  gender: 10,
  characteristics: 40,
  activity: 30,
  compatibility: 30,
};
const TOTAL_WEIGHT = Object.values(WEIGHTS).reduce(
  (total, weight) => total + weight,
  0,
);
export const MAX_RECOMMENDATIONS = 3;

export interface Recommendation {
  cat: Cat;
  pairedCat: Cat | null;
  points: number;
  score: number;
  reasons: RecommendationReasonDto[];
}

export function recommendCats(
  availableCats: Cat[],
  preferences: CatRecommendationsRequestDto,
  now: Date = new Date(),
): Recommendation[] {
  const suitableCats = availableCats.filter((cat) =>
    meetsRequirements(cat, preferences),
  );
  const scored = suitableCats.map((cat) => scoreCat(cat, preferences, now));
  const grouped = groupPairs(scored);
  return grouped
    .filter(({ points }) => points > 0)
    .sort(compareRecommendations)
    .slice(0, MAX_RECOMMENDATIONS);
}

function meetsRequirements(
  cat: Cat,
  preferences: CatRecommendationsRequestDto,
): boolean {
  return getRequestedCompatibility(preferences).every(
    (target) => cat[COMPATIBILITY_FIELDS[target]] === Compatibility.YES,
  );
}

export function getRequestedCompatibility({
  needsCats,
  needsDogs,
  needsChildren,
}: CatRecommendationsRequestDto): CompatibleWith[] {
  return [
    needsCats && CompatibleWith.CATS,
    needsDogs && CompatibleWith.DOGS,
    needsChildren && CompatibleWith.CHILDREN,
  ].filter((target) => !!target);
}

export function scoreCat(
  cat: Cat,
  preferences: CatRecommendationsRequestDto,
  now: Date = new Date(),
): Recommendation {
  const { age, gender, characteristics, activityLevel } = preferences;
  const reasons: RecommendationReasonDto[] = [];
  let points = 0;
  let pointsAtStake = 0;

  if (age) {
    pointsAtStake += WEIGHTS.age;
    if (getAgeGroup(cat.birthDate, now) === age) {
      points += WEIGHTS.age;
      reasons.push({ code: RecommendationReasonCode.AGE });
    }
  }

  if (gender) {
    pointsAtStake += WEIGHTS.gender;
    if (cat.gender === gender) {
      points += WEIGHTS.gender;
      reasons.push({ code: RecommendationReasonCode.GENDER });
    }
  }

  if (characteristics?.length) {
    const wanted = [...new Set(characteristics)];
    const catCodes = cat.characteristics.map(({ code }) => code);
    const matched = wanted.filter((code) => catCodes.includes(code));

    pointsAtStake += WEIGHTS.characteristics;
    if (matched.length > 0) {
      points += WEIGHTS.characteristics * (matched.length / wanted.length);
      reasons.push({
        code: RecommendationReasonCode.CHARACTERISTICS,
        characteristics: matched,
      });
    }
  }

  if (activityLevel) {
    pointsAtStake += WEIGHTS.activity;
    if (cat.activityLevel === activityLevel) {
      points += WEIGHTS.activity;
      reasons.push({ code: RecommendationReasonCode.ACTIVITY });
    }
  }

  const metRequirements = getRequestedCompatibility(preferences);

  if (metRequirements.length > 0) {
    pointsAtStake += WEIGHTS.compatibility;
    points += WEIGHTS.compatibility;
    reasons.push({
      code: RecommendationReasonCode.COMPATIBILITY,
      with: metRequirements,
    });
  }

  const unansweredPoints = TOTAL_WEIGHT - pointsAtStake;
  const score = ((points + unansweredPoints) / TOTAL_WEIGHT) * 100;
  return { cat, pairedCat: null, points, score, reasons };
}

function groupPairs(scored: Recommendation[]): Recommendation[] {
  const grouped: Recommendation[] = [];

  for (const current of scored) {
    const { id, adoptionGroupId } = current.cat;

    if (!adoptionGroupId) {
      grouped.push(current);
      continue;
    }

    const partner = scored.find(
      ({ cat }) => cat.adoptionGroupId === adoptionGroupId && cat.id !== id,
    );

    if (partner && compareRecommendations(current, partner) < 0) {
      grouped.push({ ...current, pairedCat: partner.cat });
    }
  }

  return grouped;
}

function compareRecommendations(a: Recommendation, b: Recommendation): number {
  return (
    Math.round(b.score) - Math.round(a.score) ||
    Number(b.cat.isUrgent) - Number(a.cat.isUrgent) ||
    a.cat.entryDate.localeCompare(b.cat.entryDate) ||
    a.cat.createdAt.getTime() - b.cat.createdAt.getTime() ||
    a.cat.id.localeCompare(b.cat.id)
  );
}
