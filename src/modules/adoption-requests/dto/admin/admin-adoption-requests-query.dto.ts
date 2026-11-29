import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { AdminPageQueryDto } from '../../../../common/dto/admin-page-query.dto';
import { SortDirection } from '../../../../common/enums/sort-direction.enum';
import { SEARCH_MAX_LENGTH } from '../../../../common/constants/request-validation.constants';
import { Trim } from '../../../../common/validators/text.validators';
import { AdoptionRequestStatus, AdminAdoptionRequestsSort } from '../../enums';

export class AdminAdoptionRequestsQueryDto extends AdminPageQueryDto {
  @ApiPropertyOptional({
    maxLength: SEARCH_MAX_LENGTH,
    description:
      'Search by applicant full name, email, reference number or cat name (partial, case-insensitive)',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;

  @ApiPropertyOptional({ enum: AdoptionRequestStatus })
  @IsOptional()
  @IsEnum(AdoptionRequestStatus)
  status?: AdoptionRequestStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  catId?: string;

  @ApiPropertyOptional({
    enum: AdminAdoptionRequestsSort,
    default: AdminAdoptionRequestsSort.CREATED_AT,
    description:
      'createdAt: submission date, name: applicant full name, status: pending, in_progress, accepted, rejected, closed when asc, catName: cat name, reference: reference number in numeric order',
  })
  @IsOptional()
  @IsEnum(AdminAdoptionRequestsSort)
  sort: AdminAdoptionRequestsSort = AdminAdoptionRequestsSort.CREATED_AT;

  @ApiPropertyOptional({
    enum: SortDirection,
    description:
      'Defaults to the natural direction of the sort: desc for createdAt, asc for the rest',
  })
  @IsOptional()
  @IsEnum(SortDirection)
  dir?: SortDirection;
}
