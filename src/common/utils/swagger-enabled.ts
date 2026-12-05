export function isSwaggerEnabled(
  value: string | undefined,
  nodeEnv: string | undefined,
): boolean {
  const normalized = value?.trim();
  if (!normalized) return nodeEnv !== 'production';
  return normalized === 'true';
}
