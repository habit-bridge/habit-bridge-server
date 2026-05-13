import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** multipart에서 slotIndex는 문자열로 오므로 숫자로 변환 */
export class UploadVerificationFormDto {
  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  slotIndex!: number;
}
