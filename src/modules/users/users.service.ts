import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { coded } from '../../common/errors/coded-exception';
import { normalizeEmail } from '../../common/utils/normalize-email';
import { hashPassword } from '../auth/utils/password-hash';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { UserErrorCode } from './enums/user-error-code.enum';
import { UserRole } from './enums/user-role.enum';
import {
  FOREIGN_KEY_VIOLATION,
  isDatabaseError,
  UNIQUE_VIOLATION,
} from './utils/database-error';

interface LockedTarget {
  users: Repository<User>;
  target: User;
  activeAdmins: number;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: normalizeEmail(email) })
      .getOne();
  }

  findByIdWithPassword(id: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id })
      .getOne();
  }

  async updateName(id: string, name: string): Promise<void> {
    await this.usersRepository.update(id, { name });
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.usersRepository.update(id, { passwordHash });
  }

  async recordLogin(id: string): Promise<void> {
    await this.usersRepository.update(id, { lastLoginAt: new Date() });
  }

  findAllForAdmin(): Promise<User[]> {
    return this.usersRepository
      .createQueryBuilder('user')
      .orderBy('LOWER(user.name)', 'ASC')
      .addOrderBy('user.id', 'ASC')
      .getMany();
  }

  async findOneForAdmin(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw this.notFound(id);
    }
    return user;
  }

  async createForAdmin(dto: CreateUserDto): Promise<User> {
    await this.assertEmailAvailable(dto.email);
    const user = this.usersRepository.create({
      email: dto.email,
      name: dto.name,
      role: dto.role,
      passwordHash: await hashPassword(dto.password),
    });
    return this.saveUnique(this.usersRepository, user);
  }

  updateForAdmin(actor: User, id: string, dto: UpdateUserDto): Promise<User> {
    return this.withLockedTarget(
      id,
      async ({ users, target, activeAdmins }) => {
        if (dto.role !== undefined && dto.role !== target.role) {
          this.assertNotSelf(
            actor,
            target.id,
            UserErrorCode.CANNOT_CHANGE_OWN_ROLE,
            'You cannot change your own role',
          );
          this.assertNotLastActiveAdmin(target, activeAdmins);
        }
        if (dto.email !== undefined && dto.email !== target.email) {
          await this.assertEmailAvailable(dto.email, users, target.id);
        }
        return this.saveUnique(users, Object.assign(target, dto));
      },
    );
  }

  setStatusForAdmin(actor: User, id: string, isActive: boolean): Promise<User> {
    return this.withLockedTarget(id, ({ users, target, activeAdmins }) => {
      if (!isActive) {
        this.assertNotSelf(
          actor,
          target.id,
          UserErrorCode.CANNOT_DEACTIVATE_SELF,
          'You cannot deactivate your own account',
        );
        this.assertNotLastActiveAdmin(target, activeAdmins);
      }
      return users.save(Object.assign(target, { isActive }));
    });
  }

  async resetPasswordForAdmin(
    actor: User,
    id: string,
    password: string,
  ): Promise<void> {
    this.assertNotSelf(
      actor,
      id,
      UserErrorCode.CANNOT_RESET_OWN_PASSWORD,
      'Use your profile to change your own password',
    );
    const passwordHash = await hashPassword(password);
    const { affected } = await this.usersRepository.update(id, {
      passwordHash,
    });
    if (!affected) {
      throw this.notFound(id);
    }
  }

  async deleteForAdmin(actor: User, id: string): Promise<void> {
    this.assertNotSelf(
      actor,
      id,
      UserErrorCode.CANNOT_DELETE_SELF,
      'You cannot delete your own account',
    );
    await this.withLockedTarget(id, async ({ users, target, activeAdmins }) => {
      this.assertNotLastActiveAdmin(target, activeAdmins);
      if (target.isActive) {
        throw coded(
          ConflictException,
          'Only deactivated accounts can be deleted',
          UserErrorCode.USER_STILL_ACTIVE,
        );
      }
      try {
        await users.delete(target.id);
      } catch (error) {
        if (isDatabaseError(error, FOREIGN_KEY_VIOLATION)) {
          throw coded(
            ConflictException,
            'The user is referenced by other records and cannot be deleted. Deactivate the account instead.',
            UserErrorCode.USER_IN_USE,
          );
        }
        throw error;
      }
    });
  }

  private withLockedTarget<T>(
    id: string,
    work: (locked: LockedTarget) => Promise<T> | T,
  ): Promise<T> {
    return this.usersRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const admins = await users.find({
        select: { id: true },
        where: { role: UserRole.Admin, isActive: true },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const target = await users.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!target) {
        throw this.notFound(id);
      }
      return work({ users, target, activeAdmins: admins.length });
    });
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`User ${id} not found`);
  }

  private assertNotSelf(
    actor: User,
    id: string,
    code: UserErrorCode,
    message: string,
  ): void {
    if (id.toLowerCase() === actor.id) {
      throw coded(BadRequestException, message, code);
    }
  }

  private assertNotLastActiveAdmin(target: User, activeAdmins: number): void {
    if (
      target.isActive &&
      target.role === UserRole.Admin &&
      activeAdmins <= 1
    ) {
      throw coded(
        ConflictException,
        'The system must keep at least one active admin',
        UserErrorCode.LAST_ACTIVE_ADMIN,
      );
    }
  }

  private async assertEmailAvailable(
    email: string,
    users: Repository<User> = this.usersRepository,
    exceptId?: string,
  ): Promise<void> {
    const taken = await users.existsBy(
      exceptId ? { email, id: Not(exceptId) } : { email },
    );
    if (taken) {
      throw this.emailTaken();
    }
  }

  private async saveUnique(users: Repository<User>, user: User): Promise<User> {
    try {
      return await users.save(user);
    } catch (error) {
      throw isDatabaseError(error, UNIQUE_VIOLATION)
        ? this.emailTaken()
        : error;
    }
  }

  private emailTaken() {
    return coded(
      ConflictException,
      'A user with this email already exists',
      UserErrorCode.EMAIL_TAKEN,
    );
  }
}
