import {
  CatRecommendationsRequestDto,
  RecommendationReasonDto,
} from '../dto/public/cat-recommendations.dto';
import { Cat } from '../entities/cat.entity';
import {
  Compatibility,
  CompatibleWith,
  RecommendationReasonCode,
} from '../enums';
import { getAgeGroup } from './age-group';

// Quant compta cada preferència en la puntuació.
const WEIGHTS = {
  age: 20,
  gender: 10,
  characteristics: 40,
  activity: 30,
  compatibility: 30,
};
const MAX_RECOMMENDATIONS = 3;

export interface Recommendation {
  cat: Cat;
  pairedCat: Cat | null;
  /** De 0 a 100, sense arrodonir. */
  score: number;
  reasons: RecommendationReasonDto[];
}

/** Rep els gats disponibles i retorna els millors per a la persona adoptant. */
export function recommendCats(
  availableCats: Cat[],
  preferences: CatRecommendationsRequestDto,
  now: Date = new Date(),
): Recommendation[] {
  // Algunes necessitats no són negociables: aquests gats es descarten abans de puntuar.
  const suitableCats = availableCats.filter((cat) =>
    meetsRequirements(cat, preferences),
  );
  const scored = suitableCats.map((cat) => scoreCat(cat, preferences, now));
  // Els gats que s'adopten junts han d'aparèixer com un sol resultat.
  const grouped = groupPairs(scored);
  // Els millors primer, i només uns quants perquè es puguin comparar.
  return grouped
    .filter(({ score }) => score > 0)
    .sort(compareRecommendations)
    .slice(0, MAX_RECOMMENDATIONS);
}

// Només s'accepta "yes": amb "unknown" no podem garantir que sigui segur.
function meetsRequirements(
  cat: Cat,
  { needsCats, needsDogs, needsChildren }: CatRecommendationsRequestDto,
): boolean {
  return (
    (!needsCats || cat.compatibleWithCats === Compatibility.YES) &&
    (!needsDogs || cat.compatibleWithDogs === Compatibility.YES) &&
    (!needsChildren || cat.compatibleWithChildren === Compatibility.YES)
  );
}

/**
 * Puntuació = punts obtinguts / punts en joc. Les preferències que no s'han
 * enviat ni sumen ni penalitzen.
 */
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
    // Un codi repetit no ha de comptar dues vegades.
    const wanted = [...new Set(characteristics)];
    const catCodes = cat.characteristics.map(({ code }) => code);
    const matched = wanted.filter((code) => catCodes.includes(code));

    pointsAtStake += WEIGHTS.characteristics;
    // Les coincidències parcials compten: cada característica val la mateixa part.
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

  const metRequirements = [
    preferences.needsCats && CompatibleWith.CATS,
    preferences.needsDogs && CompatibleWith.DOGS,
    preferences.needsChildren && CompatibleWith.CHILDREN,
  ].filter((target) => !!target);

  // Un sol criteri: el filtre previ ja garanteix que el gat compleix tot el demanat.
  if (metRequirements.length > 0) {
    pointsAtStake += WEIGHTS.compatibility;
    points += WEIGHTS.compatibility;
    reasons.push({
      code: RecommendationReasonCode.COMPATIBILITY,
      with: metRequirements,
    });
  }

  const score = (points / pointsAtStake) * 100;
  return { cat, pairedCat: null, score, reasons };
}

/**
 * Deixa un sol resultat per parella: el gat més ben classificat, amb l'altre adjunt. Si la parella no és a la llista (no està disponible o no és adequada), no es poden adoptar i es descarten.
 */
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

/**
 * Negatiu si `a` va primer. La puntuació es compara tal com la veu l'usuari (arrodonida); en cas d'empat, primer els urgents i després els que fa més temps que esperen.
 */
function compareRecommendations(a: Recommendation, b: Recommendation): number {
  return (
    Math.round(b.score) - Math.round(a.score) ||
    Number(b.cat.isUrgent) - Number(a.cat.isUrgent) ||
    a.cat.entryDate.localeCompare(b.cat.entryDate) ||
    a.cat.createdAt.getTime() - b.cat.createdAt.getTime() ||
    a.cat.id.localeCompare(b.cat.id)
  );
}
