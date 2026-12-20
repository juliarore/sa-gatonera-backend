import { fullName } from '../../../common/utils/full-name';
import { AdoptionRequest } from '../../adoption-requests/entities/adoption-request.entity';
import { Cat } from '../../cats/entities/cat.entity';
import { ContactRequest } from '../../contact-requests/entities/contact-request.entity';
import {
  DashboardAdoptionRequestDto,
  DashboardCatDto,
  DashboardContactRequestDto,
  DashboardFeaturedCatDto,
  DashboardUrgentCatDto,
} from '../dto/dashboard.dto';

function cover(
  cat: Cat,
): Pick<DashboardCatDto, 'coverImageUrl' | 'coverImageAlt' | 'coverImageBase'> {
  const image = cat.images?.[0];
  return {
    coverImageUrl: image?.imageUrl ?? null,
    coverImageAlt: image?.altText ?? null,
    coverImageBase: image?.imageBase ?? null,
  };
}

export function toUrgentCatDto(cat: Cat): DashboardUrgentCatDto {
  return { id: cat.id, name: cat.name, status: cat.status, ...cover(cat) };
}

export function toFeaturedCatDto(cat: Cat): DashboardFeaturedCatDto {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    status: cat.status,
    isUrgent: cat.isUrgent,
    ...cover(cat),
  };
}

export function toDashboardAdoptionRequestDto(
  request: AdoptionRequest,
): DashboardAdoptionRequestDto {
  return {
    id: request.id,
    referenceNumber: request.referenceNumber,
    catName: request.cat.name,
    applicantName: fullName(request.firstName, request.lastName),
    createdAt: request.createdAt,
  };
}

export function toDashboardContactRequestDto(
  request: ContactRequest,
): DashboardContactRequestDto {
  return {
    id: request.id,
    referenceNumber: request.referenceNumber,
    senderName: fullName(request.firstName, request.lastName),
    subject: request.subject,
    createdAt: request.createdAt,
  };
}
