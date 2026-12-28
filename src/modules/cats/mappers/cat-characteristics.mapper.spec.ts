import { Characteristic } from '../../characteristics/entities/characteristic.entity';
import { CatGender } from '../enums';
import { toCatCharacteristicDtos } from './cat-characteristics.mapper';

function characteristic(
  code: string,
  labelMasculine: string,
  labelFeminine: string,
): Characteristic {
  return Object.assign(new Characteristic(), {
    id: `id-${code}`,
    code,
    labelMasculine,
    labelFeminine,
  });
}

describe('toCatCharacteristicDtos', () => {
  const characteristics = [
    characteristic('docile', 'Dòcil', 'Dòcil'),
    characteristic('shy', 'Tímid', 'Tímida'),
    characteristic('agile', 'Àgil', 'Àgil'),
    characteristic('curious', 'Curiós', 'Curiosa'),
  ];

  it.each([
    [CatGender.MALE, ['Àgil', 'Curiós', 'Dòcil', 'Tímid']],
    [CatGender.FEMALE, ['Àgil', 'Curiosa', 'Dòcil', 'Tímida']],
  ])('uses the %s labels in Catalan order', (gender, labels) => {
    const dtos = toCatCharacteristicDtos(gender, characteristics);

    expect(dtos.map(({ label }) => label)).toEqual(labels);
  });

  it('exposes only the id, code and label', () => {
    expect(
      toCatCharacteristicDtos(CatGender.MALE, [characteristics[1]]),
    ).toEqual([{ id: 'id-shy', code: 'shy', label: 'Tímid' }]);
  });
});
