-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('SCHEDULED', 'ACTIVE', 'ENDED');

-- CreateEnum
CREATE TYPE "ParticipationStatus" AS ENUM ('PENDING_DEPOSIT', 'DEPOSIT_SUBMITTED', 'ACTIVE', 'COMPLETED_SUCCESS', 'COMPLETED_FAIL', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VerificationFrequencyType" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "VerificationSlotStatus" AS ENUM ('PENDING', 'SUBMITTED', 'MISSED');

-- CreateEnum
CREATE TYPE "DonationAttribution" AS ENUM ('USER', 'SERVICE');

-- CreateEnum
CREATE TYPE "EscrowPrepareStatus" AS ENUM ('PENDING', 'SUPERSEDED', 'CONSUMED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "SettlementRunStatus" AS ENUM ('STARTED', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "xrplAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Challenge" (
    "id" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "verificationFrequencyType" "VerificationFrequencyType" NOT NULL,
    "timesPerWeek" INTEGER,
    "verificationMethodDescription" TEXT NOT NULL,
    "depositXrp" DECIMAL(18,6) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" "ChallengeStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Challenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "status" "ParticipationStatus" NOT NULL,
    "ledgerTxHash" TEXT,
    "escrowPreparedAt" TIMESTAMP(3),
    "escrowConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Participation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EscrowPrepare" (
    "id" UUID NOT NULL,
    "participationId" UUID NOT NULL,
    "status" "EscrowPrepareStatus" NOT NULL,
    "walletProvider" TEXT,
    "xummPayloadUuid" TEXT,
    "unsignedTxJson" JSONB,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscrowPrepare_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationSlot" (
    "id" UUID NOT NULL,
    "participationId" UUID NOT NULL,
    "slotIndex" INTEGER NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "status" "VerificationSlotStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationSubmission" (
    "id" UUID NOT NULL,
    "participationId" UUID NOT NULL,
    "slotId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Donation" (
    "id" UUID NOT NULL,
    "participationId" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "userId" UUID,
    "attribution" "DonationAttribution" NOT NULL,
    "attributedDisplayName" TEXT NOT NULL,
    "amountXrp" DECIMAL(18,6) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Donation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SettlementRun" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "status" "SettlementRunStatus" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "errorMessage" TEXT,

    CONSTRAINT "SettlementRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_xrplAddress_key" ON "User"("xrplAddress");

-- CreateIndex
CREATE INDEX "Challenge_creatorId_idx" ON "Challenge"("creatorId");

-- CreateIndex
CREATE INDEX "Challenge_status_endsAt_idx" ON "Challenge"("status", "endsAt");

-- CreateIndex
CREATE INDEX "Participation_challengeId_idx" ON "Participation"("challengeId");

-- CreateIndex
CREATE INDEX "Participation_userId_status_idx" ON "Participation"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Participation_userId_challengeId_key" ON "Participation"("userId", "challengeId");

-- CreateIndex
CREATE INDEX "EscrowPrepare_participationId_status_idx" ON "EscrowPrepare"("participationId", "status");

-- CreateIndex
CREATE INDEX "VerificationSlot_participationId_idx" ON "VerificationSlot"("participationId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationSlot_participationId_slotIndex_key" ON "VerificationSlot"("participationId", "slotIndex");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationSubmission_slotId_key" ON "VerificationSubmission"("slotId");

-- CreateIndex
CREATE INDEX "VerificationSubmission_participationId_idx" ON "VerificationSubmission"("participationId");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_participationId_key" ON "Donation"("participationId");

-- CreateIndex
CREATE INDEX "Donation_userId_idx" ON "Donation"("userId");

-- CreateIndex
CREATE INDEX "Donation_challengeId_idx" ON "Donation"("challengeId");

-- CreateIndex
CREATE INDEX "Donation_attribution_idx" ON "Donation"("attribution");

-- CreateIndex
CREATE INDEX "SettlementRun_challengeId_idx" ON "SettlementRun"("challengeId");

-- CreateIndex
CREATE INDEX "SettlementRun_status_idx" ON "SettlementRun"("status");

-- AddForeignKey
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EscrowPrepare" ADD CONSTRAINT "EscrowPrepare_participationId_fkey" FOREIGN KEY ("participationId") REFERENCES "Participation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationSlot" ADD CONSTRAINT "VerificationSlot_participationId_fkey" FOREIGN KEY ("participationId") REFERENCES "Participation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationSubmission" ADD CONSTRAINT "VerificationSubmission_participationId_fkey" FOREIGN KEY ("participationId") REFERENCES "Participation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationSubmission" ADD CONSTRAINT "VerificationSubmission_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "VerificationSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_participationId_fkey" FOREIGN KEY ("participationId") REFERENCES "Participation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettlementRun" ADD CONSTRAINT "SettlementRun_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "Challenge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
