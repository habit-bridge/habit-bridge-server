import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserMeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiPropertyOptional({ nullable: true, maxLength: 100 })
  displayName!: string | null;

  @ApiPropertyOptional({ nullable: true })
  xrplAddress!: string | null;
}
