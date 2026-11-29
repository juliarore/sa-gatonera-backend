import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ContactRequestsService } from '../contact-requests.service';
import { AdminContactRequestDetailDto } from '../dto/admin/admin-contact-request-detail.dto';
import { AdminContactRequestsPageDto } from '../dto/admin/admin-contact-requests-page.dto';
import { AdminContactRequestsQueryDto } from '../dto/admin/admin-contact-requests-query.dto';
import { UpdateContactRequestDto } from '../dto/admin/update-contact-request.dto';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';

@ApiTags('admin-contact-requests')
@Roles(UserRole.Admin, UserRole.RequestManager)
@Controller('admin/contact-requests')
export class AdminContactRequestsController {
  constructor(
    private readonly contactRequestsService: ContactRequestsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Paginated list of contact requests for the back office, with search and filters',
  })
  @ApiOkResponse({ type: AdminContactRequestsPageDto })
  findAll(
    @Query() query: AdminContactRequestsQueryDto,
  ): Promise<AdminContactRequestsPageDto> {
    return this.contactRequestsService.findForAdmin(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Contact request details for the back office' })
  @ApiOkResponse({ type: AdminContactRequestDetailDto })
  @ApiBadRequestResponse({ description: 'Invalid id' })
  @ApiNotFoundResponse({
    description: 'No contact request exists with this id',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminContactRequestDetailDto> {
    return this.contactRequestsService.findOneForAdmin(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Updates the status and internal notes of a contact request',
  })
  @ApiOkResponse({ type: AdminContactRequestDetailDto })
  @ApiBadRequestResponse({ description: 'Invalid id or body' })
  @ApiNotFoundResponse({
    description: 'No contact request exists with this id',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactRequestDto,
  ): Promise<AdminContactRequestDetailDto> {
    return this.contactRequestsService.updateForAdmin(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Deletes a contact request' })
  @ApiNoContentResponse({ description: 'Contact request deleted' })
  @ApiBadRequestResponse({ description: 'Invalid id' })
  @ApiNotFoundResponse({
    description: 'No contact request exists with this id',
  })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.contactRequestsService.deleteForAdmin(id);
  }
}
