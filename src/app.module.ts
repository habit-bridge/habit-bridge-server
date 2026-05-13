import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ChallengesModule } from './modules/challenges/challenges.module';
import { ParticipationsModule } from './modules/participations/participations.module';
import { EscrowModule } from './modules/escrow/escrow.module';
import { VerificationsModule } from './modules/verifications/verifications.module';
import { DonationsModule } from './modules/donations/donations.module';
import { RankingsModule } from './modules/rankings/rankings.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    ChallengesModule,
    ParticipationsModule,
    EscrowModule,
    VerificationsModule,
    DonationsModule,
    RankingsModule,
    SchedulerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
