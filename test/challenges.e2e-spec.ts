import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Challenges (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-ch-${Date.now()}`;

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
    await prisma.challenge.deleteMany({
      where: { title: { startsWith: tag } },
    });
    await prisma.user.deleteMany({
      where: { email: { startsWith: tag } },
    });
    await app.close();
  });

  async function authHeader(): Promise<{ Authorization: string }> {
    const email = `${tag}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: '챌린저' })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password11' })
      .expect(200);

    return { Authorization: `Bearer ${login.body.accessToken}` };
  }

  it('POST /challenges returns 401 without token', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .send({
        title: `${tag}-t`,
        description: 'desc',
        startDate: '2030-01-01',
        durationWeeks: 2,
        verificationFrequency: { type: 'DAILY' },
        verificationMethodDescription: '사진',
        depositXrp: '5',
      })
      .expect(401);
  });

  it('creates, lists, gets one, filters status; participating=me requires auth', async () => {
    const headers = await authHeader();

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .set(headers)
      .send({
        title: `${tag}-challenge`,
        description: '설명',
        startDate: '2030-06-01',
        durationWeeks: 4,
        verificationFrequency: { type: 'WEEKLY', timesPerWeek: 3 },
        verificationMethodDescription: '날짜가 보이게',
        depositXrp: '10.5',
      })
      .expect(201);

    expect(createRes.body).toMatchObject({
      title: `${tag}-challenge`,
      durationWeeks: 4,
      verificationFrequency: { type: 'WEEKLY', timesPerWeek: 3 },
      depositXrp: '10.500000',
      status: 'SCHEDULED',
    });
    expect(createRes.body.endsAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const id = createRes.body.id as string;

    const list = await request(app.getHttpServer())
      .get('/api/v1/challenges')
      .expect(200);

    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.some((c: { id: string }) => c.id === id)).toBe(true);

    const one = await request(app.getHttpServer())
      .get(`/api/v1/challenges/${id}`)
      .expect(200);

    expect(one.body.id).toBe(id);
    expect(one.body.activeParticipantCount).toBe(0);

    const scheduled = await request(app.getHttpServer())
      .get('/api/v1/challenges?status=SCHEDULED')
      .expect(200);

    const ours = scheduled.body.find((c: { id: string }) => c.id === id);
    expect(ours).toBeTruthy();
    expect(ours.status).toBe('SCHEDULED');

    await request(app.getHttpServer())
      .get('/api/v1/challenges?participating=me')
      .expect(401);

    const mine = await request(app.getHttpServer())
      .get('/api/v1/challenges?participating=me')
      .set(headers)
      .expect(200);

    expect(Array.isArray(mine.body)).toBe(true);
    expect(mine.body.some((c: { id: string }) => c.id === id)).toBe(false);
  });

  it('returns 404 for unknown challenge id', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/challenges/550e8400-e29b-41d4-a716-446655440099')
      .expect(404);
  });
});
