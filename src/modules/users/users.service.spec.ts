import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UsersService } from './users.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };

  const row = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'u@example.com',
    displayName: '홍길동',
    xrplAddress: null as string | null,
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(UsersService);
    jest.clearAllMocks();
  });

  describe('getMe', () => {
    it('returns mapped profile when user exists', async () => {
      prisma.user.findUnique.mockResolvedValue(row);

      const out = await service.getMe(row.id);

      expect(out).toEqual({
        id: row.id,
        email: row.email,
        displayName: row.displayName,
        xrplAddress: null,
      });
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: row.id },
        select: {
          id: true,
          email: true,
          displayName: true,
          xrplAddress: true,
        },
      });
    });

    it('throws NotFoundException when user missing', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getMe(row.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateMe', () => {
    it('returns getMe when body is empty (no prisma update)', async () => {
      prisma.user.findUnique.mockResolvedValue(row);

      const out = await service.updateMe(row.id, {});

      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(out.email).toBe(row.email);
    });

    it('updates then returns refreshed profile', async () => {
      prisma.user.update.mockResolvedValue({ id: row.id });
      prisma.user.findUnique.mockResolvedValue({
        ...row,
        displayName: '새이름',
        xrplAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe',
      });

      const out = await service.updateMe(row.id, {
        displayName: '새이름',
        xrplAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe',
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: row.id },
        data: {
          displayName: '새이름',
          xrplAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe',
        },
        select: { id: true },
      });
      expect(out.displayName).toBe('새이름');
      expect(out.xrplAddress).toBe('rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe');
    });

    it('throws ConflictException on unique xrplAddress (P2002)', async () => {
      const err = new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      });
      prisma.user.update.mockRejectedValue(err);

      await expect(
        service.updateMe(row.id, {
          xrplAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException on P2025', async () => {
      const err = new Prisma.PrismaClientKnownRequestError('nf', {
        code: 'P2025',
        clientVersion: 'test',
      });
      prisma.user.update.mockRejectedValue(err);

      await expect(
        service.updateMe(row.id, { displayName: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
