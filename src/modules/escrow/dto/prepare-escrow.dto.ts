import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class PrepareEscrowDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  participationId!: string;

  @ApiPropertyOptional({
    description: '클라이언트 힌트: XUMM | BLOB 등',
    example: 'BLOB',
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  walletProvider?: string;
}
