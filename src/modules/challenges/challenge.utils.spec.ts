import {
  computeEndsAtUtc,
  computeEffectiveStatus,
  utcCalendarDate,
} from './challenge.utils';

describe('challenge.utils', () => {
  describe('computeEndsAtUtc', () => {
    it('matches api-spec example (4 weeks from 2026-05-01)', () => {
      const ends = computeEndsAtUtc('2026-05-01', 4);
      expect(ends.toISOString()).toBe('2026-05-29T23:59:59.999Z');
    });

    it('handles 1 week', () => {
      const ends = computeEndsAtUtc('2026-05-01', 1);
      expect(ends.toISOString()).toBe('2026-05-08T23:59:59.999Z');
    });
  });

  describe('computeEffectiveStatus', () => {
    const start = utcCalendarDate('2026-05-01');
    const ends = computeEndsAtUtc('2026-05-01', 4);

    it('returns SCHEDULED before start date', () => {
      expect(
        computeEffectiveStatus(new Date('2026-04-30T12:00:00.000Z'), start, ends),
      ).toBe('SCHEDULED');
    });

    it('returns ACTIVE during challenge window', () => {
      expect(
        computeEffectiveStatus(new Date('2026-05-15T12:00:00.000Z'), start, ends),
      ).toBe('ACTIVE');
    });

    it('returns ENDED after endsAt', () => {
      expect(
        computeEffectiveStatus(new Date('2026-05-30T00:00:00.000Z'), start, ends),
      ).toBe('ENDED');
    });
  });
});
