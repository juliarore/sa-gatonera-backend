import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CookieOptions, Response } from 'express';
import {
  AUTH_COOKIE_NAME,
  AUTH_COOKIE_PATH,
} from '../../common/constants/auth.constants';
import {
  LOGIN_RATE_LIMIT,
  PASSWORD_CHANGE_RATE_LIMIT,
} from '../../common/constants/rate-limit.constants';
import type { EnvironmentVariables } from '../../common/config/env.validation';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { parseDurationToSeconds } from '../../common/utils/duration';
import { ALL_USER_ROLES } from '../users/enums/user-role.enum';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { AuthUserDto } from './dto/auth-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { ProfileDto } from './dto/profile.dto';
import { UpdateNameDto } from './dto/update-name.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly cookieOptions: CookieOptions;
  private readonly maxAgeMs: number;

  constructor(
    private readonly authService: AuthService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.cookieOptions = {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.get('NODE_ENV', { infer: true }) === 'production',
      path: AUTH_COOKIE_PATH,
    };
    this.maxAgeMs =
      (parseDurationToSeconds(config.get('JWT_EXPIRES_IN', { infer: true })) ??
        0) * 1000;
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @RateLimit(LOGIN_RATE_LIMIT)
  @ApiOperation({ summary: 'Logs in and sets the session cookie' })
  @ApiOkResponse({ type: AuthUserDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthUserDto> {
    const { user, token } = await this.authService.login(dto);
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...this.cookieOptions,
      maxAge: this.maxAgeMs,
    });
    return user;
  }

  @Post('logout')
  @Public()
  @HttpCode(204)
  @ApiOperation({ summary: 'Clears the session cookie' })
  @ApiNoContentResponse()
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(AUTH_COOKIE_NAME, this.cookieOptions);
  }

  @Get('me')
  @Roles(...ALL_USER_ROLES)
  @ApiOperation({ summary: 'Returns the authenticated user profile' })
  @ApiOkResponse({ type: ProfileDto })
  me(@CurrentUser() user: User): ProfileDto {
    return this.authService.toProfile(user);
  }

  @Patch('me/name')
  @Roles(...ALL_USER_ROLES)
  @ApiOperation({ summary: 'Updates the name of the authenticated user' })
  @ApiOkResponse({ type: ProfileDto })
  @ApiBadRequestResponse({ description: 'Invalid body' })
  updateName(
    @CurrentUser() user: User,
    @Body() dto: UpdateNameDto,
  ): Promise<ProfileDto> {
    return this.authService.updateName(user, dto.name);
  }

  @Put('me/password')
  @Roles(...ALL_USER_ROLES)
  @HttpCode(204)
  @RateLimit(PASSWORD_CHANGE_RATE_LIMIT)
  @ApiOperation({ summary: 'Changes the password of the authenticated user' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({
    description:
      'Invalid body, wrong current password (INVALID_CURRENT_PASSWORD) or unchanged password (PASSWORD_UNCHANGED)',
  })
  async changePassword(
    @CurrentUser() user: User,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.authService.changePassword(user, dto);
  }
}
