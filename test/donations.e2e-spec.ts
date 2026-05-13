import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Donations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-don-${Date.now()}`;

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
    await prisma.donation.deleteMany({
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

  async function register(emailSuffix: string) {
    const email = `${tag}-${emailSuffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: emailSuffix })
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

  it('lists donations with filters and /me', async () => {
    const u1 = await register('a');
    const u2 = await register('b');

    const ch = await prisma.challenge.create({
      data: {
        creatorId: u1.userId,
        title: `${tag}-ch`,
        description: 'd',
        startDate: new Date('2035-01-01T00:00:00.000Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
        verificationMethodDescription: 'm',
        depositXrp: '10',
        endsAt: new Date('2035-01-08T23:59:59.999Z'),
        status: 'SCHEDULED',
      },
    });

    const part1 = await prisma.participation.create({
      data: {
        userId: u1.userId,
        challengeId: ch.id,
        status: 'COMPLETED_SUCCESS',
      },
    });

    const part2 = await prisma.participation.create({
      data: {
        userId: u2.userId,
        challengeId: ch.id,
        status: 'COMPLETED_FAIL',
      },
    });

    await prisma.donation.create({
      data: {
        participationId: part1.id,
        challengeId: ch.id,
        userId: u1.userId,
        attribution: 'USER',
        attributedDisplayName: '기부자A',
        amountXrp: '10',
      },
    });

    await prisma.donation.create({
      data: {
        participationId: part2.id,
        challengeId: ch.id,
        userId: null,
        attribution: 'SERVICE',
        attributedDisplayName: 'Habit Bridge',
        amountXrp: '10',
      },
    });

    const publicList = await request(app.getHttpServer())
      .get('/api/v1/donations')
      .expect(200);

    expect(Array.isArray(publicList.body.items)).toBe(true);
    expect(publicList.body.items.length).toBeGreaterThanOrEqual(2);

    const byChallenge = await request(app.getHttpServer())
      .get(`/api/v1/donations?challengeId=${ch.id}`)
      .expect(200);

    expect(byChallenge.body.items.every((i: { challengeId: string }) => i.challengeId === ch.id)).toBe(
      true,
    );

    const serviceOnly = await request(app.getHttpServer())
      .get('/api/v1/donations?attribution=SERVICE')
      .expect(200);

    expect(
      serviceOnly.body.items.some(
        (i: { participationId: string }) => i.participationId === part2.id,
      ),
    ).toBe(true);

    const mine = await request(app.getHttpServer())
      .get('/api/v1/donations/me')
      .set(u1.headers)
      .expect(200);

    expect(mine.body.items.some((i: { userId: string }) => i.userId === u1.userId)).toBe(
      true,
    );
    expect(mine.body.items.some((i: { userId: string | null }) => i.userId === null)).toBe(
      false,
    );

    await request(app.getHttpServer()).get('/api/v1/donations/me').expect(401);
  });
});
