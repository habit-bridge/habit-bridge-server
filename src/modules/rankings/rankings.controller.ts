import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  DonationRankingsResponseDto,
  SuccessRankingsResponseDto,
} from './dto';
import { RankingsService } from './rankings.service';

@ApiTags('rankings')
@Controller('rankings')
export class RankingsController {
  constructor(private readonly rankingsService: RankingsService) {}

  @Get('donations/top')
  @ApiOperation({
    summary: '기부 금액 TOP 10',
    description:
      'Donation 중 attribution=USER 이고 userId가 있는 건만 합산합니다. 동률 시 userId 오름차순으로 순위를 붙입니다.',
  })
  @ApiOkResponse({ type: DonationRankingsResponseDto })
  async donationsTop(): Promise<DonationRankingsResponseDto> {
    return this.rankingsService.getDonationsTop();
  }

  @Get('success/top')
  @ApiOperation({
    summary: '챌린지 성공 횟수 TOP 10',
    description:
      'Participation.status = COMPLETED_SUCCESS 건수를 사용자별로 집계합니다.',
  })
  @ApiOkResponse({ type: SuccessRankingsResponseDto })
  async successTop(): Promise<SuccessRankingsResponseDto> {
    return this.rankingsService.getSuccessTop();
  }
}
