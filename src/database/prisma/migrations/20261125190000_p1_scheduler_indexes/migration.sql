-- Scheduler scale indexes.
--
-- The fresh-delivery pass no longer walks every user. It groups users by
-- timezone and matches a handful of month/day/offset triples in SQL, so the
-- user lookup needs (reminderEnabled, timezone) rather than a sequential scan.
CREATE INDEX "User_reminderEnabled_timezone_idx"
ON "User"("reminderEnabled", "timezone");

-- Handled-slot lookups are batched for all candidates in a tick and bounded to
-- the current and next Jalali year. Without this index that query still walks
-- every notification the bot has ever sent for those users.
CREATE INDEX "NotificationLog_userId_birthdayYear_idx"
ON "NotificationLog"("userId", "birthdayYear");
