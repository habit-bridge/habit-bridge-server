import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChallengeStatus } from '@prisma/client';

export class VerificationFrequencyDailyDto {
  @ApiProperty({ enum: ['DAILY'] })
  type!: 'DAILY';
}

export class VerificationFrequencyWeeklyDto {
  @ApiProperty({ enum: ['WEEKLY'] })
  type!: 'WEEKLY';

  @ApiProperty({ minimum: 1, maximum: 7 })
  timesPerWeek!: number;
}

export class ChallengeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  creatorId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ example: '2026-05-01' })
  startDate!: string;

  @ApiProperty()
  durationWeeks!: number;

  @ApiProperty({
    description: 'DAILY 또는 WEEKLY + timesPerWeek',
    example: { type: 'WEEKLY', timesPerWeek: 1 },
  })
  verificationFrequency!: VerificationFrequencyDailyDto | VerificationFrequencyWeeklyDto;

  @ApiProperty()
  verificationMethodDescription!: string;

  @ApiProperty({ example: '10.000000' })
  depositXrp!: string;

  @ApiProperty({ enum: ChallengeStatus })
  status!: ChallengeStatus;

  @ApiProperty({ example: '2026-05-29T23:59:59.999Z' })
  endsAt!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiPropertyOptional({
    description: '참여 진행 중 인원 수 (단건 조회 시)',
    example: 12,
  })
  activeParticipantCount?: number;
}
