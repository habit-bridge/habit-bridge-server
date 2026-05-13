import { ApiProperty } from '@nestjs/swagger';

export class VerificationUploadResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  participationId!: string;

  @ApiProperty()
  slotIndex!: number;

  @ApiProperty({
    description: '이미지 URL (GET으로 다운로드 가능, Bearer 필요)',
    example: 'http://localhost:3000/api/v1/participations/.../verifications/submissions/.../image',
  })
  imageUrl!: string;

  @ApiProperty()
  submittedAt!: string;

  @ApiProperty({ enum: ['RECORDED'] })
  status!: 'RECORDED';
}
