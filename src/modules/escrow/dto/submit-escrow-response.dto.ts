import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubmitEscrowResponseDto {
  @ApiProperty({ format: 'uuid' })
  participationId!: string;

  @ApiProperty({
    enum: ['DEPOSIT_SUBMITTED', 'ACTIVE'],
    description: '동기 확인 시 ACTIVE, 비동기 시 DEPOSIT_SUBMITTED',
  })
  status!: 'DEPOSIT_SUBMITTED' | 'ACTIVE';

  @ApiPropertyOptional({
    description: 'ledger 확인 후 값 (MVP mock 가능)',
    nullable: true,
  })
  ledgerTxHash!: string | null;

  @ApiPropertyOptional({ description: '비동기 안내 메시지' })
  message?: string;
}
