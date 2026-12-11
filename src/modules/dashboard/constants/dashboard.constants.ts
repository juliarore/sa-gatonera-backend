import { ALL_USER_ROLES, UserRole } from '../../users/enums/user-role.enum';

export const DASHBOARD_LIST_LIMIT = 5;
export const DASHBOARD_SECTION_ROLES = {
  catCounts: ALL_USER_ROLES,
  cats: [UserRole.Admin, UserRole.CatManager],
  adoptionRequests: [UserRole.Admin, UserRole.RequestManager],
  contactRequests: [UserRole.Admin, UserRole.RequestManager],
} as const satisfies Record<string, readonly UserRole[]>;

export type DashboardSection = keyof typeof DASHBOARD_SECTION_ROLES;
