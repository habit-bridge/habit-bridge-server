import { buildVerificationSlotWindows } from './verification-slots.builder';

describe('buildVerificationSlotWindows', () => {
  const startDate = new Date(Date.UTC(2026, 4, 1)); // 2026-05-01
  const endsAt = new Date('2026-05-29T23:59:59.999Z');
  const durationWeeks = 4;

  it('DAILY: 4 weeks => 28 slots, first window matches UTC day', () => {
    const slots = buildVerificationSlotWindows({
      startDate,
      endsAt,
      durationWeeks,
      frequencyType: 'DAILY',
      timesPerWeek: null,
    });
    expect(slots).toHaveLength(28);
    expect(slots[0].slotIndex).toBe(0);
    expect(slots[0].windowStart.toISOString()).toBe('2026-05-01T00:00:00.000Z');
    expect(slots[0].windowEnd.toISOString()).toBe('2026-05-01T23:59:59.999Z');
    expect(slots[27].windowStart.toISOString()).toBe('2026-05-28T00:00:00.000Z');
  });

  it('WEEKLY timesPerWeek=3, 2 weeks => 6 slots', () => {
    const endsShort = new Date('2026-05-15T23:59:59.999Z');
    const slots = buildVerificationSlotWindows({
      startDate,
      endsAt: endsShort,
      durationWeeks: 2,
      frequencyType: 'WEEKLY',
      timesPerWeek: 3,
    });
    expect(slots).toHaveLength(6);
    expect(slots[0].windowStart.getTime()).toBeLessThan(slots[1].windowStart.getTime());
    for (const s of slots) {
      expect(s.windowEnd.getTime()).toBeGreaterThanOrEqual(s.windowStart.getTime());
      expect(s.windowEnd.getTime()).toBeLessThanOrEqual(endsShort.getTime());
    }
  });

  it('throws when WEEKLY without timesPerWeek', () => {
    expect(() =>
      buildVerificationSlotWindows({
        startDate,
        endsAt,
        durationWeeks: 1,
        frequencyType: 'WEEKLY',
        timesPerWeek: null,
      }),
    ).toThrow();
  });
});
