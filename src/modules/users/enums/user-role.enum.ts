export enum UserRole {
  Admin = 'admin',
  CatManager = 'cat_manager',
  RequestManager = 'request_manager',
  ContentManager = 'content_manager',
}

export const ALL_USER_ROLES = Object.values(UserRole);
