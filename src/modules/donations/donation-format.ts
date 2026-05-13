import { Prisma } from '@prisma/client';

export function formatDonationAmountXrp(amount: Prisma.Decimal): string {
  return amount.toFixed(6);
}
