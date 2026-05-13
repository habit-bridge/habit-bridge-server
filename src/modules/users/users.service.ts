import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import type { UserMeResponseDto } from './dto/user-me-response.dto';

const meSelect = {
  id: true,
  email: true,
  displayName: true,
  xrplAddress: true,
} satisfies Prisma.UserSelect;

type UserMeRow = Prisma.UserGetPayload<{ select: typeof meSelect }>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private mapMe(user: UserMeRow): UserMeResponseDto {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName ?? null,
      xrplAddress: user.xrplAddress ?? null,
    };
  }

  async getMe(userId: string): Promise<UserMeResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: meSelect,
    });
    if (!user) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'User not found',
      });
    }
    return this.mapMe(user);
  }

  async updateMe(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserMeResponseDto> {
    const data: Prisma.UserUpdateInput = {};
    if (dto.displayName !== undefined) {
      data.displayName = dto.displayName;
    }
    if (dto.xrplAddress !== undefined) {
      data.xrplAddress = dto.xrplAddress;
    }

    if (Object.keys(data).length === 0) {
      return this.getMe(userId);
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data,
        select: { id: true },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'CONFLICT',
          message: 'XRPL address already in use',
        });
      }
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2025'
      ) {
        throw new NotFoundException({
          code: 'NOT_FOUND',
          message: 'User not found',
        });
      }
      throw e;
    }

    return this.getMe(userId);
  }
}
