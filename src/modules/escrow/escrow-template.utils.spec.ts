import { Prisma } from '@prisma/client';
import { xrpStringToDrops } from './escrow-template.utils';

describe('escrow-template.utils', () => {
  it('converts XRP decimal string to drops (6 decimals)', () => {
    expect(xrpStringToDrops('1')).toBe('1000000');
    expect(xrpStringToDrops('10.5')).toBe('10500000');
    expect(xrpStringToDrops(new Prisma.Decimal('0.000001'))).toBe('1');
  });
});
