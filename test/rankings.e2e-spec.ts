import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Rankings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-rank-${Date.now()}`;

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

  async function register(emailSuffix: string, displayName: string) {
    const email = `${tag}-${emailSuffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'password11' })
      .expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    return { userId: user.id };
  }

  it('returns donations top and success top without auth', async () => {
    const u1 = await register('r1', '랭커1');
    const u2 = await register('r2', '랭커2');

    const ch = await prisma.challenge.create({
      data: {
        creatorId: u1.userId,
        title: `${tag}-ch`,
        description: 'd',
        startDate: new Date('2036-01-01T00:00:00.000Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
        verificationMethodDescription: 'm',
        depositXrp: '5',
        endsAt: new Date('2036-01-08T23:59:59.999Z'),
        status: 'SCHEDULED',
      },
    });

    const ch2 = await prisma.challenge.create({
      data: {
        creatorId: u1.userId,
        title: `${tag}-ch2`,
        description: 'd',
        startDate: new Date('2036-02-01T00:00:00.000Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
        verificationMethodDescription: 'm',
        depositXrp: '5',
        endsAt: new Date('2036-02-08T23:59:59.999Z'),
        status: 'SCHEDULED',
      },
    });

    const p1 = await prisma.participation.create({
      data: {
        userId: u1.userId,
        challengeId: ch.id,
        status: 'COMPLETED_SUCCESS',
      },
    });
    const p2 = await prisma.participation.create({
      data: {
        userId: u2.userId,
        challengeId: ch.id,
        status: 'COMPLETED_SUCCESS',
      },
    });
    const p3 = await prisma.participation.create({
      data: {
        userId: u2.userId,
        challengeId: ch2.id,
        status: 'COMPLETED_SUCCESS',
      },
    });

    await prisma.donation.create({
      data: {
        participationId: p1.id,
        challengeId: ch.id,
        userId: u1.userId,
        attribution: 'USER',
        attributedDisplayName: '랭커1',
        amountXrp: '100',
      },
    });
    await prisma.donation.create({
      data: {
        participationId: p2.id,
        challengeId: ch.id,
        userId: u2.userId,
        attribution: 'USER',
        attributedDisplayName: '랭커2',
        amountXrp: '30',
      },
    });
    await prisma.donation.create({
      data: {
        participationId: p3.id,
        challengeId: ch2.id,
        userId: u2.userId,
        attribution: 'USER',
        attributedDisplayName: '랭커2',
        amountXrp: '20',
      },
    });

    const dTop = await request(app.getHttpServer())
      .get('/api/v1/rankings/donations/top')
      .expect(200);

    expect(Array.isArray(dTop.body.ranked)).toBe(true);
    const u1Don = dTop.body.ranked.find(
      (r: { userId: string }) => r.userId === u1.userId,
    );
    expect(u1Don.totalDonationXrp).toBe('100.000000');

    const sTop = await request(app.getHttpServer())
      .get('/api/v1/rankings/success/top')
      .expect(200);

    const u2Succ = sTop.body.ranked.find(
      (r: { userId: string }) => r.userId === u2.userId,
    );
    expect(u2Succ.successCount).toBe(2);
  });
});
