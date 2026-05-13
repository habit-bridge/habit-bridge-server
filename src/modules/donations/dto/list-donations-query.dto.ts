import { ApiPropertyOptional } from '@nestjs/swagger';
import { DonationAttribution } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export class ListDonationsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  challengeId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  userId?: string;

  @ApiPropertyOptional({ enum: DonationAttribution })
  @IsOptional()
  @IsEnum(DonationAttribution)
  attribution?: DonationAttribution;
}
