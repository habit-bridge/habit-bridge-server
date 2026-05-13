import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ChallengesService } from './challenges.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ChallengesService', () => {
  let service: ChallengesService;
  let prisma: {
    challenge: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
    };
    participation: { count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      challenge: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      participation: { count: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChallengesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(ChallengesService);
    jest.clearAllMocks();
  });

  describe('findAll participating=me', () => {
    it('throws when participating=me without user', async () => {
      await expect(
        service.findAll({ participating: 'me' }, undefined),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('parseStatusCsv via findAll', () => {
    it('throws on invalid status token', async () => {
      await expect(
        service.findAll({ status: 'FOO' }, undefined),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('throws NotFound when missing', async () => {
      prisma.challenge.findUnique.mockResolvedValue(null);

      await expect(service.findOne('550e8400-e29b-41d4-a716-446655440000')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns dto with activeParticipantCount', async () => {
      const start = new Date('2026-05-01T00:00:00.000Z');
      const ends = new Date('2026-05-29T23:59:59.999Z');
      prisma.challenge.findUnique.mockResolvedValue({
        id: '550e8400-e29b-41d4-a716-446655440001',
        creatorId: '550e8400-e29b-41d4-a716-446655440002',
        title: 't',
        description: 'd',
        startDate: start,
        durationWeeks: 4,
        verificationFrequencyType: 'WEEKLY',
        timesPerWeek: 1,
        verificationMethodDescription: 'm',
        depositXrp: { toFixed: () => '10.000000' },
        endsAt: ends,
        status: 'ACTIVE',
        createdAt: new Date('2026-05-13T07:00:00.000Z'),
        updatedAt: new Date('2026-05-13T07:00:00.000Z'),
      });
      prisma.participation.count.mockResolvedValue(3);

      const result = await service.findOne(
        '550e8400-e29b-41d4-a716-446655440001',
      );

      expect(result.activeParticipantCount).toBe(3);
      expect(result.verificationFrequency).toEqual({
        type: 'WEEKLY',
        timesPerWeek: 1,
      });
    });
  });
});
