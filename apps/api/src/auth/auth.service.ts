import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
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

  private signToken(userId: string, username: string, role: string): Promise<string> {
    return this.jwt.signAsync({ sub: userId, username, role });
  }
}
