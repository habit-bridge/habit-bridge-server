import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { VerificationsService } from './verifications.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('VerificationsService', () => {
  let service: VerificationsService;
  let prisma: {
    participation: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    verificationSlot: {
      count: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      createMany: jest.Mock;
      updateMany: jest.Mock;
    };
    verificationSubmission: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let config: { get: jest.Mock };

  beforeEach(async () => {
    prisma = {
      participation: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      verificationSlot: {
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        createMany: jest.fn(),
        updateMany: jest.fn(),
      },
      verificationSubmission: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    config = {
      get: jest.fn((_k: string, def?: string) => def),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VerificationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get(VerificationsService);
    jest.clearAllMocks();
  });

  it('getVerificationSlots throws Forbidden when participation not ACTIVE', async () => {
    prisma.participation.findUnique.mockResolvedValue({
      userId: 'u1',
      status: 'PENDING_DEPOSIT',
      challenge: {},
    });

    await expect(
      service.getVerificationSlots('p1', { userId: 'u1', email: 'a@b.com' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('getVerificationSlots throws NotFound when participation missing', async () => {
    prisma.participation.findUnique.mockResolvedValue(null);

    await expect(
      service.getVerificationSlots('p1', { userId: 'u1', email: 'a@b.com' }),
    ).rejects.toThrow(NotFoundException);
  });
});
