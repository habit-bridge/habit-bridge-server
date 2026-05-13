import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Escrow (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tag = `e2e-esc-${Date.now()}`;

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

  async function registerAndToken(suffix: string) {
    const email = `${tag}-${suffix}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'password11', displayName: 'E' })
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

  it('prepare is idempotent and submit sets ACTIVE (sync)', async () => {
    const { headers, userId } = await registerAndToken('sync');

    const ch = await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .set(headers)
      .send({
        title: `${tag}-ch`,
        description: 'd',
        startDate: '2030-08-01',
        durationWeeks: 2,
        verificationFrequency: { type: 'DAILY' },
        verificationMethodDescription: 'm',
        depositXrp: '3.25',
      })
      .expect(201);

    const part = await prisma.participation.create({
      data: {
        userId,
        challengeId: ch.body.id,
        status: 'PENDING_DEPOSIT',
      },
    });

    const r1 = await request(app.getHttpServer())
      .post('/api/v1/escrow/prepare')
      .set(headers)
      .send({ participationId: part.id, walletProvider: 'BLOB' })
      .expect(200);

    expect(r1.body.participationId).toBe(part.id);
    expect(r1.body.prepareId).toBeDefined();
    expect(r1.body.xrpl.unsignedTxJson.TransactionType).toBe('EscrowCreate');
    expect(r1.body.xrpl.unsignedTxJson.Amount).toBe('3250000');

    const r2 = await request(app.getHttpServer())
      .post('/api/v1/escrow/prepare')
      .set(headers)
      .send({ participationId: part.id })
      .expect(200);

    expect(r2.body.prepareId).toBe(r1.body.prepareId);

    const sub = await request(app.getHttpServer())
      .post('/api/v1/escrow/submit')
      .set(headers)
      .send({
        participationId: part.id,
        prepareId: r1.body.prepareId,
        signedTxBlob: '0123456789abcdef0123456789abcdef',
      })
      .expect(200);

    expect(sub.body.status).toBe('ACTIVE');
    expect(sub.body.ledgerTxHash).toMatch(/^mock_/);

    const updated = await prisma.participation.findUniqueOrThrow({
      where: { id: part.id },
    });
    expect(updated.status).toBe('ACTIVE');
    expect(updated.ledgerTxHash).toBe(sub.body.ledgerTxHash);

    const again = await request(app.getHttpServer())
      .post('/api/v1/escrow/submit')
      .set(headers)
      .send({
        participationId: part.id,
        prepareId: r1.body.prepareId,
        signedTxBlob: '0123456789abcdef0123456789abcdef',
      })
      .expect(200);

    expect(again.body.status).toBe('ACTIVE');
  });

  it('submit with xummPayloadUuid', async () => {
    const { headers, userId } = await registerAndToken('xumm');

    const ch = await request(app.getHttpServer())
      .post('/api/v1/challenges')
      .set(headers)
      .send({
        title: `${tag}-ch2`,
        description: 'd',
        startDate: '2031-01-01',
        durationWeeks: 1,
        verificationFrequency: { type: 'DAILY' },
        verificationMethodDescription: 'm',
        depositXrp: '1',
      })
      .expect(201);

    const part = await prisma.participation.create({
      data: {
        userId,
        challengeId: ch.body.id,
        status: 'PENDING_DEPOSIT',
      },
    });

    const prep = await request(app.getHttpServer())
      .post('/api/v1/escrow/prepare')
      .set(headers)
      .send({ participationId: part.id, walletProvider: 'XUMM' })
      .expect(200);

    const xummUuid = prep.body.xumm.uuid as string;

    await request(app.getHttpServer())
      .post('/api/v1/escrow/submit')
      .set(headers)
      .send({
        participationId: part.id,
        prepareId: prep.body.prepareId,
        xummPayloadUuid: xummUuid,
      })
      .expect(200);
  });
});
