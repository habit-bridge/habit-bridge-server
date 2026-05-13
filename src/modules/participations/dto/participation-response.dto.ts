import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ParticipationStatus } from '@prisma/client';

export class ParticipationCreatedResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ format: 'uuid' })
  challengeId!: string;

  @ApiProperty({ enum: ParticipationStatus })
  status!: ParticipationStatus;

  @ApiProperty()
  createdAt!: string;
}

export class VerificationSummaryDto {
  @ApiProperty()
  totalSlots!: number;

  @ApiProperty()
  completedSlots!: number;

  @ApiPropertyOptional({
    nullable: true,
    description: '다음으로 제출할 슬롯 인덱스 (없으면 null)',
  })
  nextOpenSlotIndex!: number | null;
}

export class EscrowSummaryDto {
  @ApiPropertyOptional({ nullable: true })
  ledgerTxHash!: string | null;

  @ApiPropertyOptional({ nullable: true })
  preparedAt!: string | null;

  @ApiPropertyOptional({ nullable: true })
  confirmedAt!: string | null;
}

export class ParticipationDetailResponseDto extends ParticipationCreatedResponseDto {
  @ApiProperty({ type: VerificationSummaryDto })
  verificationSummary!: VerificationSummaryDto;

  @ApiProperty({ type: EscrowSummaryDto })
  escrow!: EscrowSummaryDto;
}
