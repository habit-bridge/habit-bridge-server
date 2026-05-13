import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('Verifications (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-ver-${Date.now()}`;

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

  async function registerAndToken(suffix: string): Promise<{
    headers: { Authorization: string };
    userId: string;
  }> {
    const email = `${tag}-${suffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: 'V' })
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

  it('returns 403 for verification-slots when participation is not ACTIVE', async () => {
    const { headers, userId } = await registerAndToken('inactive');

    const ch = await prisma.challenge.create({
      data: {
        creatorId: userId,
        title: `${tag}-ch`,
        description: 'd',
        startDate: new Date('2030-01-01T00:00:00.000Z'),
        durationWeeks: 1,
        verificationFrequencyType: 'DAILY',
        timesPerWeek: null,
        verificationMethodDescription: 'm',
        depositXrp: '1',
        endsAt: new Date('2030-01-08T23:59:59.999Z'),
        status: 'SCHEDULED',
      },
    });

    const part = await prisma.participation.create({
      data: {
        userId,
        challengeId: ch.id,
        status: 'PENDING_DEPOSIT',
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/api/v1/participations/${part.id}/verification-slots`)
      .set(headers)
      .expect(403);

    expect(res.body.code).toBe('PARTICIPATION_NOT_ACTIVE');
  });

  it('materializes slots, uploads image, and serves image', async () => {
    const { headers, userId } = await registerAndToken('activeflow');

    const chRes = await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .set(headers)
      .send({
        title: `${tag}-future`,
        description: 'd',
        startDate: '2030-06-01',
        durationWeeks: 1,
        verificationFrequency: { type: 'DAILY' },
        verificationMethodDescription: 'm',
        depositXrp: '2',
      })
      .expect(201);

    const challengeId = chRes.body.id as string;

    const part = await prisma.participation.create({
      data: {
        userId,
        challengeId,
        status: 'ACTIVE',
      },
    });

    const slotsRes = await request(app.getHttpServer())
      .get(`/api/v1/participations/${part.id}/verification-slots`)
      .set(headers)
      .expect(200);

    expect(slotsRes.body.slots.length).toBe(7);
    expect(slotsRes.body.slots[0].status).toBe('OPEN');

    const up = await request(app.getHttpServer())
      .post(`/api/v1/participations/${part.id}/verifications`)
      .set(headers)
      .field('slotIndex', '0')
      .attach('file', tinyPng, 'proof.png')
      .expect(201);

    expect(up.body.slotIndex).toBe(0);
    expect(up.body.imageUrl).toContain('/verifications/submissions/');
    expect(up.body.status).toBe('RECORDED');

    const url = new URL(up.body.imageUrl as string);
    const img = await request(app.getHttpServer())
      .get(`${url.pathname}`)
      .set(headers)
      .expect(200);

    expect(img.headers['content-type']).toMatch(/^image\//);

    const slots2 = await request(app.getHttpServer())
      .get(`/api/v1/participations/${part.id}/verification-slots`)
      .set(headers)
      .expect(200);

    const s0 = slots2.body.slots.find(
      (s: { slotIndex: number }) => s.slotIndex === 0,
    );
    expect(s0.status).toBe('SUBMITTED');

    await request(app.getHttpServer())
      .post(`/api/v1/participations/${part.id}/verifications`)
      .set(headers)
      .field('slotIndex', '0')
      .attach('file', tinyPng, 'proof2.png')
      .expect(409);
  });
});
