import { fullName } from '../../../common/utils/full-name';
import { AdminContactRequestDetailDto } from '../dto/admin/admin-contact-request-detail.dto';
import { AdminContactRequestListItemDto } from '../dto/admin/admin-contact-requests-page.dto';
import { ContactRequest } from '../entities/contact-request.entity';

export function toAdminContactRequestListItemDto({
  id,
  referenceNumber,
  firstName,
  lastName,
  email,
  subject,
  status,
  createdAt,
}: ContactRequest): AdminContactRequestListItemDto {
  return {
    id,
    referenceNumber,
    senderName: fullName(firstName, lastName),
    email,
    subject,
    status,
    createdAt,
  };
}

export function toAdminContactRequestDetailDto({
  id,
  referenceNumber,
  firstName,
  lastName,
  email,
  subject,
  message,
  status,
  internalNotes,
  privacyAcceptedAt,
  createdAt,
  updatedAt,
}: ContactRequest): AdminContactRequestDetailDto {
  return {
    id,
    referenceNumber,
    firstName,
    lastName,
    email,
    subject,
    message,
    status,
    internalNotes,
    privacyAcceptedAt,
    createdAt,
    updatedAt,
  };
}
