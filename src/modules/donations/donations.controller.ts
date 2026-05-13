import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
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
import {
  DonationsListResponseDto,
  ListDonationsQueryDto,
} from './dto';
import { DonationsService } from './donations.service';

@ApiTags('donations')
@Controller('donations')
export class DonationsController {
  constructor(private readonly donationsService: DonationsService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '내 기부 이력',
    description: 'Donation.userId가 현재 사용자인 기록만 반환합니다.',
  })
  @ApiOkResponse({ type: DonationsListResponseDto })
  @ApiUnauthorizedResponse()
  async findMine(
    @CurrentUser() user: AuthUser,
  ): Promise<DonationsListResponseDto> {
    return this.donationsService.findMine(user.userId);
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '기부 이벤트 목록',
    description:
      '필터: challengeId, userId, attribution. 인증 없이 조회 가능(선택 Bearer).',
  })
  @ApiOkResponse({ type: DonationsListResponseDto })
  async findAll(
    @Query() query: ListDonationsQueryDto,
  ): Promise<DonationsListResponseDto> {
    return this.donationsService.findAll(query);
  }
}
