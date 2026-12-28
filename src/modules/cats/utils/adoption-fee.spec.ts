import {
  FEMALE_ADOPTION_FEE,
  MALE_ADOPTION_FEE,
  STERILIZED_ADOPTION_FEE,
} from '../constants/adoption-fee.constants';
import { CatGender } from '../enums';
import { getAdoptionFee } from './adoption-fee';

describe('getAdoptionFee', () => {
  it.each([CatGender.MALE, CatGender.FEMALE])(
    'charges the sterilized fee for a sterilized %s cat',
    (gender) => {
      expect(getAdoptionFee({ gender, sterilized: true })).toBe(
        STERILIZED_ADOPTION_FEE,
      );
    },
  );

  it.each([
    [CatGender.MALE, MALE_ADOPTION_FEE],
    [CatGender.FEMALE, FEMALE_ADOPTION_FEE],
  ])('charges a non-sterilized %s cat its own fee', (gender, fee) => {
    expect(getAdoptionFee({ gender, sterilized: false })).toBe(fee);
  });
});
