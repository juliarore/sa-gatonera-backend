import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { coded } from '../../common/errors/coded-exception';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthUserDto } from './dto/auth-user.dto';
import { LoginDto } from './dto/login.dto';
import { AuthErrorCode } from './enums/auth-error-code.enum';
import { JwtPayload } from './types/jwt-payload.type';
import { hashPassword, verifyPassword } from './utils/password-hash';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{ user: AuthUserDto; token: string }> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    const passwordMatches = await verifyPassword(
      dto.password,
      user?.passwordHash ?? (await this.getDummyHash()),
    );
    if (!user || !user.isActive || !passwordMatches) {
      throw coded(
        UnauthorizedException,
        'Invalid email or password',
        AuthErrorCode.InvalidCredentials,
      );
    }
    await this.usersService.recordLogin(user.id);
    const payload: JwtPayload = { sub: user.id, role: user.role };
    const token = await this.jwtService.signAsync(payload);
    return { user: this.toAuthUser(user), token };
  }

  async authenticate(token: string): Promise<User> {
    const payload = await this.jwtService
      .verifyAsync<JwtPayload>(token)
      .catch(() => null);
    const user = payload?.sub
      ? await this.usersService.findById(payload.sub)
      : null;
    if (!user || !user.isActive) {
      throw coded(
        UnauthorizedException,
        'Authentication required',
        AuthErrorCode.Unauthenticated,
      );
    }
    return user;
  }

  toAuthUser(user: User): AuthUserDto {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= hashPassword('dummy-password-for-timing');
    return this.dummyHash;
  }
}
