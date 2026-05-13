import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class XummPreparePayloadDto {
  @ApiProperty({ description: 'Xumm payload 식별자 (MVP: prepareId와 동일할 수 있음)' })
  uuid!: string;

  @ApiProperty({
    description: '서명 딥링크(예시)',
    example: { always: 'https://xumm.app/sign/...' },
  })
  next!: { always: string };
}

export class XrplPreparePayloadDto {
  @ApiProperty({
    description: '미서명 EscrowCreate 템플릿(JSON)',
    example: { TransactionType: 'EscrowCreate' },
  })
  unsignedTxJson!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: '미서명 트랜잭션 blob (hex, 선택)',
    example: null,
    nullable: true,
  })
  unsignedTxBlob?: string | null;
}

export class PrepareEscrowResponseDto {
  @ApiProperty({ format: 'uuid' })
  participationId!: string;

  @ApiProperty({ format: 'uuid' })
  prepareId!: string;

  @ApiProperty()
  expiresAt!: string;

  @ApiPropertyOptional({ type: XummPreparePayloadDto, nullable: true })
  xumm?: XummPreparePayloadDto | null;

  @ApiProperty({ type: XrplPreparePayloadDto })
  xrpl!: XrplPreparePayloadDto;
}
