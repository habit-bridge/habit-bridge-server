import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import {
  LoginDto,
  LoginResponseDto,
  RegisterDto,
  RegisterResponseDto,
} from './dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '회원가입', description: '이메일·비밀번호로 계정을 생성합니다.' })
  @ApiCreatedResponse({
    description: '생성됨',
    type: RegisterResponseDto,
  })
  @ApiBadRequestResponse({ description: '유효성 검사 실패' })
  @ApiConflictResponse({
    description: '이미 등록된 이메일',
    schema: {
      example: {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'Email already registered',
      },
    },
  })
  async register(@Body() dto: RegisterDto): Promise<RegisterResponseDto> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '로그인', description: 'JWT 액세스 토큰을 발급합니다.' })
  @ApiOkResponse({
    description: '성공',
    type: LoginResponseDto,
  })
  @ApiBadRequestResponse({ description: '유효성 검사 실패' })
  @ApiUnauthorizedResponse({
    description: '이메일 또는 비밀번호 불일치',
    schema: {
      example: {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      },
    },
  })
  async login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(dto);
  }
}
