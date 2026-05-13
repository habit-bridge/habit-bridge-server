import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EscrowService } from './escrow.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('EscrowService', () => {
  let service: EscrowService;
  let prisma: {
    participation: { findUnique: jest.Mock };
    escrowPrepare: {
      findFirst: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let config: { get: jest.Mock };

  beforeEach(async () => {
    prisma = {
      participation: { findUnique: jest.fn() },
      escrowPrepare: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    config = {
      get: jest.fn((key: string, def?: string) => {
        if (key === 'ESCROW_SYNC_CONFIRM') return 'true';
        if (key === 'ESCROW_DESTINATION') return 'rDestXXXXXXXXXXXXXXXXXXXXXXXX';
        if (key === 'ESCROW_PREPARE_TTL_SECONDS') return '3600';
        return def;
      }),
    };

    prisma.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
      fn({
        escrowPrepare: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          create: jest.fn().mockResolvedValue({
            id: 'prepare-1',
            participationId: 'p1',
            expiresAt: new Date('2099-01-01'),
            unsignedTxJson: { TransactionType: 'EscrowCreate' },
            xummPayloadUuid: 'xumm-uuid',
          }),
        },
        participation: {
          update: jest.fn().mockResolvedValue({}),
        },
      }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EscrowService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get(EscrowService);
    jest.clearAllMocks();
  });

  describe('submit (async)', () => {
    it('returns 202 when ESCROW_SYNC_CONFIRM is false', async () => {
      const configAsync = {
        get: jest.fn((key: string, def?: string) => {
          if (key === 'ESCROW_SYNC_CONFIRM') return 'false';
          if (key === 'ESCROW_DESTINATION') return 'rDestXXXXXXXXXXXXXXXXXXXXXXXX';
          if (key === 'ESCROW_PREPARE_TTL_SECONDS') return '3600';
          return def;
        }),
      };

      const prismaAsync = {
        participation: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'p1',
            userId: 'u1',
            status: 'PENDING_DEPOSIT',
            ledgerTxHash: null,
            user: {},
          }),
        },
        escrowPrepare: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'prep1',
            participationId: 'p1',
            status: 'PENDING',
            expiresAt: new Date('2099-01-01'),
            xummPayloadUuid: 'x-1',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        $transaction: jest.fn().mockImplementation(async (fn) => fn({
          escrowPrepare: { update: jest.fn().mockResolvedValue({}) },
          participation: { update: jest.fn().mockResolvedValue({}) },
        })),
      };

      const mod = await Test.createTestingModule({
        providers: [
          EscrowService,
          { provide: PrismaService, useValue: prismaAsync },
          { provide: ConfigService, useValue: configAsync },
        ],
      }).compile();

      const asyncService = mod.get(EscrowService);
      const out = await asyncService.submit(
        {
          participationId: 'p1',
          prepareId: 'prep1',
          signedTxBlob: '0123456789abcdef0123456789abcdef',
        },
        'u1',
      );

      expect(out.statusCode).toBe(202);
      expect(out.body.status).toBe('DEPOSIT_SUBMITTED');
      expect(out.body.ledgerTxHash).toBeNull();
    });
  });

  describe('prepare', () => {
    it('throws NotFound when participation missing', async () => {
      prisma.participation.findUnique.mockResolvedValue(null);

      await expect(
        service.prepare(
          { participationId: '550e8400-e29b-41d4-a716-446655440000' },
          { userId: 'u1', email: 'a@b.com' },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws Forbidden when wrong user', async () => {
      prisma.participation.findUnique.mockResolvedValue({
        userId: 'other',
        status: 'PENDING_DEPOSIT',
        challenge: { endsAt: new Date('2099-01-01') },
        user: { xrplAddress: null },
      });

      await expect(
        service.prepare(
          { participationId: '550e8400-e29b-41d4-a716-446655440000' },
          { userId: 'u1', email: 'a@b.com' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws Conflict when participation not PENDING_DEPOSIT', async () => {
      prisma.participation.findUnique.mockResolvedValue({
        userId: 'u1',
        status: 'ACTIVE',
        challenge: { endsAt: new Date('2099-01-01') },
        user: { xrplAddress: null },
      });

      await expect(
        service.prepare(
          { participationId: '550e8400-e29b-41d4-a716-446655440000' },
          { userId: 'u1', email: 'a@b.com' },
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});
