export function parseTrustProxy(
  value: string | undefined,
): boolean | number | string {
  const normalized = value?.trim();
  if (!normalized || normalized === 'false') return false;
  if (normalized === 'true') return true;
  if (/^\d+$/.test(normalized)) return Number(normalized);
  return normalized;
}
