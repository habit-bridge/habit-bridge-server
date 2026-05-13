import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com', description: '로그인 이메일 (unique)' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'password123', minLength: 8, description: '비밀번호 (최소 8자)' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({
    example: '홍길동',
    description: '기부 표기용 이름 (선택)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  displayName?: string;
}
