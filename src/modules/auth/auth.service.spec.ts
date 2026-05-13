import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { create: jest.Mock; findUnique: jest.Mock };
  };
  let jwt: { sign: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    };
    jwt = { sign: jest.fn().mockReturnValue('mock.jwt.token') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, def?: string) =>
              key === 'JWT_EXPIRES_IN' ? '3600' : def,
          },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('hashes password and creates user', async () => {
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      prisma.user.create.mockResolvedValue({
        id: 'user-id',
        email: 'a@b.com',
        displayName: '이름',
      });

      const result = await service.register({
        email: 'a@b.com',
        password: 'password1',
        displayName: '이름',
      });

      expect(bcrypt.hash).toHaveBeenCalledWith('password1', expect.any(Number));
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'a@b.com',
          passwordHash: 'hashed',
          displayName: '이름',
        },
        select: { id: true, email: true, displayName: true },
      });
      expect(result).toEqual({
        id: 'user-id',
        email: 'a@b.com',
        displayName: '이름',
      });
    });

    it('throws ConflictException on duplicate email', async () => {
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed');
      const err = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['email'] },
      });
      prisma.user.create.mockRejectedValue(err);

      await expect(
        service.register({ email: 'a@b.com', password: 'password1' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns tokens when credentials match', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'uid',
        email: 'a@b.com',
        passwordHash: 'stored-hash',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      jwt.sign.mockReturnValue('jwt-token');

      const result = await service.login({
        email: 'a@b.com',
        password: 'password1',
      });

      expect(jwt.sign).toHaveBeenCalled();
      expect(result).toMatchObject({
        accessToken: 'jwt-token',
        tokenType: 'Bearer',
        expiresIn: expect.any(Number),
      });
    });

    it('throws UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nope@b.com', password: 'x' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'uid',
        email: 'a@b.com',
        passwordHash: 'stored',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'a@b.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
