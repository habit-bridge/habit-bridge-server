import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateParticipationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  challengeId!: string;
}
