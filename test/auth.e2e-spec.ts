import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const emailPrefix = `e2e-auth-${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: emailPrefix } },
    });
    await app.close();
  });

  describe('POST /api/v1/auth/register', () => {
    it('creates a user and returns 201 with id, email, displayName', async () => {
      const email = `${emailPrefix}-reg@example.com`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email,
          password: 'secretpass1',
          displayName: '테스트유저',
        })
        .expect(201);

      expect(res.body).toMatchObject({
        email,
        displayName: '테스트유저',
      });
      expect(res.body.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });

    it('returns 409 when email already exists', async () => {
      const email = `${emailPrefix}-dup@example.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'secretpass1' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'secretpass2' })
        .expect(409);

      expect(res.body.code).toBe('CONFLICT');
    });

    it('returns 400 when body is invalid', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'not-an-email', password: 'short' })
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    const loginEmail = `${emailPrefix}-login@example.com`;

    beforeAll(async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: loginEmail,
          password: 'correctpassword1',
        })
        .expect(201);
    });

    it('returns accessToken, tokenType, expiresIn', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: loginEmail, password: 'correctpassword1' })
        .expect(200);

      expect(res.body).toMatchObject({
        tokenType: 'Bearer',
      });
      expect(typeof res.body.accessToken).toBe('string');
      expect(res.body.accessToken.length).toBeGreaterThan(20);
      expect(typeof res.body.expiresIn).toBe('number');
      expect(res.body.expiresIn).toBeGreaterThan(0);
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: loginEmail, password: 'wrongpassword1' })
        .expect(401);

      expect(res.body.code).toBe('UNAUTHORIZED');
    });
  });
});
