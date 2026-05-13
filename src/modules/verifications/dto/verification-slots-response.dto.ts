import { ApiProperty } from '@nestjs/swagger';

export type ApiSlotStatus = 'OPEN' | 'SUBMITTED' | 'MISSED' | 'PENDING_REVIEW';

export class VerificationSlotItemDto {
  @ApiProperty()
  slotIndex!: number;

  @ApiProperty({ example: '2026-05-01T00:00:00.000Z' })
  windowStart!: string;

  @ApiProperty({ example: '2026-05-07T23:59:59.999Z' })
  windowEnd!: string;

  @ApiProperty({ enum: ['OPEN', 'SUBMITTED', 'MISSED', 'PENDING_REVIEW'] })
  status!: ApiSlotStatus;
}

export class VerificationSlotsResponseDto {
  @ApiProperty({ type: [VerificationSlotItemDto] })
  slots!: VerificationSlotItemDto[];
}
