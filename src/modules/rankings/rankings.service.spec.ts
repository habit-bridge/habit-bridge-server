import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { RankingsService } from './rankings.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('RankingsService', () => {
  let service: RankingsService;
  let prisma: {
    donation: { groupBy: jest.Mock };
    participation: { groupBy: jest.Mock };
    user: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      donation: { groupBy: jest.fn() },
      participation: { groupBy: jest.fn() },
      user: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RankingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(RankingsService);
    jest.clearAllMocks();
  });

  it('getDonationsTop aggregates and attaches names', async () => {
    prisma.donation.groupBy.mockResolvedValue([
      {
        userId: 'u1',
        _sum: { amountXrp: new Prisma.Decimal('15') },
      },
    ]);
    prisma.user.findMany.mockResolvedValue([
      { id: 'u1', displayName: 'A', email: 'a@b.com' },
    ]);

    const out = await service.getDonationsTop();
    expect(out.ranked).toHaveLength(1);
    expect(out.ranked[0]).toMatchObject({
      rank: 1,
      userId: 'u1',
      displayName: 'A',
      totalDonationXrp: '15.000000',
    });
  });

  it('getSuccessTop aggregates and attaches names', async () => {
    prisma.participation.groupBy.mockResolvedValue([
      { userId: 'u2', _count: { _all: 7 } },
    ]);
    prisma.user.findMany.mockResolvedValue([
      { id: 'u2', displayName: null, email: 'z@y.com' },
    ]);

    const out = await service.getSuccessTop();
    expect(out.ranked[0].displayName).toBe('z');
    expect(out.ranked[0].successCount).toBe(7);
  });
});
