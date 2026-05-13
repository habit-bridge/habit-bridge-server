import { Test, TestingModule } from '@nestjs/testing';
import { DonationsService } from './donations.service';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';

describe('DonationsService', () => {
  let service: DonationsService;
  let prisma: { donation: { findMany: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      donation: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DonationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(DonationsService);
    jest.clearAllMocks();
  });

  it('findAll passes filters to prisma', async () => {
    prisma.donation.findMany.mockResolvedValue([]);

    await service.findAll({
      challengeId: '550e8400-e29b-41d4-a716-446655440001',
      userId: '550e8400-e29b-41d4-a716-446655440002',
      attribution: 'USER',
    });

    expect(prisma.donation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          challengeId: '550e8400-e29b-41d4-a716-446655440001',
          userId: '550e8400-e29b-41d4-a716-446655440002',
          attribution: 'USER',
        },
      }),
    );
  });

  it('findMine filters by userId', async () => {
    prisma.donation.findMany.mockResolvedValue([]);

    await service.findMine('u1');

    expect(prisma.donation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
      }),
    );
  });

  it('maps rows to DTO amount string', async () => {
    prisma.donation.findMany.mockResolvedValue([
      {
        id: 'd1',
        challengeId: 'c1',
        participationId: 'p1',
        amountXrp: new Prisma.Decimal('2.5'),
        attribution: 'USER',
        attributedDisplayName: 'A',
        userId: 'u1',
        createdAt: new Date('2026-05-01T00:00:00.000Z'),
      },
    ]);

    const out = await service.findAll({});
    expect(out.items[0].amountXrp).toBe('2.500000');
    expect(out.items[0].userId).toBe('u1');
  });
});
