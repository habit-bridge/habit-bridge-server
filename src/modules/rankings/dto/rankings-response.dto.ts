import { ApiProperty } from '@nestjs/swagger';

export class DonationRankRowDto {
  @ApiProperty()
  rank!: number;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: '홍길동' })
  displayName!: string;

  @ApiProperty({ example: '120.500000' })
  totalDonationXrp!: string;
}

export class DonationRankingsResponseDto {
  @ApiProperty({ type: [DonationRankRowDto] })
  ranked!: DonationRankRowDto[];
}

export class SuccessRankRowDto {
  @ApiProperty()
  rank!: number;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: '홍길동' })
  displayName!: string;

  @ApiProperty({ example: 15 })
  successCount!: number;
}

export class SuccessRankingsResponseDto {
  @ApiProperty({ type: [SuccessRankRowDto] })
  ranked!: SuccessRankRowDto[];
}
