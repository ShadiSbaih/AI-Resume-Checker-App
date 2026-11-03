import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcrypt';
import type { Model } from 'mongoose';
import type { UserRecord } from '../database/schemas';
import { AuthenticatedRequest } from '../common/types';
import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel('User') private readonly users: Model<UserRecord>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findOne({ email }).exec()) throw new ConflictException('Email already registered');
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await this.users.create({ name: input.name.trim(), email, passwordHash });
    return { user: user.toJSON(), token: await this.issueToken(user.id) };
  }

  async login(input: LoginDto) {
    const user = await this.users.findOne({ email: input.email.trim().toLowerCase() }).select('+passwordHash').exec();
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) throw new UnauthorizedException('Invalid credentials');
    return { user: user.toJSON(), token: await this.issueToken(user.id) };
  }

  async currentUser(request: AuthenticatedRequest) {
    return { user: request.user.toJSON() };
  }

  async updateProfile(request: AuthenticatedRequest, input: UpdateProfileDto) {
    request.user.name = input.name.trim();
    await request.user.save();
    return { user: request.user.toJSON() };
  }

  async changePassword(request: AuthenticatedRequest, input: ChangePasswordDto) {
    const user = await this.users.findById(request.user.id).select('+passwordHash').exec();
    if (!user) throw new UnauthorizedException('Session no longer valid');
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) throw new UnauthorizedException('Current password is incorrect');
    user.passwordHash = await bcrypt.hash(input.newPassword, 12);
    await user.save();
    return { ok: true };
  }

  cookieName(): string {
    return this.config.get<string>('COOKIE_NAME', 'arr_token');
  }

  cookieOptions() {
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    return { httpOnly: true, secure: isProd, sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax', maxAge: 7 * 24 * 60 * 60 * 1000, path: '/' };
  }

  private issueToken(userId: string) {
    return this.jwt.signAsync({ sub: userId });
  }
}
