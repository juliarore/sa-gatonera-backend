import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdoptionRequestsService } from '../adoption-requests.service';
import { AdoptionRequestReceiptDto } from '../dto/public/adoption-request-receipt.dto';
import { CreateAdoptionRequestDto } from '../dto/public/create-adoption-request.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { RateLimit } from '../../../common/decorators/rate-limit.decorator';
import { PUBLIC_FORM_RATE_LIMIT } from '../../../common/constants/rate-limit.constants';

@ApiTags('public adoption requests')
@Public()
@Controller('adoption-requests')
export class PublicAdoptionRequestsController {
  constructor(
    private readonly adoptionRequestsService: AdoptionRequestsService,
  ) {}

  @Post()
  @RateLimit(PUBLIC_FORM_RATE_LIMIT)
  @ApiOperation({
    summary:
      'Submits an adoption request for an available cat and returns its reference number',
  })
  @ApiCreatedResponse({ type: AdoptionRequestReceiptDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  @ApiNotFoundResponse({
    description: 'No available cat exists with this slug',
  })
  create(
    @Body() dto: CreateAdoptionRequestDto,
  ): Promise<AdoptionRequestReceiptDto> {
    return this.adoptionRequestsService.create(dto);
  }
}
