import { AdminPageDto } from '../dto/admin-page.dto';
import { AdminPageQueryDto } from '../dto/admin-page-query.dto';

export function toAdminPage<T>(
  items: T[],
  total: number,
  { page, limit }: AdminPageQueryDto,
): AdminPageDto & { items: T[] } {
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}
