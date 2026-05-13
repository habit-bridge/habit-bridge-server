import { Body, Controller, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import {
  PrepareEscrowDto,
  PrepareEscrowResponseDto,
  SubmitEscrowDto,
  SubmitEscrowResponseDto,
} from './dto';
import { EscrowService } from './escrow.service';

@ApiTags('escrow')
@Controller('escrow')
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) {}

  @Post('prepare')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '에스크로 Prepare',
    description:
      '참여가 PENDING_DEPOSIT일 때만 가능. 동일 참여에 유효한 PENDING prepare가 있으면 같은 prepareId를 반환합니다.',
  })
  @ApiOkResponse({ type: PrepareEscrowResponseDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: '상태 불가 또는 챌린지 종료',
    schema: {
      examples: {
        state: {
          value: {
            statusCode: 409,
            code: 'PARTICIPATION_INVALID_STATE',
            message: 'Prepare is only allowed when participation is PENDING_DEPOSIT',
          },
        },
        ended: {
          value: {
            statusCode: 409,
            code: 'CHALLENGE_ALREADY_ENDED',
            message: 'Challenge has already ended',
          },
        },
      },
    },
  })
  async prepare(
    @Body() dto: PrepareEscrowDto,
    @CurrentUser() user: AuthUser,
  ): Promise<PrepareEscrowResponseDto> {
    return this.escrowService.prepare(dto, user);
  }

  @Post('submit')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '에스크로 Submit',
    description:
      'signedTxBlob 또는 xummPayloadUuid 제공. ESCROW_SYNC_CONFIRM=true(기본)이면 즉시 ACTIVE + mock ledgerTxHash(200). false면 202 + DEPOSIT_SUBMITTED.',
  })
  @ApiOkResponse({
    description: '동기 확인 완료',
    type: SubmitEscrowResponseDto,
  })
  @ApiResponse({
    status: 202,
    description: '비동기 접수',
    type: SubmitEscrowResponseDto,
  })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  async submit(
    @Body() dto: SubmitEscrowDto,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: false }) res: Response,
  ): Promise<void> {
    const out = await this.escrowService.submit(dto, user.userId);
    res.status(out.statusCode).json(out.body);
  }
}
