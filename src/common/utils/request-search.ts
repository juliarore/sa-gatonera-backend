import { Brackets, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { escapeLike } from './escape-like';

export function fullNameExpression(alias: string): string {
  return `concat_ws(' ', ${alias}.firstName, ${alias}.lastName)`;
}

export function fullNameSortExpression(alias: string): string {
  return `lower(${fullNameExpression(alias)})`;
}

export function applyRequestSearch<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  search: string | undefined,
): void {
  if (!search) {
    return;
  }
  qb.andWhere(
    new Brackets((where) => {
      where
        .where(`${fullNameExpression(alias)} ILIKE :search`)
        .orWhere(`${alias}.email ILIKE :search`)
        .orWhere(`${alias}.referenceNumber ILIKE :search`);
    }),
    { search: `%${escapeLike(search)}%` },
  );
}

export function referenceSortExpression(alias: string): string {
  return `CAST(split_part(${alias}.referenceNumber, '-', 2) AS integer)`;
}
