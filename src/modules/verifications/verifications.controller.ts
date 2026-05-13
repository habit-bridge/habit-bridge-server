import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Express } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import {
  UploadVerificationFormDto,
  VerificationSlotsResponseDto,
  VerificationUploadResponseDto,
} from './dto';
import { VerificationsService } from './verifications.service';

const imageMime = /^image\/(jpeg|png|webp|gif)$/;

@ApiTags('verifications')
@Controller('participations')
export class VerificationsController {
  constructor(private readonly verificationsService: VerificationsService) {}

  @Get(':participationId/verification-slots')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '인증 슬롯 목록',
    description:
      '참여가 ACTIVE일 때만 사용 가능합니다. 최초 조회 시 슬롯이 DB에 생성됩니다.',
  })
  @ApiOkResponse({ type: VerificationSlotsResponseDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse({
    description: '타인 참여 또는 ACTIVE 아님',
    schema: {
      examples: {
        notActive: {
          value: {
            statusCode: 403,
            code: 'PARTICIPATION_NOT_ACTIVE',
            message: 'Participation must be ACTIVE for verifications',
          },
        },
      },
    },
  })
  @ApiNotFoundResponse()
  async getSlots(
    @Param('participationId', ParseUUIDPipe) participationId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<VerificationSlotsResponseDto> {
    return this.verificationsService.getVerificationSlots(
      participationId,
      user,
    );
  }

  @Post(':participationId/verifications')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.CREATED)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'slotIndex'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'image/*' },
        slotIndex: { type: 'integer', minimum: 0 },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!imageMime.test(file.mimetype)) {
          cb(
            new BadRequestException({
              code: 'BAD_REQUEST',
              message:
                'Only image/jpeg, image/png, image/webp, image/gif allowed',
            }),
            false,
          );
          return;
        }
        cb(null, true);
      },
      storage: diskStorage({
        destination: (req, _file, cb) => {
          const pid = (req.params as { participationId: string })
            .participationId;
          const dir = join(
            process.cwd(),
            'uploads',
            'verifications',
            pid,
          );
          mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase() || '.bin';
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
    }),
  )
  @ApiOperation({
    summary: '사진 인증 업로드',
    description: 'multipart: file + slotIndex. 슬롯이 OPEN(PENDING)일 때만 가능.',
  })
  @ApiCreatedResponse({ type: VerificationUploadResponseDto })
  @ApiConflictResponse({
    description: '이미 제출된 슬롯 또는 마감된 슬롯',
    schema: {
      examples: {
        submitted: {
          value: {
            statusCode: 409,
            code: 'CONFLICT',
            message: 'This slot already has a submission',
          },
        },
        missed: {
          value: {
            statusCode: 409,
            code: 'SLOT_MISSED',
            message: 'This verification window has passed',
          },
        },
      },
    },
  })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  async upload(
    @Param('participationId', ParseUUIDPipe) participationId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadVerificationFormDto,
  ): Promise<VerificationUploadResponseDto> {
    return this.verificationsService.uploadVerification(
      participationId,
      user,
      dto,
      file,
    );
  }

  @Get(':participationId/verifications/submissions/:submissionId/image')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '업로드된 인증 이미지 다운로드',
    description: 'imageUrl로 접근. 소유자만 조회 가능.',
  })
  @ApiOkResponse({
    description: '바이너리 이미지 스트림',
    content: { 'image/*': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  async getSubmissionImage(
    @Param('participationId', ParseUUIDPipe) participationId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.verificationsService.getSubmissionImageStreamable(
      participationId,
      submissionId,
      user,
    );
  }
}
