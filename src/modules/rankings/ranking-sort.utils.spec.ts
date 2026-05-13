import { Prisma } from '@prisma/client';
import {
  rankDonationsByTotal,
  rankSuccessByCount,
  type DonationAggRow,
  type SuccessAggRow,
} from './ranking-sort.utils';

describe('ranking-sort.utils', () => {
  const d = (s: string) => new Prisma.Decimal(s);

  it('rankDonationsByTotal sorts by amount then userId', () => {
    const rows: DonationAggRow[] = [
      { userId: 'b', total: d('10') },
      { userId: 'a', total: d('10') },
      { userId: 'c', total: d('20') },
    ];
    const r = rankDonationsByTotal(rows, 10);
    expect(r.map((x) => x.userId)).toEqual(['c', 'a', 'b']);
    expect(r[0].rank).toBe(1);
  });

  it('rankDonationsByTotal respects limit', () => {
    const rows: DonationAggRow[] = [
      { userId: 'a', total: d('1') },
      { userId: 'b', total: d('2') },
      { userId: 'c', total: d('3') },
    ];
    expect(rankDonationsByTotal(rows, 2)).toHaveLength(2);
  });

  it('rankSuccessByCount sorts by count then userId', () => {
    const rows: SuccessAggRow[] = [
      { userId: 'b', count: 5 },
      { userId: 'a', count: 5 },
      { userId: 'c', count: 10 },
    ];
    const r = rankSuccessByCount(rows, 10);
    expect(r.map((x) => x.userId)).toEqual(['c', 'a', 'b']);
  });
});
