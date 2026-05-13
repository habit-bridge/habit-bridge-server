import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

export class ListChallengesQueryDto {
  @ApiPropertyOptional({
    description:
      '쉼표로 구분: SCHEDULED, ACTIVE, ENDED (날짜 기준 동적 판정)',
    example: 'ACTIVE,ENDED',
  })
  @IsOptional()
  @IsString()
  @Matches(/^(SCHEDULED|ACTIVE|ENDED)(,(SCHEDULED|ACTIVE|ENDED))*$/)
  status?: string;

  @ApiPropertyOptional({
    description: 'me일 때 로그인 필요 — 내가 참여 중인 챌린지만',
    enum: ['me'],
  })
  @IsOptional()
  @IsIn(['me'])
  participating?: 'me';
}
