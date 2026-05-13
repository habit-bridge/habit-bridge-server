import { Prisma } from '@prisma/client';

export type DonationAggRow = {
  userId: string;
  total: Prisma.Decimal;
};

/**
 * 금액 내림차순, 동률이면 userId 오름차순(결정적).
 * 상위 `limit`명에 대해 rank는 1..n (동순이어도 순위는 연속 번호).
 */
export function rankDonationsByTotal(
  rows: DonationAggRow[],
  limit: number,
): { rank: number; userId: string; total: Prisma.Decimal }[] {
  const sorted = [...rows].sort((a, b) => {
    const cmp = b.total.cmp(a.total);
    if (cmp !== 0) return cmp;
    return a.userId.localeCompare(b.userId);
  });
  const sliced = sorted.slice(0, limit);
  return sliced.map((r, i) => ({
    rank: i + 1,
    userId: r.userId,
    total: r.total,
  }));
}

export type SuccessAggRow = { userId: string; count: number };

export function rankSuccessByCount(
  rows: SuccessAggRow[],
  limit: number,
): { rank: number; userId: string; count: number }[] {
  const sorted = [...rows].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.userId.localeCompare(b.userId);
  });
  const sliced = sorted.slice(0, limit);
  return sliced.map((r, i) => ({
    rank: i + 1,
    userId: r.userId,
    count: r.count,
  }));
}
