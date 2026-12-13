import { CompatibleWith } from '../enums';

export const COMPATIBILITY_FIELDS = {
  [CompatibleWith.CATS]: 'compatibleWithCats',
  [CompatibleWith.DOGS]: 'compatibleWithDogs',
  [CompatibleWith.CHILDREN]: 'compatibleWithChildren',
} as const;
