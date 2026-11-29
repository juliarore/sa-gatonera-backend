import { parseDurationToSeconds } from '../utils/duration';

export const JWT_SECRET_MIN_LENGTH = 32;
export const DEFAULT_JWT_EXPIRES_IN = '8h';

export interface EnvironmentVariables {
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  NODE_ENV?: string;
  TRUST_PROXY?: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> & EnvironmentVariables {
  const secret = config.JWT_SECRET;
  if (typeof secret !== 'string' || secret.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(
      `JWT_SECRET environment variable is required and must be at least ${JWT_SECRET_MIN_LENGTH} characters long`,
    );
  }
  const expiresIn =
    typeof config.JWT_EXPIRES_IN === 'string' && config.JWT_EXPIRES_IN.trim()
      ? config.JWT_EXPIRES_IN.trim()
      : DEFAULT_JWT_EXPIRES_IN;
  if (parseDurationToSeconds(expiresIn) === null) {
    throw new Error(
      'JWT_EXPIRES_IN must be a positive integer optionally followed by s, m, h or d (e.g. 8h)',
    );
  }
  return { ...config, JWT_SECRET: secret, JWT_EXPIRES_IN: expiresIn };
}
