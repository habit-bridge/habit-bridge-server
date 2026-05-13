import { ChallengeStatus } from '@prisma/client';

/** UTC 자정 기준 캘린더 날짜 (DB date 컬럼과 동일한 의미) */
export function utcCalendarDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * 시작일 + (주 수 × 7일) 직전 일의 자정 시각에 해당하는 **그날** UTC 종료 시각.
 * api-spec 예: start 2026-05-01, 4주 → 2026-05-29T23:59:59.999Z
 */
export function computeEndsAtUtc(
  startDateIso: string,
  durationWeeks: number,
): Date {
  const [y, m, d] = startDateIso.split('-').map(Number);
  const startUtcMs = Date.UTC(y, m - 1, d);
  const finalDayStartUtcMs =
    startUtcMs + durationWeeks * 7 * 24 * 60 * 60 * 1000;
  return new Date(finalDayStartUtcMs + 24 * 60 * 60 * 1000 - 1);
}

export function computeEffectiveStatus(
  now: Date,
  startDate: Date,
  endsAt: Date,
): ChallengeStatus {
  const today = utcTodayCalendarDate(now);
  if (now.getTime() > endsAt.getTime()) {
    return 'ENDED';
  }
  if (startDate.getTime() > today.getTime()) {
    return 'SCHEDULED';
  }
  return 'ACTIVE';
}

function utcTodayCalendarDate(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}
