import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestApp, cleanDatabase } from './test-utils';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    app = await createTestApp();
  });

  afterAll(async () => {
    await cleanDatabase(prisma);
    await prisma.$disconnect();
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(prisma);
  });

  describe('POST /api/auth/register', () => {
    it('creates a new user and returns access token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password123' })
        .expect(201);
      expect(res.body.accessToken).toBeDefined();
      expect(typeof res.body.accessToken).toBe('string');
      expect(res.body.user).toEqual({ id: expect.any(String), username: 'alice' });
    });

    it('rejects duplicate username with 409', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password123' })
        .expect(201);
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password456' })
        .expect(409);
    });

    it('rejects short username with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'ab', password: 'password123' })
        .expect(400);
    });

    it('rejects short password with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'short' })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password123' })
        .expect(201);
    });

    it('returns access token for valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'alice', password: 'password123' })
        .expect(201);
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.user.username).toBe('alice');
    });

    it('rejects wrong password with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'alice', password: 'wrongpassword' })
        .expect(401);
    });

    it('rejects unknown user with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ username: 'nobody', password: 'password123' })
        .expect(401);
    });
  });

  describe('GET /api/auth/me', () => {
    let token: string;

    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password123' })
        .expect(201);
      token = res.body.accessToken;
    });

    it('returns the current user when token is valid', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body.user.username).toBe('alice');
    });

    it('rejects missing token with 401', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);
    });

    it('rejects invalid token with 401', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here')
        .expect(401);
    });
  });
});
