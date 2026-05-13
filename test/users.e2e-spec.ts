import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

const VALID_XRPL = 'rPT1Sjq2YGrBMTttX4GZHjKu9dyfzbpAYe';

describe('Users (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-users-${Date.now()}`;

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
      where: { email: { startsWith: tag } },
    });
    await app.close();
  });

  async function registerAndLogin(suffix: string) {
    const email = `${tag}-${suffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: 'U' })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password11' })
      .expect(200);
    const row = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      headers: { Authorization: `Bearer ${login.body.accessToken}` },
      email,
      userId: row.id,
    };
  }

  it('GET /users/me without token returns 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
  });

  it('GET /users/me and PATCH /users/me update profile', async () => {
    const { headers, email, userId } = await registerAndLogin('a');

    const me1 = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set(headers)
      .expect(200);

    expect(me1.body).toMatchObject({
      id: userId,
      email,
      displayName: 'U',
      xrplAddress: null,
    });

    const me2 = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(headers)
      .send({ displayName: '새닉', xrplAddress: VALID_XRPL })
      .expect(200);

    expect(me2.body).toMatchObject({
      id: userId,
      email,
      displayName: '새닉',
      xrplAddress: VALID_XRPL,
    });

    const me3 = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set(headers)
      .expect(200);

    expect(me3.body.displayName).toBe('새닉');
    expect(me3.body.xrplAddress).toBe(VALID_XRPL);

    const cleared = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(headers)
      .send({ xrplAddress: null })
      .expect(200);

    expect(cleared.body.xrplAddress).toBeNull();
  });

  it('PATCH /users/me duplicate xrplAddress returns 409', async () => {
    const first = await registerAndLogin('dup-a');
    const second = await registerAndLogin('dup-b');

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(first.headers)
      .send({ xrplAddress: VALID_XRPL })
      .expect(200);

    const res = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(second.headers)
      .send({ xrplAddress: VALID_XRPL })
      .expect(409);

    expect(res.body.code).toBe('CONFLICT');
  });

  it('PATCH /users/me invalid xrplAddress returns 400', async () => {
    const { headers } = await registerAndLogin('bad-xrpl');

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set(headers)
      .send({ xrplAddress: 'bad' })
      .expect(400);
  });
});
