import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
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
import { UpdateProfileDto, UserMeResponseDto } from './dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: '내 프로필', description: '로그인한 사용자 프로필을 반환합니다.' })
  @ApiOkResponse({ type: UserMeResponseDto })
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  async getMe(@CurrentUser() user: AuthUser): Promise<UserMeResponseDto> {
    return this.usersService.getMe(user.userId);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: '프로필 수정',
    description:
      'displayName, xrplAddress를 부분 갱신합니다. xrplAddress에 null을내면 주소를 제거합니다.',
  })
  @ApiBody({ type: UpdateProfileDto })
  @ApiOkResponse({ type: UserMeResponseDto })
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: '다른 사용자가 이미 사용 중인 XRPL 주소',
    schema: {
      example: {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'XRPL address already in use',
      },
    },
  })
  async patchMe(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserMeResponseDto> {
    return this.usersService.updateMe(user.userId, dto);
  }
}
