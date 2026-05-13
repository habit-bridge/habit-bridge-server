import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DonationAttribution } from '@prisma/client';

export class DonationItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  challengeId!: string;

  @ApiProperty({ format: 'uuid' })
  participationId!: string;

  @ApiProperty({ example: '10.000000' })
  amountXrp!: string;

  @ApiProperty({ enum: DonationAttribution })
  attribution!: DonationAttribution;

  @ApiProperty()
  attributedDisplayName!: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  userId!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class DonationsListResponseDto {
  @ApiProperty({ type: [DonationItemDto] })
  items!: DonationItemDto[];
}
