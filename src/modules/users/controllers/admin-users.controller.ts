import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { AdminUserDto } from '../dto/admin-user.dto';
import { CreateUserDto } from '../dto/create-user.dto';
import { ResetUserPasswordDto } from '../dto/reset-user-password.dto';
import { UpdateUserStatusDto } from '../dto/update-user-status.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { User } from '../entities/user.entity';
import { UserRole } from '../enums/user-role.enum';
import { toAdminUserDto } from '../mappers/admin-user.mapper';
import { UsersService } from '../users.service';

@ApiTags('admin-users')
@Roles(UserRole.Admin)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'All users, ordered by name' })
  @ApiOkResponse({ type: [AdminUserDto] })
  async findAll(): Promise<AdminUserDto[]> {
    return (await this.usersService.findAllForAdmin()).map(toAdminUserDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'User details' })
  @ApiOkResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({ description: 'Invalid id' })
  @ApiNotFoundResponse({ description: 'No user exists with this id' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AdminUserDto> {
    return toAdminUserDto(await this.usersService.findOneForAdmin(id));
  }

  @Post()
  @ApiOperation({
    summary: 'Creates a user with a password set by the admin',
  })
  @ApiCreatedResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  @ApiConflictResponse({
    description: 'The email is already in use (code EMAIL_TAKEN)',
  })
  async create(@Body() dto: CreateUserDto): Promise<AdminUserDto> {
    return toAdminUserDto(await this.usersService.createForAdmin(dto));
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Partially updates name, email and/or role. Admins cannot change their own role',
  })
  @ApiOkResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({
    description:
      'Invalid id or body, or an admin changing their own role (code CANNOT_CHANGE_OWN_ROLE)',
  })
  @ApiNotFoundResponse({ description: 'No user exists with this id' })
  @ApiConflictResponse({
    description:
      'Business rule errors include a code: EMAIL_TAKEN, LAST_ACTIVE_ADMIN',
  })
  async update(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<AdminUserDto> {
    return toAdminUserDto(
      await this.usersService.updateForAdmin(actor, id, dto),
    );
  }

  @Patch(':id/status')
  @ApiOperation({
    summary:
      'Deactivates or reactivates an account. Admins cannot deactivate themselves',
  })
  @ApiOkResponse({ type: AdminUserDto })
  @ApiBadRequestResponse({
    description:
      'Invalid id or body, or an admin deactivating themselves (code CANNOT_DEACTIVATE_SELF)',
  })
  @ApiNotFoundResponse({ description: 'No user exists with this id' })
  @ApiConflictResponse({
    description:
      'The last active admin cannot be deactivated (code LAST_ACTIVE_ADMIN)',
  })
  async setStatus(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<AdminUserDto> {
    return toAdminUserDto(
      await this.usersService.setStatusForAdmin(actor, id, dto.isActive),
    );
  }

  @Put(':id/password')
  @HttpCode(204)
  @ApiOperation({
    summary:
      'Sets a new password for another user. Admins must use their profile for their own password',
  })
  @ApiNoContentResponse({ description: 'Password updated' })
  @ApiBadRequestResponse({
    description:
      'Invalid id or body, or the admin targeting themselves (code CANNOT_RESET_OWN_PASSWORD)',
  })
  @ApiNotFoundResponse({ description: 'No user exists with this id' })
  resetPassword(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetUserPasswordDto,
  ): Promise<void> {
    return this.usersService.resetPasswordForAdmin(actor, id, dto.password);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary:
      'Permanently deletes a deactivated account. Admins cannot delete themselves',
  })
  @ApiNoContentResponse({ description: 'User deleted' })
  @ApiBadRequestResponse({
    description:
      'Invalid id, or an admin deleting themselves (code CANNOT_DELETE_SELF)',
  })
  @ApiNotFoundResponse({ description: 'No user exists with this id' })
  @ApiConflictResponse({
    description:
      'Business rule errors include a code: USER_STILL_ACTIVE, LAST_ACTIVE_ADMIN, USER_IN_USE',
  })
  remove(
    @CurrentUser() actor: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.usersService.deleteForAdmin(actor, id);
  }
}
