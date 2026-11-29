import type { Request } from 'express';
import type { User } from '../../modules/users/entities/user.entity';

export type AuthenticatedRequest = Request & { user?: User };
