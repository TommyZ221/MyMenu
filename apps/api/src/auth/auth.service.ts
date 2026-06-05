import { Injectable, ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { seedDefaults } from '../seed/default-data';

export interface AuthResult {
  accessToken: string;
  user: { id: string; username: string; role: string };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({ where: { username: dto.username } });
    if (existing) {
      throw new ConflictException('Username already taken');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { username: dto.username, passwordHash },
      select: { id: true, username: true, role: true },
    });
    const accessToken = await this.signToken(user.id, user.username, user.role);
    try { await seedDefaults(this.prisma, user.id); } catch { console.warn('Failed to seed defaults for user', user.id); }
    return { accessToken, user };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { username: dto.username } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const accessToken = await this.signToken(user.id, user.username, user.role);
    try { await seedDefaults(this.prisma, user.id); } catch { console.warn('Failed to seed defaults for user', user.id); }
    return {
      accessToken,
      user: { id: user.id, username: user.username, role: user.role },
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const valid = await bcrypt.compare(dto.oldPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid old password');
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  async findOrCreateOAuthUser(username: string) {
    const baseUsername = username.replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 20);
    let user = await this.prisma.user.findUnique({ where: { username: baseUsername } });
    if (!user) {
      const passwordHash = await bcrypt.hash(Math.random().toString(36), 10);
      user = await this.prisma.user.create({
        data: { username: baseUsername, passwordHash },
      });
      try { await seedDefaults(this.prisma, user.id); } catch { console.warn('Failed to seed defaults for oauth user', user.id); }
    }
    return { id: user.id, username: user.username, role: user.role };
  }

  async signToken(userId: string, username: string, role: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId, username, role });
  }
}
