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
import { AdoptionRequestsService } from '../adoption-requests.service';
import { AdoptionRequestCatOptionDto } from '../dto/admin/adoption-request-cat-option.dto';
import { AdminAdoptionRequestDetailDto } from '../dto/admin/admin-adoption-request-detail.dto';
import { AdminAdoptionRequestsPageDto } from '../dto/admin/admin-adoption-requests-page.dto';
import { AdminAdoptionRequestsQueryDto } from '../dto/admin/admin-adoption-requests-query.dto';
import { UpdateAdoptionRequestDto } from '../dto/admin/update-adoption-request.dto';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';

@ApiTags('admin-adoption-requests')
@Roles(UserRole.Admin, UserRole.RequestManager)
@Controller('admin/adoption-requests')
export class AdminAdoptionRequestsController {
  constructor(
    private readonly adoptionRequestsService: AdoptionRequestsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Paginated list of adoption requests for the back office, with search and filters',
  })
  @ApiOkResponse({ type: AdminAdoptionRequestsPageDto })
  findAll(
    @Query() query: AdminAdoptionRequestsQueryDto,
  ): Promise<AdminAdoptionRequestsPageDto> {
    return this.adoptionRequestsService.findForAdmin(query);
  }

  @Get('cats')
  @ApiOperation({
    summary:
      'Cats with at least one adoption request, ordered by name, for the list filter',
  })
  @ApiOkResponse({ type: [AdoptionRequestCatOptionDto] })
  findCats(): Promise<AdoptionRequestCatOptionDto[]> {
    return this.adoptionRequestsService.findCatsWithRequests();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Adoption request details for the back office' })
  @ApiOkResponse({ type: AdminAdoptionRequestDetailDto })
  @ApiBadRequestResponse({ description: 'Invalid id' })
  @ApiNotFoundResponse({
    description: 'No adoption request exists with this id',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminAdoptionRequestDetailDto> {
    return this.adoptionRequestsService.findOneForAdmin(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Updates the status and internal notes of an adoption request',
  })
  @ApiOkResponse({ type: AdminAdoptionRequestDetailDto })
  @ApiBadRequestResponse({ description: 'Invalid id or body' })
  @ApiNotFoundResponse({
    description: 'No adoption request exists with this id',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdoptionRequestDto,
  ): Promise<AdminAdoptionRequestDetailDto> {
    return this.adoptionRequestsService.updateForAdmin(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Deletes an adoption request' })
  @ApiNoContentResponse({ description: 'Adoption request deleted' })
  @ApiBadRequestResponse({ description: 'Invalid id' })
  @ApiNotFoundResponse({
    description: 'No adoption request exists with this id',
  })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.adoptionRequestsService.deleteForAdmin(id);
  }
}
