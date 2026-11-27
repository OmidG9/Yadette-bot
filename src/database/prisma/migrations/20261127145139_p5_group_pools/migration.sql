-- CreateEnum
CREATE TYPE "GroupPoolPrivacy" AS ENUM ('NAME_AMOUNT', 'NAME_ONLY', 'ANONYMOUS');

-- CreateTable
CREATE TABLE "GroupGiftPool" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "targetAmount" INTEGER NOT NULL,
    "privacy" "GroupPoolPrivacy" NOT NULL DEFAULT 'NAME_AMOUNT',
    "createdByTelegramId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupGiftPool_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroupContribution" (
    "id" TEXT NOT NULL,
    "poolId" TEXT NOT NULL,
    "contributorTelegramId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupContribution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupGiftPool_groupId_key" ON "GroupGiftPool"("groupId");

-- CreateIndex
CREATE INDEX "GroupGiftPool_createdAt_idx" ON "GroupGiftPool"("createdAt");

-- CreateIndex
CREATE INDEX "GroupContribution_poolId_idx" ON "GroupContribution"("poolId");

-- CreateIndex
CREATE UNIQUE INDEX "GroupContribution_poolId_contributorTelegramId_key" ON "GroupContribution"("poolId", "contributorTelegramId");

-- AddForeignKey
ALTER TABLE "GroupGiftPool" ADD CONSTRAINT "GroupGiftPool_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "GroupChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupContribution" ADD CONSTRAINT "GroupContribution_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "GroupGiftPool"("id") ON DELETE CASCADE ON UPDATE CASCADE;
