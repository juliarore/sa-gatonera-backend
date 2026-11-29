import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ContactRequestsService } from '../contact-requests.service';
import { ContactRequestReceiptDto } from '../dto/public/contact-request-receipt.dto';
import { CreateContactRequestDto } from '../dto/public/create-contact-request.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { RateLimit } from '../../../common/decorators/rate-limit.decorator';
import { PUBLIC_FORM_RATE_LIMIT } from '../../../common/constants/rate-limit.constants';

@ApiTags('public contact requests')
@Public()
@Controller('contact-requests')
export class PublicContactRequestsController {
  constructor(
    private readonly contactRequestsService: ContactRequestsService,
  ) {}

  @Post()
  @RateLimit(PUBLIC_FORM_RATE_LIMIT)
  @ApiOperation({ summary: 'Submits a message from the contact form' })
  @ApiCreatedResponse({ type: ContactRequestReceiptDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  create(
    @Body() dto: CreateContactRequestDto,
  ): Promise<ContactRequestReceiptDto> {
    return this.contactRequestsService.create(dto);
  }
}
