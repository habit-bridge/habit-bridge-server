import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ParticipationStatus } from '@prisma/client';
import { IsOptional, IsString, Matches } from 'class-validator';

export class ListParticipationsQueryDto {
  @ApiPropertyOptional({
    description:
      '쉼표 구분: PENDING_DEPOSIT, DEPOSIT_SUBMITTED, ACTIVE, COMPLETED_SUCCESS, COMPLETED_FAIL, CANCELLED',
    example: 'ACTIVE,PENDING_DEPOSIT',
  })
  @IsOptional()
  @IsString()
  @Matches(
    /^(PENDING_DEPOSIT|DEPOSIT_SUBMITTED|ACTIVE|COMPLETED_SUCCESS|COMPLETED_FAIL|CANCELLED)(,(PENDING_DEPOSIT|DEPOSIT_SUBMITTED|ACTIVE|COMPLETED_SUCCESS|COMPLETED_FAIL|CANCELLED))*$/,
  )
  status?: string;
}

const statuses: ParticipationStatus[] = [
  'PENDING_DEPOSIT',
  'DEPOSIT_SUBMITTED',
  'ACTIVE',
  'COMPLETED_SUCCESS',
  'COMPLETED_FAIL',
  'CANCELLED',
];

export function parseParticipationStatusCsv(
  csv?: string,
): ParticipationStatus[] | undefined {
  if (!csv?.trim()) return undefined;
  const parts = csv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const p of parts) {
    if (!statuses.includes(p as ParticipationStatus)) {
      throw new Error(`Invalid status: ${p}`);
    }
  }
  return parts as ParticipationStatus[];
}
