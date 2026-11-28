import { SortDirection } from '../enums/sort-direction.enum';
import { SortOrder } from '../types/sort-order.type';

export function resolveSortOrder(
  ascOrder: SortOrder,
  direction: SortDirection,
): { order: SortOrder; tieOrder: SortOrder } {
  const reverse = direction === SortDirection.DESC;
  return {
    order: reverse ? (ascOrder === 'ASC' ? 'DESC' : 'ASC') : ascOrder,
    tieOrder: reverse ? 'DESC' : 'ASC',
  };
}
