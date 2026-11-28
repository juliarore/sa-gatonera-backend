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

@ApiTags('public contact requests')
@Controller('contact-requests')
export class PublicContactRequestsController {
  constructor(
    private readonly contactRequestsService: ContactRequestsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Submits a message from the contact form' })
  @ApiCreatedResponse({ type: ContactRequestReceiptDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  create(
    @Body() dto: CreateContactRequestDto,
  ): Promise<ContactRequestReceiptDto> {
    return this.contactRequestsService.create(dto);
  }
}
