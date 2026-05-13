import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { formatDonationAmountXrp } from '../donations/donation-format';
import type { DonationAggRow, SuccessAggRow } from './ranking-sort.utils';
import {
  rankDonationsByTotal,
  rankSuccessByCount,
} from './ranking-sort.utils';
import type {
  DonationRankingsResponseDto,
  SuccessRankingsResponseDto,
} from './dto';

const TOP_LIMIT = 10;

@Injectable()
export class RankingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDonationsTop(): Promise<DonationRankingsResponseDto> {
    const groups = await this.prisma.donation.groupBy({
      by: ['userId'],
      where: {
        attribution: 'USER',
        userId: { not: null },
      },
      _sum: { amountXrp: true },
    });

    const rows: DonationAggRow[] = groups
      .filter((g): g is typeof g & { userId: string } => g.userId != null)
      .map((g) => ({
        userId: g.userId as string,
        total: new Prisma.Decimal(g._sum.amountXrp ?? 0),
      }));

    const ranked = rankDonationsByTotal(rows, TOP_LIMIT);
    return { ranked: await this.attachDisplayNamesDonation(ranked) };
  }

  async getSuccessTop(): Promise<SuccessRankingsResponseDto> {
    const groups = await this.prisma.participation.groupBy({
      by: ['userId'],
      where: { status: 'COMPLETED_SUCCESS' },
      _count: { _all: true },
    });

    const rows: SuccessAggRow[] = groups.map((g) => ({
      userId: g.userId,
      count: g._count._all,
    }));

    const ranked = rankSuccessByCount(rows, TOP_LIMIT);
    return { ranked: await this.attachDisplayNamesSuccess(ranked) };
  }

  private displayNameForUser(u: {
    displayName: string | null;
    email: string;
  }): string {
    return u.displayName?.trim() || u.email.split('@')[0] || 'Anonymous';
  }

  private async attachDisplayNamesDonation(
    ranked: { rank: number; userId: string; total: Prisma.Decimal }[],
  ) {
    if (ranked.length === 0) {
      return [];
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: ranked.map((r) => r.userId) } },
      select: { id: true, displayName: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return ranked.map((r) => {
      const u = byId.get(r.userId);
      return {
        rank: r.rank,
        userId: r.userId,
        displayName: u ? this.displayNameForUser(u) : 'Anonymous',
        totalDonationXrp: formatDonationAmountXrp(r.total),
      };
    });
  }

  private async attachDisplayNamesSuccess(
    ranked: { rank: number; userId: string; count: number }[],
  ) {
    if (ranked.length === 0) {
      return [];
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: ranked.map((r) => r.userId) } },
      select: { id: true, displayName: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return ranked.map((r) => {
      const u = byId.get(r.userId);
      return {
        rank: r.rank,
        userId: r.userId,
        displayName: u ? this.displayNameForUser(u) : 'Anonymous',
        successCount: r.count,
      };
    });
  }
}
