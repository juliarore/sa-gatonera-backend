import { Cat } from '../../cats/entities/cat.entity';
import { AdoptionRequestCatDto } from '../dto/admin/adoption-request-cat.dto';
import { AdoptionRequestDetailCatDto } from '../dto/admin/adoption-request-detail-cat.dto';
import { AdminAdoptionRequestDetailDto } from '../dto/admin/admin-adoption-request-detail.dto';
import { AdminAdoptionRequestListItemDto } from '../dto/admin/admin-adoption-requests-page.dto';
import { AdoptionRequest } from '../entities/adoption-request.entity';

export function toAdoptionRequestCatDto({
  id,
  name,
  slug,
}: Pick<Cat, 'id' | 'name' | 'slug'>): AdoptionRequestCatDto {
  return { id, name, slug };
}

function toAdoptionRequestDetailCatDto(cat: Cat): AdoptionRequestDetailCatDto {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    status: cat.status,
  };
}

export function toAdminAdoptionRequestListItemDto(
  request: AdoptionRequest,
): AdminAdoptionRequestListItemDto {
  return {
    id: request.id,
    referenceNumber: request.referenceNumber,
    firstName: request.firstName,
    lastName: request.lastName,
    email: request.email,
    phone: request.phone,
    status: request.status,
    cat: toAdoptionRequestCatDto(request.cat),
    createdAt: request.createdAt,
  };
}

export function toAdminAdoptionRequestDetailDto(
  request: AdoptionRequest,
  pairedCat: Cat | null,
): AdminAdoptionRequestDetailDto {
  return {
    id: request.id,
    referenceNumber: request.referenceNumber,
    cat: toAdoptionRequestDetailCatDto(request.cat),
    pairedCat: pairedCat ? toAdoptionRequestDetailCatDto(pairedCat) : null,
    firstName: request.firstName,
    lastName: request.lastName,
    email: request.email,
    phone: request.phone,
    postalCode: request.postalCode,
    town: request.town,
    message: request.message,
    hasOtherAnimals: request.hasOtherAnimals,
    otherAnimalsDetails: request.otherAnimalsDetails,
    hasChildren: request.hasChildren,
    childrenDetails: request.childrenDetails,
    hasAllergies: request.hasAllergies,
    familyAgrees: request.familyAgrees,
    hasCatExperience: request.hasCatExperience,
    hasWindowProtections: request.hasWindowProtections,
    willingToInstallProtections: request.willingToInstallProtections,
    status: request.status,
    internalNotes: request.internalNotes,
    privacyAcceptedAt: request.privacyAcceptedAt,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}
