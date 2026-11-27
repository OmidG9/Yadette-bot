-- CreateTable
CREATE TABLE "InterestChange" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "added" TEXT[],
    "removed" TEXT[],
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterestChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InterestChange_personId_changedAt_idx" ON "InterestChange"("personId", "changedAt");

-- AddForeignKey
ALTER TABLE "InterestChange" ADD CONSTRAINT "InterestChange_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
