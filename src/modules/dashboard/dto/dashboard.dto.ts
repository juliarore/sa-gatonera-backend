import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContactSubject } from '../../contact-requests/enums';
import { CatStatus } from '../../cats/enums';
import {
  COVER_IMAGE_BASE_DESCRIPTION,
  IMAGE_BASE_EXAMPLE,
} from '../../cat-images/constants/image-docs.constants';

export class DashboardCatDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Nala' })
  name: string;

  @ApiProperty({
    nullable: true,
    type: String,
    example: '/uploads/cats/nala.jpeg',
    description: 'Relative URL of the cover image (display order 1)',
  })
  coverImageUrl: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Alternative text of the cover image',
  })
  coverImageAlt: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    example: IMAGE_BASE_EXAMPLE,
    description: COVER_IMAGE_BASE_DESCRIPTION,
  })
  coverImageBase: string | null;
}

export class DashboardUrgentCatDto extends DashboardCatDto {
  @ApiProperty({ enum: CatStatus })
  status: CatStatus;
}

export class DashboardFeaturedCatDto extends DashboardUrgentCatDto {
  @ApiProperty({ example: 'nala' })
  slug: string;

  @ApiProperty({ description: 'True if the cat is marked as urgent' })
  isUrgent: boolean;
}

export class DashboardCatCountsDto {
  @ApiProperty({ description: 'Cats with status available' })
  available: number;

  @ApiProperty({ description: 'Cats with status in_foster' })
  fostered: number;

  @ApiProperty({ description: 'Cats with status reserved' })
  reserved: number;

  @ApiProperty({ description: 'Cats with status adopted' })
  adopted: number;

  @ApiProperty({
    description: 'Cats marked as urgent whose status is not adopted',
  })
  urgent: number;
}

export class DashboardCatsDto {
  @ApiProperty({
    type: [DashboardFeaturedCatDto],
    description:
      'Cats shown on the public home page, with the same rule and order',
  })
  featuredCats: DashboardFeaturedCatDto[];

  @ApiProperty({
    type: [DashboardUrgentCatDto],
    description: 'Urgent cats not adopted, oldest entry date first',
  })
  urgentCats: DashboardUrgentCatDto[];
}

export class DashboardAdoptionRequestDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'SOL-2026-0001' })
  referenceNumber: string;

  @ApiProperty({ example: 'Nala' })
  catName: string;

  @ApiProperty({ example: 'Maria Puig' })
  applicantName: string;

  @ApiProperty()
  createdAt: Date;
}

export class DashboardAdoptionRequestsDto {
  @ApiProperty({ description: 'Adoption requests with status pending' })
  pendingCount: number;

  @ApiProperty({
    type: [DashboardAdoptionRequestDto],
    description: 'Pending adoption requests, most recent first',
  })
  recentPending: DashboardAdoptionRequestDto[];
}

export class DashboardContactRequestDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'CT-0001' })
  referenceNumber: string;

  @ApiProperty({ example: 'Maria Puig' })
  senderName: string;

  @ApiProperty({ enum: ContactSubject })
  subject: ContactSubject;

  @ApiProperty()
  createdAt: Date;
}

export class DashboardContactRequestsDto {
  @ApiProperty({ description: 'Contact requests with status pending' })
  pendingCount: number;

  @ApiProperty({
    type: [DashboardContactRequestDto],
    description: 'Pending contact requests, most recent first',
  })
  recentPending: DashboardContactRequestDto[];
}

export class DashboardDto {
  @ApiPropertyOptional({
    type: DashboardCatCountsDto,
    description:
      'Read-only cat counters. Available to every role; no other cat data is exposed with it',
  })
  catCounts?: DashboardCatCountsDto;

  @ApiPropertyOptional({
    type: DashboardCatsDto,
    description: 'Only for roles admin and cat_manager',
  })
  cats?: DashboardCatsDto;

  @ApiPropertyOptional({
    type: DashboardAdoptionRequestsDto,
    description: 'Only for roles admin and request_manager',
  })
  adoptionRequests?: DashboardAdoptionRequestsDto;

  @ApiPropertyOptional({
    type: DashboardContactRequestsDto,
    description: 'Only for roles admin and request_manager',
  })
  contactRequests?: DashboardContactRequestsDto;
}
