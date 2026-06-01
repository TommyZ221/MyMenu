import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: { user: { findUnique: jest.Mock; create: jest.Mock } };
  let jwt: { signAsync: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('test-token') };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('creates a new user when username is available', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'u1', username: 'alice' });
      const result = await service.register({ username: 'alice', password: 'password123' });
      expect(result.accessToken).toBe('test-token');
      expect(result.user).toEqual({ id: 'u1', username: 'alice' });
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ username: 'alice' }),
        select: { id: true, username: true },
      });
    });

    it('throws ConflictException when username is taken', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', username: 'alice' });
      await expect(service.register({ username: 'alice', password: 'password123' }))
        .rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('returns token for valid credentials', async () => {
      const hash = await bcrypt.hash('password123', 4);
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', username: 'alice', passwordHash: hash });
      const result = await service.login({ username: 'alice', password: 'password123' });
      expect(result.accessToken).toBe('test-token');
    });

    it('throws UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.login({ username: 'alice', password: 'password123' }))
        .rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is invalid', async () => {
      const hash = await bcrypt.hash('correct', 4);
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', username: 'alice', passwordHash: hash });
      await expect(service.login({ username: 'alice', password: 'wrong' }))
        .rejects.toThrow(UnauthorizedException);
    });
  });
});
