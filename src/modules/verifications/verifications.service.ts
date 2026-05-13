import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Express } from 'express';
import { createReadStream, existsSync } from 'fs';
import { join } from 'path';
import type { Readable } from 'stream';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { buildVerificationSlotWindows } from './verification-slots.builder';
import type {
  ApiSlotStatus,
  UploadVerificationFormDto,
  VerificationSlotsResponseDto,
  VerificationUploadResponseDto,
} from './dto';

@Injectable()
export class VerificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getVerificationSlots(
    participationId: string,
    user: AuthUser,
  ): Promise<VerificationSlotsResponseDto> {
    const participation = await this.loadParticipationOrThrow(
      participationId,
      user,
    );
    this.assertParticipationActive(participation.status);

    await this.ensureSlotsMaterialized(participationId);
    await this.markMissedSlots(participationId);

    const rows = await this.prisma.verificationSlot.findMany({
      where: { participationId },
      orderBy: { slotIndex: 'asc' },
    });

    return {
      slots: rows.map((r) => ({
        slotIndex: r.slotIndex,
        windowStart: r.windowStart.toISOString(),
        windowEnd: r.windowEnd.toISOString(),
        status: this.mapSlotStatusToApi(r.status),
      })),
    };
  }

  async uploadVerification(
    participationId: string,
    user: AuthUser,
    dto: UploadVerificationFormDto,
    file: Express.Multer.File | undefined,
  ): Promise<VerificationUploadResponseDto> {
    if (!file) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: 'file is required',
      });
    }

    const participation = await this.loadParticipationOrThrow(
      participationId,
      user,
    );
    this.assertParticipationActive(participation.status);

    await this.ensureSlotsMaterialized(participationId);
    await this.markMissedSlots(participationId);

    const slot = await this.prisma.verificationSlot.findUnique({
      where: {
        participationId_slotIndex: {
          participationId,
          slotIndex: dto.slotIndex,
        },
      },
    });

    if (!slot) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Slot not found',
      });
    }

    if (slot.status === 'MISSED') {
      throw new ConflictException({
        code: 'SLOT_MISSED',
        message: 'This verification window has passed',
      });
    }

    if (slot.status === 'SUBMITTED') {
      throw new ConflictException({
        code: 'CONFLICT',
        message: 'This slot already has a submission',
      });
    }

    const storageKey = this.storageKeyFromDiskPath(
      participationId,
      file.filename,
    );

    const submission = await this.prisma.$transaction(async (tx) => {
      const row = await tx.verificationSubmission.create({
        data: {
          participationId,
          slotId: slot.id,
          storageKey,
          mimeType: file.mimetype,
        },
      });

      await tx.verificationSlot.update({
        where: { id: slot.id },
        data: { status: 'SUBMITTED' },
      });

      return row;
    });

    const baseUrl = this.getPublicBaseUrl();
    const imageUrl = `${baseUrl}/api/v1/participations/${participationId}/verifications/submissions/${submission.id}/image`;

    return {
      id: submission.id,
      participationId,
      slotIndex: dto.slotIndex,
      imageUrl,
      submittedAt: submission.submittedAt.toISOString(),
      status: 'RECORDED',
    };
  }

  async getSubmissionImage(
    participationId: string,
    submissionId: string,
    user: AuthUser,
  ): Promise<{ stream: Readable; mimeType: string }> {
    const participation = await this.loadParticipationOrThrow(
      participationId,
      user,
    );
    this.assertParticipationActive(participation.status);

    const submission = await this.prisma.verificationSubmission.findFirst({
      where: { id: submissionId, participationId },
    });

    if (!submission) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Submission not found',
      });
    }

    const abs = this.absPath(submission.storageKey);
    if (!existsSync(abs)) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Image file missing',
      });
    }

    return {
      stream: createReadStream(abs),
      mimeType: submission.mimeType,
    };
  }

  async getSubmissionImageStreamable(
    participationId: string,
    submissionId: string,
    user: AuthUser,
  ): Promise<StreamableFile> {
    const { stream, mimeType } = await this.getSubmissionImage(
      participationId,
      submissionId,
      user,
    );
    return new StreamableFile(stream, { type: mimeType });
  }

  private async loadParticipationOrThrow(
    participationId: string,
    user: AuthUser,
  ) {
    const participation = await this.prisma.participation.findUnique({
      where: { id: participationId },
      include: { challenge: true },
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

    return participation;
  }

  private assertParticipationActive(status: string) {
    if (status !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'PARTICIPATION_NOT_ACTIVE',
        message: 'Participation must be ACTIVE for verifications',
      });
    }
  }

  private async ensureSlotsMaterialized(participationId: string) {
    const count = await this.prisma.verificationSlot.count({
      where: { participationId },
    });
    if (count > 0) {
      return;
    }

    const participation = await this.prisma.participation.findUniqueOrThrow({
      where: { id: participationId },
      include: { challenge: true },
    });

    const ch = participation.challenge;
    const windows = buildVerificationSlotWindows({
      startDate: ch.startDate,
      endsAt: ch.endsAt,
      durationWeeks: ch.durationWeeks,
      frequencyType: ch.verificationFrequencyType,
      timesPerWeek: ch.timesPerWeek,
    });

    await this.prisma.verificationSlot.createMany({
      data: windows.map((w) => ({
        participationId,
        slotIndex: w.slotIndex,
        windowStart: w.windowStart,
        windowEnd: w.windowEnd,
        status: 'PENDING',
      })),
      skipDuplicates: true,
    });
  }

  private async markMissedSlots(participationId: string) {
    const now = new Date();
    await this.prisma.verificationSlot.updateMany({
      where: {
        participationId,
        status: 'PENDING',
        windowEnd: { lt: now },
      },
      data: { status: 'MISSED' },
    });
  }

  private mapSlotStatusToApi(db: string): ApiSlotStatus {
    if (db === 'PENDING') return 'OPEN';
    if (db === 'SUBMITTED') return 'SUBMITTED';
    if (db === 'MISSED') return 'MISSED';
    return 'PENDING_REVIEW';
  }

  private storageKeyFromDiskPath(
    participationId: string,
    filename: string,
  ): string {
    return join('verifications', participationId, filename).replace(/\\/g, '/');
  }

  private absPath(storageKey: string): string {
    return join(process.cwd(), 'uploads', storageKey);
  }

  private getPublicBaseUrl(): string {
    const raw = this.config.get<string>('APP_URL', 'http://localhost:3000');
    return raw.replace(/\/+$/, '');
  }
}
