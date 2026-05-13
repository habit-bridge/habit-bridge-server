import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { VerificationFrequencyBodyDto } from './verification-frequency.dto';

export class CreateChallengeDto {
  @ApiProperty({ example: '아침 러닝', maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: '소개' })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  description!: string;

  @ApiProperty({ description: '시작일 YYYY-MM-DD', example: '2026-05-01' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @ApiProperty({ minimum: 1, example: 4 })
  @IsInt()
  @Min(1)
  durationWeeks!: number;

  @ApiProperty({ type: VerificationFrequencyBodyDto })
  @ValidateNested()
  @Type(() => VerificationFrequencyBodyDto)
  verificationFrequency!: VerificationFrequencyBodyDto;

  @ApiProperty({ description: '인증 방법 설명' })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  verificationMethodDescription!: string;

  @ApiProperty({
    description: '보증금 XRP (문자열 십진)',
    example: '10.000000',
  })
  @IsString()
  @Matches(/^\d{1,18}(\.\d{1,18})?$/)
  depositXrp!: string;
}
