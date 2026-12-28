import { Cat } from '../../cats/entities/cat.entity';
import { CatStatus } from '../../cats/enums';
import { AdoptionRequest } from '../entities/adoption-request.entity';
import {
  toAdminAdoptionRequestDetailDto,
  toAdminAdoptionRequestListItemDto,
} from './adoption-request.mapper';

describe('adoption request mapper', () => {
  const cat = Object.assign(new Cat(), {
    id: 'c1',
    name: 'Caramelo',
    slug: 'caramelo',
    status: CatStatus.ADOPTED,
  });
  const request = Object.assign(new AdoptionRequest(), {
    id: 'r1',
    referenceNumber: 'AD-0004',
    cat,
  });

  it('includes the cat and paired cat status in the detail', () => {
    const paired = Object.assign(new Cat(), {
      id: 'c2',
      name: 'Kira',
      slug: 'kira',
      status: CatStatus.AVAILABLE,
    });
    const detail = toAdminAdoptionRequestDetailDto(request, paired);
    expect(detail.cat).toEqual({
      id: 'c1',
      name: 'Caramelo',
      slug: 'caramelo',
      status: CatStatus.ADOPTED,
    });
    expect(detail.pairedCat).toEqual({
      id: 'c2',
      name: 'Kira',
      slug: 'kira',
      status: CatStatus.AVAILABLE,
    });
  });

  it('returns no paired cat when the cat is adopted alone', () => {
    expect(toAdminAdoptionRequestDetailDto(request, null).pairedCat).toBeNull();
  });

  it('keeps the list cat without status', () => {
    expect(toAdminAdoptionRequestListItemDto(request).cat).toEqual({
      id: 'c1',
      name: 'Caramelo',
      slug: 'caramelo',
    });
  });
});
