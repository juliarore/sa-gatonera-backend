import { SortDirection } from '../enums/sort-direction.enum';
import { resolveSortOrder } from './sort-order';

describe('resolveSortOrder', () => {
  it.each([
    ['ASC', SortDirection.ASC, 'ASC', 'ASC'],
    ['DESC', SortDirection.ASC, 'DESC', 'ASC'],
    ['ASC', SortDirection.DESC, 'DESC', 'DESC'],
    ['DESC', SortDirection.DESC, 'ASC', 'DESC'],
  ] as const)(
    'resolves a %s column sorted %s',
    (ascOrder, direction, order, tieOrder) => {
      expect(resolveSortOrder(ascOrder, direction)).toEqual({
        order,
        tieOrder,
      });
    },
  );
});
