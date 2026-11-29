import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdminPageQueryDto } from '../../../../common/dto/admin-page-query.dto';
import { SortDirection } from '../../../../common/enums/sort-direction.enum';
import { SEARCH_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import { Trim } from '../../../../common/validators/text.validators';
import {
  ContactRequestStatus,
  AdminContactRequestsSort,
  ContactSubject,
} from '../../enums';

export class AdminContactRequestsQueryDto extends AdminPageQueryDto {
  @ApiPropertyOptional({
    maxLength: SEARCH_MAX_LENGTH,
    description:
      'Search by reference number, sender full name or email (partial, case-insensitive)',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;

  @ApiPropertyOptional({ enum: ContactRequestStatus })
  @IsOptional()
  @IsEnum(ContactRequestStatus)
  status?: ContactRequestStatus;

  @ApiPropertyOptional({ enum: ContactSubject })
  @IsOptional()
  @IsEnum(ContactSubject)
  subject?: ContactSubject;

  @ApiPropertyOptional({
    enum: AdminContactRequestsSort,
    default: AdminContactRequestsSort.CREATED_AT,
    description:
      'reference: reference number, createdAt: submission date, name: sender full name, status: pending, in_progress, closed when asc, subject: alphabetical',
  })
  @IsOptional()
  @IsEnum(AdminContactRequestsSort)
  sort: AdminContactRequestsSort = AdminContactRequestsSort.CREATED_AT;

  @ApiPropertyOptional({
    enum: SortDirection,
    description:
      'Defaults to the natural direction of the sort: desc for createdAt, asc for the rest',
  })
  @IsOptional()
  @IsEnum(SortDirection)
  dir?: SortDirection;
}
