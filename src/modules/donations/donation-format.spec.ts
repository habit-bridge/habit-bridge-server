import { Prisma } from '@prisma/client';
import { formatDonationAmountXrp } from './donation-format';

describe('formatDonationAmountXrp', () => {
  it('formats Decimal to 6 decimal string', () => {
    expect(formatDonationAmountXrp(new Prisma.Decimal('10.5'))).toBe('10.500000');
    expect(formatDonationAmountXrp(new Prisma.Decimal('1'))).toBe('1.000000');
  });
});
