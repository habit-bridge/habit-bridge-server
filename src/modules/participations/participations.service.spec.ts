import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ParticipationsService } from './participations.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ParticipationsService', () => {
  let service: ParticipationsService;
  let prisma: {
    challenge: { findUnique: jest.Mock };
    participation: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
    };
    verificationSlot: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      challenge: { findUnique: jest.fn() },
      participation: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      verificationSlot: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParticipationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(ParticipationsService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('throws NotFound when challenge missing', async () => {
      prisma.challenge.findUnique.mockResolvedValue(null);

      await expect(
        service.create(
          { challengeId: '550e8400-e29b-41d4-a716-446655440000' },
          { userId: 'u1', email: 'a@b.com' },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws Conflict when challenge ended', async () => {
      prisma.challenge.findUnique.mockResolvedValue({
        id: 'c1',
        startDate: new Date('2020-01-01'),
        endsAt: new Date('2020-01-10T23:59:59.999Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
      });

      await expect(
        service.create(
          { challengeId: 'c1' },
          { userId: 'u1', email: 'a@b.com' },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('throws Forbidden when wrong user', async () => {
      prisma.participation.findUnique.mockResolvedValue({
        id: 'p1',
        userId: 'other',
        challengeId: 'c1',
        status: 'ACTIVE',
        createdAt: new Date(),
        ledgerTxHash: null,
        escrowPreparedAt: null,
        escrowConfirmedAt: null,
        challenge: {
          startDate: new Date('2030-01-01'),
          endsAt: new Date('2030-02-01'),
          durationWeeks: 4,
          verificationFrequencyType: 'DAILY',
          timesPerWeek: null,
        },
      });
      prisma.verificationSlot.findMany.mockResolvedValue([]);

      await expect(
        service.findOne('p1', { userId: 'u1', email: 'a@b.com' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
