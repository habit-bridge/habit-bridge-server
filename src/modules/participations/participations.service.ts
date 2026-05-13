import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ParticipationStatus, VerificationFrequencyType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { computeEffectiveStatus } from '../challenges/challenge.utils';
import { buildVerificationSlotWindows } from '../verifications/verification-slots.builder';
import type {
  CreateParticipationDto,
  ListParticipationsQueryDto,
  ParticipationCreatedResponseDto,
  ParticipationDetailResponseDto,
} from './dto';
import { parseParticipationStatusCsv } from './dto/list-participations-query.dto';

@Injectable()
export class ParticipationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    dto: CreateParticipationDto,
    user: AuthUser,
  ): Promise<ParticipationCreatedResponseDto> {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: dto.challengeId },
    });

    if (!challenge) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Challenge not found',
      });
    }

    const now = new Date();
    const effective = computeEffectiveStatus(
      now,
      challenge.startDate,
      challenge.endsAt,
    );
    if (effective === 'ENDED') {
      throw new ConflictException({
        code: 'CHALLENGE_ALREADY_ENDED',
        message: 'Cannot join an ended challenge',
      });
    }

    try {
      const row = await this.prisma.participation.create({
        data: {
          userId: user.userId,
          challengeId: dto.challengeId,
          status: 'PENDING_DEPOSIT',
        },
      });
      return this.toCreatedResponse(row);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException({
          code: 'CONFLICT',
          message: 'Already participating in this challenge',
        });
      }
      throw e;
    }
  }

  async findMine(
    query: ListParticipationsQueryDto,
    user: AuthUser,
  ): Promise<ParticipationCreatedResponseDto[]> {
    let statusIn: ParticipationStatus[] | undefined;
    try {
      statusIn = parseParticipationStatusCsv(query.status);
    } catch (err) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: (err as Error).message,
      });
    }

    const rows = await this.prisma.participation.findMany({
      where: {
        userId: user.userId,
        ...(statusIn?.length ? { status: { in: statusIn } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => this.toCreatedResponse(r));
  }

  async findOne(
    id: string,
    user: AuthUser,
  ): Promise<ParticipationDetailResponseDto> {
    const row = await this.prisma.participation.findUnique({
      where: { id },
      include: { challenge: true },
    });

    if (!row) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Participation not found',
      });
    }

    if (row.userId !== user.userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have access to this participation',
      });
    }

    const summary = await this.buildVerificationSummary(row);
    const base = this.toCreatedResponse(row);

    return {
      ...base,
      verificationSummary: summary,
      escrow: {
        ledgerTxHash: row.ledgerTxHash,
        preparedAt: row.escrowPreparedAt?.toISOString() ?? null,
        confirmedAt: row.escrowConfirmedAt?.toISOString() ?? null,
      },
    };
  }

  private toCreatedResponse(row: {
    id: string;
    userId: string;
    challengeId: string;
    status: ParticipationStatus;
    createdAt: Date;
  }): ParticipationCreatedResponseDto {
    return {
      id: row.id,
      userId: row.userId,
      challengeId: row.challengeId,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async buildVerificationSummary(row: {
    id: string;
    status: ParticipationStatus;
    challenge: {
      startDate: Date;
      endsAt: Date;
      durationWeeks: number;
      verificationFrequencyType: string;
      timesPerWeek: number | null;
    };
  }) {
    const planned = buildVerificationSlotWindows({
      startDate: row.challenge.startDate,
      endsAt: row.challenge.endsAt,
      durationWeeks: row.challenge.durationWeeks,
      frequencyType:
        row.challenge.verificationFrequencyType as VerificationFrequencyType,
      timesPerWeek: row.challenge.timesPerWeek,
    });
    const plannedTotal = planned.length;

    if (row.status !== 'ACTIVE') {
      return {
        totalSlots: plannedTotal,
        completedSlots: 0,
        nextOpenSlotIndex: null,
      };
    }

    const slots = await this.prisma.verificationSlot.findMany({
      where: { participationId: row.id },
      orderBy: { slotIndex: 'asc' },
    });

    if (slots.length === 0) {
      return {
        totalSlots: plannedTotal,
        completedSlots: 0,
        nextOpenSlotIndex: plannedTotal > 0 ? 0 : null,
      };
    }

    const totalSlots = slots.length;
    const completedSlots = slots.filter((s) => s.status === 'SUBMITTED').length;
    const nextPending = slots.find((s) => s.status === 'PENDING');
    return {
      totalSlots,
      completedSlots,
      nextOpenSlotIndex: nextPending ? nextPending.slotIndex : null,
    };
  }
}
