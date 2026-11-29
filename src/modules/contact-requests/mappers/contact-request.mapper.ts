import { fullName } from '../../../common/utils/full-name';
import { MESSAGE_EXCERPT_LENGTH } from '../constants/contact-request.constants';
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
  message,
  createdAt,
}: ContactRequest): AdminContactRequestListItemDto {
  return {
    id,
    referenceNumber,
    senderName: fullName(firstName, lastName),
    email,
    subject,
    status,
    messageExcerpt: message.slice(0, MESSAGE_EXCERPT_LENGTH),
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
