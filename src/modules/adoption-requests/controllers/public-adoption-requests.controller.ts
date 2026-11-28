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

@ApiTags('public adoption requests')
@Controller('adoption-requests')
export class PublicAdoptionRequestsController {
  constructor(
    private readonly adoptionRequestsService: AdoptionRequestsService,
  ) {}

  @Post()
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
