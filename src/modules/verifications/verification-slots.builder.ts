import { VerificationFrequencyType } from '@prisma/client';

export type SlotWindow = {
  slotIndex: number;
  windowStart: Date;
  windowEnd: Date;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

function utcDayStart(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

function endOfUtcDay(dayStart: Date): Date {
  return new Date(dayStart.getTime() + DAY_MS - 1);
}

function minDate(a: Date, b: Date): Date {
  return a.getTime() <= b.getTime() ? a : b;
}

export function buildVerificationSlotWindows(params: {
  startDate: Date;
  endsAt: Date;
  durationWeeks: number;
  frequencyType: VerificationFrequencyType;
  timesPerWeek: number | null;
}): SlotWindow[] {
  const startUtc = utcDayStart(params.startDate);
  const { endsAt, durationWeeks, frequencyType, timesPerWeek } = params;

  if (frequencyType === 'WEEKLY' && (timesPerWeek == null || timesPerWeek < 1)) {
    throw new Error('timesPerWeek is required for WEEKLY');
  }

  if (frequencyType === 'DAILY') {
    const total = durationWeeks * 7;
    const slots: SlotWindow[] = [];
    for (let i = 0; i < total; i++) {
      const windowStart = new Date(startUtc.getTime() + i * DAY_MS);
      const dayEnd = endOfUtcDay(windowStart);
      const windowEnd = minDate(dayEnd, endsAt);
      slots.push({ slotIndex: i, windowStart, windowEnd });
    }
    return slots;
  }

  const t = timesPerWeek!;
  const totalSlots = durationWeeks * t;
  const segmentMs = WEEK_MS / t;
  const slots: SlotWindow[] = [];
  let idx = 0;
  for (let w = 0; w < durationWeeks; w++) {
    for (let k = 0; k < t; k++) {
      const windowStart = new Date(
        startUtc.getTime() + w * WEEK_MS + k * segmentMs,
      );
      let windowEnd = new Date(windowStart.getTime() + segmentMs - 1);
      windowEnd = minDate(windowEnd, endsAt);
      slots.push({ slotIndex: idx++, windowStart, windowEnd });
    }
  }
  if (slots.length !== totalSlots) {
    return slots;
  }
  return slots;
}
