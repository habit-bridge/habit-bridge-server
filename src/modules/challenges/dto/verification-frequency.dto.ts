import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VerificationFrequencyType } from '@prisma/client';
import { IsDefined, IsEnum, IsInt, Max, Min, ValidateIf } from 'class-validator';

export class VerificationFrequencyBodyDto {
  @ApiProperty({
    enum: VerificationFrequencyType,
    example: VerificationFrequencyType.WEEKLY,
  })
  @IsEnum(VerificationFrequencyType)
  type!: VerificationFrequencyType;

  @ApiPropertyOptional({
    description: 'type이 WEEKLY일 때 필수 (1~7)',
    minimum: 1,
    maximum: 7,
    example: 3,
  })
  @ValidateIf((o: VerificationFrequencyBodyDto) => o.type === 'WEEKLY')
  @IsDefined({ message: 'timesPerWeek is required when type is WEEKLY' })
  @IsInt()
  @Min(1)
  @Max(7)
  timesPerWeek?: number;
}
