import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthRateLimitGuard } from '../common/rate-limit.guard';
import type { AuthenticatedRequest } from '../common/types';
import { AuthService } from './auth.service';
import { ChangePasswordDto, LoginDto, OkResponseDto, RegisterDto, UpdateProfileDto, UserEnvelopeDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @UseGuards(AuthRateLimitGuard)
  @ApiCreatedResponse({ type: UserEnvelopeDto })
  async register(@Body() body: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(body);
    response.cookie(this.auth.cookieName(), result.token, this.auth.cookieOptions());
    return { user: result.user };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthRateLimitGuard)
  @ApiOkResponse({ type: UserEnvelopeDto })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body);
    response.cookie(this.auth.cookieName(), result.token, this.auth.cookieOptions());
    return { user: result.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: OkResponseDto })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(this.auth.cookieName(), { ...this.auth.cookieOptions(), maxAge: 0 });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({ type: UserEnvelopeDto })
  me(@Req() request: AuthenticatedRequest) { return this.auth.currentUser(request); }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiOkResponse({ type: UserEnvelopeDto })
  updateProfile(@Req() request: AuthenticatedRequest, @Body() body: UpdateProfileDto) {
    return this.auth.updateProfile(request, body);
  }

  @Patch('password')
  @UseGuards(JwtAuthGuard, AuthRateLimitGuard)
  @ApiOkResponse({ type: OkResponseDto })
  changePassword(@Req() request: AuthenticatedRequest, @Body() body: ChangePasswordDto) {
    return this.auth.changePassword(request, body);
  }
}
