import { Brackets, SelectQueryBuilder } from 'typeorm';
import { applyRequestSearch, referenceSortExpression } from './request-search';

describe('request search', () => {
  const qbMock = () => {
    const andWhere = jest.fn();
    return {
      andWhere,
      qb: { andWhere } as unknown as SelectQueryBuilder<object>,
    };
  };

  it('does nothing without search text', () => {
    const { qb, andWhere } = qbMock();
    applyRequestSearch(qb, 'request', undefined);
    expect(andWhere).not.toHaveBeenCalled();
  });

  it('searches reference, full name and email with escaped text', () => {
    const { qb, andWhere } = qbMock();
    applyRequestSearch(qb, 'request', '50%_off');
    const [brackets, params] = andWhere.mock.calls[0] as [Brackets, object];
    expect(params).toEqual({ search: '%50\\%\\_off%' });
    const conditions: string[] = [];
    const builder = {
      where: (condition: string) => (conditions.push(condition), builder),
      orWhere: (condition: string) => (conditions.push(condition), builder),
    };
    brackets.whereFactory(builder as never);
    expect(conditions).toEqual([
      "concat_ws(' ', request.firstName, request.lastName) ILIKE :search",
      'request.email ILIKE :search',
      'request.referenceNumber ILIKE :search',
    ]);
  });

  it('sorts references by their numeric part', () => {
    expect(referenceSortExpression('request')).toBe(
      "CAST(split_part(request.referenceNumber, '-', 2) AS integer)",
    );
    const numericPart = (reference: string) => Number(reference.split('-')[1]);
    const sorted = ['AD-10000', 'AD-9999', 'CT-0002'].sort(
      (a, b) => numericPart(a) - numericPart(b),
    );
    expect(sorted).toEqual(['CT-0002', 'AD-9999', 'AD-10000']);
  });
});
