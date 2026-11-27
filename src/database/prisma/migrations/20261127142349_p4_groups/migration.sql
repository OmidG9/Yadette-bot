-- CreateTable
CREATE TABLE "GroupChat" (
    "id" TEXT NOT NULL,
    "telegramChatId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Tehran',
    "announcements" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroupBirthday" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthMonth" INTEGER NOT NULL,
    "birthDay" INTEGER NOT NULL,
    "birthYear" INTEGER,
    "createdByTelegramId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupBirthday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroupAnnouncementLog" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "birthdayId" TEXT NOT NULL,
    "jalaliYear" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GroupAnnouncementLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupChat_telegramChatId_key" ON "GroupChat"("telegramChatId");

-- CreateIndex
CREATE INDEX "GroupChat_announcements_idx" ON "GroupChat"("announcements");

-- CreateIndex
CREATE INDEX "GroupBirthday_groupId_birthMonth_birthDay_idx" ON "GroupBirthday"("groupId", "birthMonth", "birthDay");

-- CreateIndex
CREATE UNIQUE INDEX "GroupBirthday_groupId_name_birthMonth_birthDay_key" ON "GroupBirthday"("groupId", "name", "birthMonth", "birthDay");

-- CreateIndex
CREATE INDEX "GroupAnnouncementLog_groupId_jalaliYear_idx" ON "GroupAnnouncementLog"("groupId", "jalaliYear");

-- CreateIndex
CREATE UNIQUE INDEX "GroupAnnouncementLog_birthdayId_jalaliYear_key" ON "GroupAnnouncementLog"("birthdayId", "jalaliYear");

-- AddForeignKey
ALTER TABLE "GroupBirthday" ADD CONSTRAINT "GroupBirthday_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "GroupChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupAnnouncementLog" ADD CONSTRAINT "GroupAnnouncementLog_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "GroupChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupAnnouncementLog" ADD CONSTRAINT "GroupAnnouncementLog_birthdayId_fkey" FOREIGN KEY ("birthdayId") REFERENCES "GroupBirthday"("id") ON DELETE CASCADE ON UPDATE CASCADE;
