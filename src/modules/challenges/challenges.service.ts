import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  Challenge,
  ChallengeStatus,
  ParticipationStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  computeEffectiveStatus,
  computeEndsAtUtc,
  utcCalendarDate,
} from './challenge.utils';
import type {
  ChallengeResponseDto,
  CreateChallengeDto,
  ListChallengesQueryDto,
} from './dto';

const PARTICIPATING_STATUSES: ParticipationStatus[] = [
  'PENDING_DEPOSIT',
  'DEPOSIT_SUBMITTED',
  'ACTIVE',
];

@Injectable()
export class ChallengesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    dto: CreateChallengeDto,
    creatorId: string,
  ): Promise<ChallengeResponseDto> {
    const vf = dto.verificationFrequency;

    const endsAt = computeEndsAtUtc(dto.startDate, dto.durationWeeks);
    const startDate = utcCalendarDate(dto.startDate);
    const now = new Date();
    const status = computeEffectiveStatus(now, startDate, endsAt);

    const row = await this.prisma.challenge.create({
      data: {
        creatorId,
        title: dto.title,
        description: dto.description,
        startDate,
        durationWeeks: dto.durationWeeks,
        verificationFrequencyType: vf.type,
        timesPerWeek: vf.type === 'WEEKLY' ? vf.timesPerWeek! : null,
        verificationMethodDescription: dto.verificationMethodDescription,
        depositXrp: new Prisma.Decimal(dto.depositXrp),
        endsAt,
        status,
      },
    });

    return this.toResponse(row, now);
  }

  async findAll(
    query: ListChallengesQueryDto,
    user?: AuthUser,
  ): Promise<ChallengeResponseDto[]> {
    if (query.participating === 'me' && !user) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Authentication required when participating=me',
      });
    }

    const now = new Date();
    const where: Prisma.ChallengeWhereInput = {};

    const statuses = this.parseStatusCsv(query.status);
    const statusWhere = this.buildStatusWhere(statuses, now);
    if (statusWhere) {
      Object.assign(where, statusWhere);
    }

    if (query.participating === 'me' && user) {
      where.participations = {
        some: {
          userId: user.userId,
          status: { in: PARTICIPATING_STATUSES },
        },
      };
    }

    const rows = await this.prisma.challenge.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => this.toResponse(r, now));
  }

  async findOne(id: string): Promise<ChallengeResponseDto> {
    const row = await this.prisma.challenge.findUnique({ where: { id } });
    if (!row) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Challenge not found',
      });
    }

    const now = new Date();
    const activeParticipantCount = await this.prisma.participation.count({
      where: {
        challengeId: id,
        status: { in: PARTICIPATING_STATUSES },
      },
    });

    return this.toResponse(row, now, { activeParticipantCount });
  }

  private parseStatusCsv(csv?: string): ChallengeStatus[] | undefined {
    if (!csv?.trim()) return undefined;
    const parts = csv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed: ChallengeStatus[] = ['SCHEDULED', 'ACTIVE', 'ENDED'];
    for (const p of parts) {
      if (!allowed.includes(p as ChallengeStatus)) {
        throw new BadRequestException({
          code: 'BAD_REQUEST',
          message: `Invalid status: ${p}`,
        });
      }
    }
    return parts as ChallengeStatus[];
  }

  private buildStatusWhere(
    statuses: ChallengeStatus[] | undefined,
    now: Date,
  ): Prisma.ChallengeWhereInput | undefined {
    if (!statuses?.length) return undefined;

    const preds = statuses.map((s) => this.statusPredicate(s, now));
    if (preds.length === 1) return preds[0];
    return { OR: preds };
  }

  private statusPredicate(
    status: ChallengeStatus,
    now: Date,
  ): Prisma.ChallengeWhereInput {
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    if (status === 'ENDED') {
      return { endsAt: { lt: now } };
    }
    if (status === 'SCHEDULED') {
      return { startDate: { gt: todayUtc } };
    }
    return {
      AND: [{ endsAt: { gte: now } }, { startDate: { lte: todayUtc } }],
    };
  }

  private toResponse(
    row: Challenge,
    now: Date,
    extra?: { activeParticipantCount?: number },
  ): ChallengeResponseDto {
    const effective = computeEffectiveStatus(
      now,
      row.startDate,
      row.endsAt,
    );

    const verificationFrequency =
      row.verificationFrequencyType === 'DAILY'
        ? ({ type: 'DAILY' as const } as const)
        : ({
            type: 'WEEKLY' as const,
            timesPerWeek: row.timesPerWeek!,
          } as const);

    return {
      id: row.id,
      creatorId: row.creatorId,
      title: row.title,
      description: row.description,
      startDate: row.startDate.toISOString().slice(0, 10),
      durationWeeks: row.durationWeeks,
      verificationFrequency,
      verificationMethodDescription: row.verificationMethodDescription,
      depositXrp: row.depositXrp.toFixed(6),
      status: effective,
      endsAt: row.endsAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      ...(extra?.activeParticipantCount !== undefined
        ? { activeParticipantCount: extra.activeParticipantCount }
        : {}),
    };
  }
}
