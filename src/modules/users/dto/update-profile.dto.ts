import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  displayName?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'null이면 XRPL 주소 제거. 빈 문자열은 null로 처리.',
  })
  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @IsString()
  @MaxLength(64)
  @Matches(/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/, {
    message: 'Invalid XRPL classic address',
  })
  xrplAddress?: string | null;
}
