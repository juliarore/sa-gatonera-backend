import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import dataSource from '../data-source';
import { hashPassword } from '../../modules/auth/utils/password-hash';
import { CreateUserDto } from '../../modules/users/dto/create-user.dto';
import { User } from '../../modules/users/entities/user.entity';
import { UserRole } from '../../modules/users/enums/user-role.enum';

const USAGE = `Usage: npm run user:create -- --email <email> --name <name> --role <${Object.values(UserRole).join('|')}>`;

function promptHidden(question: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error('Password prompt requires an interactive terminal');
  }
  let muted = false;
  const output = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      if (!muted) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

async function createUser() {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      name: { type: 'string' },
      role: { type: 'string' },
    },
  });
  if (!values.email || !values.name || !values.role) {
    throw new Error(USAGE);
  }

  const password = await promptHidden('Password: ');
  const confirmation = await promptHidden('Confirm password: ');
  if (password !== confirmation) {
    throw new Error('Passwords do not match');
  }

  const dto = plainToInstance(CreateUserDto, { ...values, password });
  const errors = await validate(dto, { forbidUnknownValues: true });
  if (errors.length) {
    const messages = errors.flatMap((error) =>
      Object.values(error.constraints ?? {}),
    );
    throw new Error(`Invalid input:\n- ${messages.join('\n- ')}`);
  }

  await dataSource.initialize();
  try {
    const repository = dataSource.getRepository(User);
    if (await repository.existsBy({ email: dto.email })) {
      throw new Error(`A user with email ${dto.email} already exists`);
    }
    const user = await repository.save(
      repository.create({
        email: dto.email,
        name: dto.name,
        role: dto.role,
        passwordHash: await hashPassword(dto.password),
        isActive: true,
      }),
    );
    console.log(`User ${user.email} created with role ${user.role}`);
  } finally {
    await dataSource.destroy();
  }
}

createUser().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
