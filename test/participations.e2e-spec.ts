import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Participations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-part-${Date.now()}`;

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
    await prisma.verificationSubmission.deleteMany({
      where: { participation: { user: { email: { startsWith: tag } } } },
    });
    await prisma.verificationSlot.deleteMany({
      where: { participation: { user: { email: { startsWith: tag } } } },
    });
    await prisma.escrowPrepare.deleteMany({
      where: { participation: { user: { email: { startsWith: tag } } } },
    });
    await prisma.participation.deleteMany({
      where: { user: { email: { startsWith: tag } } },
    });
    await prisma.challenge.deleteMany({
      where: { title: { startsWith: tag } },
    });
    await prisma.user.deleteMany({
      where: { email: { startsWith: tag } },
    });
    await app.close();
  });

  async function auth(suffix: string) {
    const email = `${tag}-${suffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: 'P' })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password11' })
      .expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      headers: { Authorization: `Bearer ${login.body.accessToken}` },
      userId: user.id,
    };
  }

  it('POST /participations, GET me, GET :id; duplicate 409; ended 409', async () => {
    const { headers, userId } = await auth('one');

    const ch = await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .set(headers)
      .send({
        title: `${tag}-open`,
        description: 'd',
        startDate: '2032-01-01',
        durationWeeks: 2,
        verificationFrequency: { type: 'DAILY' },
        verificationMethodDescription: 'm',
        depositXrp: '1',
      })
      .expect(201);

    const create = await request(app.getHttpServer())
      .post('/api/v1/participations')
      .set(headers)
      .send({ challengeId: ch.body.id })
      .expect(201);

    expect(create.body).toMatchObject({
      userId,
      challengeId: ch.body.id,
      status: 'PENDING_DEPOSIT',
    });

    await request(app.getHttpServer())
      .post('/api/v1/participations')
      .set(headers)
      .send({ challengeId: ch.body.id })
      .expect(409);

    const list = await request(app.getHttpServer())
      .get('/api/v1/participations/me')
      .set(headers)
      .expect(200);

    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.some((p: { id: string }) => p.id === create.body.id)).toBe(
      true,
    );

    const filtered = await request(app.getHttpServer())
      .get('/api/v1/participations/me?status=PENDING_DEPOSIT')
      .set(headers)
      .expect(200);

    expect(
      filtered.body.every((p: { status: string }) => p.status === 'PENDING_DEPOSIT'),
    ).toBe(true);

    const one = await request(app.getHttpServer())
      .get(`/api/v1/participations/${create.body.id}`)
      .set(headers)
      .expect(200);

    expect(one.body.verificationSummary.totalSlots).toBeGreaterThan(0);
    expect(one.body.verificationSummary.nextOpenSlotIndex).toBeNull();
    expect(one.body.escrow).toMatchObject({
      ledgerTxHash: null,
      preparedAt: null,
      confirmedAt: null,
    });

    const ended = await prisma.challenge.create({
      data: {
        creatorId: userId,
        title: `${tag}-ended`,
        description: 'd',
        startDate: new Date('2019-01-01T00:00:00.000Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
        verificationMethodDescription: 'm',
        depositXrp: '1',
        endsAt: new Date('2019-01-08T23:59:59.999Z'),
        status: 'ENDED',
      },
    });

    const joinEnded = await request(app.getHttpServer())
      .post('/api/v1/participations')
      .set(headers)
      .send({ challengeId: ended.id })
      .expect(409);

    expect(joinEnded.body.code).toBe('CHALLENGE_ALREADY_ENDED');
  });

  it('GET /participations/me returns 401 without token', async () => {
    await request(app.getHttpServer()).get('/api/v1/participations/me').expect(401);
  });
});
