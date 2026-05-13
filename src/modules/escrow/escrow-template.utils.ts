import { Prisma } from '@prisma/client';

export function xrpStringToDrops(xrp: string | Prisma.Decimal): string {
  const d = typeof xrp === 'string' ? new Prisma.Decimal(xrp) : xrp;
  return d.mul(1_000_000).toFixed(0);
}

export function buildEscrowCreateTemplate(params: {
  participationId: string;
  challengeId: string;
  userAccount: string;
  destination: string;
  amountDrops: string;
  finishAfterUnix: number;
}): Record<string, unknown> {
  return {
    TransactionType: 'EscrowCreate',
    Account: params.userAccount,
    Destination: params.destination,
    Amount: params.amountDrops,
    FinishAfter: params.finishAfterUnix,
    _meta: {
      participationId: params.participationId,
      challengeId: params.challengeId,
    },
  };
}
