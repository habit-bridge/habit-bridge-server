import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
  CreateParticipationDto,
  ListParticipationsQueryDto,
  ParticipationCreatedResponseDto,
  ParticipationDetailResponseDto,
} from './dto';
import { ParticipationsService } from './participations.service';

@ApiTags('participations')
@Controller('participations')
export class ParticipationsController {
  constructor(private readonly participationsService: ParticipationsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '챌린지 참여 생성',
    description: '에스크로 대기(PENDING_DEPOSIT) 상태로 참여를 만듭니다.',
  })
  @ApiCreatedResponse({ type: ParticipationCreatedResponseDto })
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse({ description: '챌린지 없음' })
  @ApiConflictResponse({
    description: '종료된 챌린지 또는 중복 참여',
    schema: {
      examples: {
        ended: {
          value: {
            statusCode: 409,
            code: 'CHALLENGE_ALREADY_ENDED',
            message: 'Cannot join an ended challenge',
          },
        },
        dup: {
          value: {
            statusCode: 409,
            code: 'CONFLICT',
            message: 'Already participating in this challenge',
          },
        },
      },
    },
  })
  async create(
    @Body() dto: CreateParticipationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ParticipationCreatedResponseDto> {
    return this.participationsService.create(dto, user);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '내 참여 목록',
    description: 'status 쿼리로 ParticipationStatus 필터(쉼표 구분)',
  })
  @ApiOkResponse({ type: ParticipationCreatedResponseDto, isArray: true })
  @ApiUnauthorizedResponse()
  @ApiBadRequestResponse({ description: 'status 쿼리 형식 오류' })
  async findMine(
    @Query() query: ListParticipationsQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ParticipationCreatedResponseDto[]> {
    return this.participationsService.findMine(query, user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '참여 단건',
    description: 'verificationSummary, escrow 요약 포함',
  })
  @ApiOkResponse({ type: ParticipationDetailResponseDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ParticipationDetailResponseDto> {
    return this.participationsService.findOne(id, user);
  }
}
