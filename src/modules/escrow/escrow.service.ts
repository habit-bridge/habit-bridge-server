import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import {
  buildEscrowCreateTemplate,
  xrpStringToDrops,
} from './escrow-template.utils';
import type {
  PrepareEscrowDto,
  PrepareEscrowResponseDto,
  SubmitEscrowDto,
  SubmitEscrowResponseDto,
} from './dto';

export type SubmitEscrowHttpResult = {
  statusCode: 200 | 202;
  body: SubmitEscrowResponseDto;
};

const PLACEHOLDER_XRPL_ACCOUNT = 'rPlaceholderXXXXXXXXXXXXXXXXXXXXXX';

@Injectable()
export class EscrowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async prepare(
    dto: PrepareEscrowDto,
    user: AuthUser,
  ): Promise<PrepareEscrowResponseDto> {
    await this.expirePendingPrepares(dto.participationId);

    const participation = await this.prisma.participation.findUnique({
      where: { id: dto.participationId },
      include: { challenge: true, user: true },
    });

    if (!participation) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Participation not found',
      });
    }

    if (participation.userId !== user.userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have access to this participation',
      });
    }

    if (participation.status !== 'PENDING_DEPOSIT') {
      throw new ConflictException({
        code: 'PARTICIPATION_INVALID_STATE',
        message: 'Prepare is only allowed when participation is PENDING_DEPOSIT',
      });
    }

    const now = new Date();
    if (participation.challenge.endsAt.getTime() < now.getTime()) {
      throw new ConflictException({
        code: 'CHALLENGE_ALREADY_ENDED',
        message: 'Challenge has already ended',
      });
    }

    const existing = await this.prisma.escrowPrepare.findFirst({
      where: {
        participationId: dto.participationId,
        status: 'PENDING',
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      return this.toPrepareResponse(existing);
    }

    const ttlSec = this.getPrepareTtlSeconds();
    const expiresAt = new Date(now.getTime() + ttlSec * 1000);
    const destination = this.getEscrowDestination();
    const userAccount =
      participation.user.xrplAddress ?? PLACEHOLDER_XRPL_ACCOUNT;
    const amountDrops = xrpStringToDrops(participation.challenge.depositXrp);
    const finishAfterUnix = Math.floor(
      participation.challenge.endsAt.getTime() / 1000,
    );

    const unsignedTxJson = buildEscrowCreateTemplate({
      participationId: participation.id,
      challengeId: participation.challengeId,
      userAccount,
      destination,
      amountDrops,
      finishAfterUnix,
    });

    const xummPayloadUuid = randomUUID();

    const row = await this.prisma.$transaction(async (tx) => {
      await tx.escrowPrepare.updateMany({
        where: {
          participationId: dto.participationId,
          status: 'PENDING',
        },
        data: { status: 'SUPERSEDED' },
      });

      const created = await tx.escrowPrepare.create({
        data: {
          participationId: dto.participationId,
          status: 'PENDING',
          walletProvider: dto.walletProvider ?? null,
          xummPayloadUuid,
          unsignedTxJson: unsignedTxJson as Prisma.InputJsonValue,
          expiresAt,
        },
      });

      await tx.participation.update({
        where: { id: dto.participationId },
        data: { escrowPreparedAt: participation.escrowPreparedAt ?? now },
      });

      return created;
    });

    return this.toPrepareResponse(row);
  }

  async submit(
    dto: SubmitEscrowDto,
    userId: string,
  ): Promise<SubmitEscrowHttpResult> {
    await this.expirePendingPrepares(dto.participationId);

    const participation = await this.prisma.participation.findUnique({
      where: { id: dto.participationId },
      include: { user: true },
    });

    if (!participation) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Participation not found',
      });
    }

    if (participation.userId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'You do not have access to this participation',
      });
    }

    const prepare = await this.prisma.escrowPrepare.findUnique({
      where: { id: dto.prepareId },
    });

    if (!prepare || prepare.participationId !== dto.participationId) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Prepare not found',
      });
    }

    if (prepare.status === 'CONSUMED') {
      if (participation.status === 'ACTIVE' && participation.ledgerTxHash) {
        return {
          statusCode: 200,
          body: {
            participationId: participation.id,
            status: 'ACTIVE',
            ledgerTxHash: participation.ledgerTxHash,
          },
        };
      }
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'This prepare has already been consumed',
      });
    }

    if (prepare.status !== 'PENDING') {
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'Prepare is no longer valid',
      });
    }

    if (!prepare.expiresAt || prepare.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: 'Prepare has expired',
      });
    }

    if (participation.status === 'ACTIVE') {
      throw new ConflictException({
        code: 'PARTICIPATION_INVALID_STATE',
        message: 'Participation is already ACTIVE',
      });
    }

    this.assertSubmitPayload(dto, prepare);

    const sync = this.isSyncConfirm();
    const ledgerTxHash = sync
      ? `mock_${dto.prepareId.replace(/-/g, '').slice(0, 16)}`
      : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.escrowPrepare.update({
        where: { id: prepare.id },
        data: { status: 'CONSUMED' },
      });

      if (sync) {
        await tx.participation.update({
          where: { id: participation.id },
          data: {
            status: 'ACTIVE',
            ledgerTxHash,
            escrowConfirmedAt: new Date(),
          },
        });
      } else {
        await tx.participation.update({
          where: { id: participation.id },
          data: {
            status: 'DEPOSIT_SUBMITTED',
            ledgerTxHash: null,
          },
        });
      }
    });

    if (sync) {
      return {
        statusCode: 200,
        body: {
          participationId: participation.id,
          status: 'ACTIVE',
          ledgerTxHash,
        },
      };
    }

    return {
      statusCode: 202,
      body: {
        participationId: participation.id,
        status: 'DEPOSIT_SUBMITTED',
        ledgerTxHash: null,
        message: 'Submission accepted; confirmation pending',
      },
    };
  }

  private assertSubmitPayload(
    dto: SubmitEscrowDto,
    prepare: { xummPayloadUuid: string | null },
  ) {
    const hasBlob =
      dto.signedTxBlob != null && dto.signedTxBlob.trim().length > 0;
    const hasXumm =
      dto.xummPayloadUuid != null && dto.xummPayloadUuid.trim().length > 0;

    if (!hasBlob && !hasXumm) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: 'Provide signedTxBlob or xummPayloadUuid',
      });
    }

    if (hasXumm) {
      if (!prepare.xummPayloadUuid) {
        throw new BadRequestException({
          code: 'BAD_REQUEST',
          message: 'This prepare does not have a Xumm payload id',
        });
      }
      if (dto.xummPayloadUuid !== prepare.xummPayloadUuid) {
        throw new BadRequestException({
          code: 'ESCROW_VALIDATION_FAILED',
          message: 'xummPayloadUuid does not match prepare',
        });
      }
    }
  }

  private async expirePendingPrepares(participationId: string) {
    const now = new Date();
    await this.prisma.escrowPrepare.updateMany({
      where: {
        participationId,
        status: 'PENDING',
        expiresAt: { lt: now },
      },
      data: { status: 'EXPIRED' },
    });
  }

  private toPrepareResponse(row: {
    id: string;
    participationId: string;
    expiresAt: Date | null;
    unsignedTxJson: Prisma.JsonValue | null;
    xummPayloadUuid: string | null;
  }): PrepareEscrowResponseDto {
    const xummUuid = row.xummPayloadUuid ?? row.id;
    return {
      participationId: row.participationId,
      prepareId: row.id,
      expiresAt: (row.expiresAt ?? new Date()).toISOString(),
      xumm: {
        uuid: xummUuid,
        next: { always: `https://xumm.app/sign/${xummUuid}` },
      },
      xrpl: {
        unsignedTxJson: (row.unsignedTxJson ?? {}) as Record<string, unknown>,
        unsignedTxBlob: null,
      },
    };
  }

  private getPrepareTtlSeconds(): number {
    const raw = this.config.get<string>('ESCROW_PREPARE_TTL_SECONDS', '3600');
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 3600;
  }

  private getEscrowDestination(): string {
    return this.config.get<string>(
      'ESCROW_DESTINATION',
      'rEscrowDestinationXXXXXXXXXXXXXXXX',
    );
  }

  private isSyncConfirm(): boolean {
    const raw = this.config.get<string>('ESCROW_SYNC_CONFIRM', 'true');
    return raw !== 'false' && raw !== '0';
  }
}
