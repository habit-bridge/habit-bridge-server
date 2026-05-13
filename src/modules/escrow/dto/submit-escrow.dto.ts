import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class SubmitEscrowDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  participationId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  prepareId!: string;

  @ApiPropertyOptional({
    description: 'XRPL 직접 서명 시 hex/blob',
    minLength: 16,
  })
  @IsOptional()
  @IsString()
  @MinLength(16)
  signedTxBlob?: string;

  @ApiPropertyOptional({ description: 'Xumm 완료 후 payload uuid' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  xummPayloadUuid?: string;
}
