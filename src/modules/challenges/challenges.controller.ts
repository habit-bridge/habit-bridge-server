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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ChallengesService } from './challenges.service';
import {
  ChallengeResponseDto,
  CreateChallengeDto,
  ListChallengesQueryDto,
  VerificationFrequencyDailyDto,
  VerificationFrequencyWeeklyDto,
} from './dto';

@ApiTags('challenges')
@ApiExtraModels(
  VerificationFrequencyDailyDto,
  VerificationFrequencyWeeklyDto,
  ChallengeResponseDto,
)
@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challengesService: ChallengesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '챌린지 생성',
    description: '로그인한 사용자가 챌린지를 생성합니다.',
  })
  @ApiCreatedResponse({
    description: '생성됨',
    type: ChallengeResponseDto,
  })
  @ApiUnauthorizedResponse({ description: '미로그인 또는 토큰 무효' })
  async create(
    @Body() dto: CreateChallengeDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ChallengeResponseDto> {
    return this.challengesService.create(dto, user.userId);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '챌린지 목록',
    description:
      '공개 목록. `participating=me` 사용 시 Authorization Bearer 필요.',
  })
  @ApiOkResponse({ type: ChallengeResponseDto, isArray: true })
  @ApiUnauthorizedResponse({
    description: 'participating=me 인데 비로그인',
    schema: {
      example: {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Authentication required when participating=me',
      },
    },
  })
  async findAll(
    @Query() query: ListChallengesQueryDto,
    @CurrentUser() user?: AuthUser,
  ): Promise<ChallengeResponseDto[]> {
    return this.challengesService.findAll(query, user);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '챌린지 단건',
    description: '상세 + activeParticipantCount(참여 진행 중 인원)',
  })
  @ApiOkResponse({ type: ChallengeResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ChallengeResponseDto> {
    return this.challengesService.findOne(id);
  }
}
