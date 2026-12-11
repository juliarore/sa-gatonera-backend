const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export const LOGIN_RATE_LIMIT = { limit: 5, ttl: MINUTE_MS };
export const PASSWORD_CHANGE_RATE_LIMIT = { limit: 5, ttl: MINUTE_MS };
export const PUBLIC_FORM_RATE_LIMIT = { limit: 10, ttl: HOUR_MS };
export const RECOMMENDATIONS_RATE_LIMIT = { limit: 30, ttl: MINUTE_MS };
export const RATE_LIMIT_ERROR_MESSAGE =
  'Too many requests, please try again later';
