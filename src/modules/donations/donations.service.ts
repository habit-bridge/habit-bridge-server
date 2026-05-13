import { Injectable } from '@nestjs/common';
import type { Donation } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { formatDonationAmountXrp } from './donation-format';
import type {
  DonationItemDto,
  DonationsListResponseDto,
  ListDonationsQueryDto,
} from './dto';

const LIST_MAX = 500;

@Injectable()
export class DonationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListDonationsQueryDto): Promise<DonationsListResponseDto> {
    const where: Prisma.DonationWhereInput = {};
    if (query.challengeId) {
      where.challengeId = query.challengeId;
    }
    if (query.userId) {
      where.userId = query.userId;
    }
    if (query.attribution) {
      where.attribution = query.attribution;
    }

    const rows = await this.prisma.donation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: LIST_MAX,
    });

    return { items: rows.map((r) => this.toItem(r)) };
  }

  async findMine(userId: string): Promise<DonationsListResponseDto> {
    const rows = await this.prisma.donation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: LIST_MAX,
    });

    return { items: rows.map((r) => this.toItem(r)) };
  }

  private toItem(row: Donation): DonationItemDto {
    return {
      id: row.id,
      challengeId: row.challengeId,
      participationId: row.participationId,
      amountXrp: formatDonationAmountXrp(row.amountXrp),
      attribution: row.attribution,
      attributedDisplayName: row.attributedDisplayName,
      userId: row.userId,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
