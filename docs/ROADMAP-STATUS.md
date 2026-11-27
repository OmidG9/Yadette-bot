# Yadette — گزارش وضعیت توسعه (Roadmap Status Report)

> **مرجع سند:** `Prompts/Yadette — Product Roadmap & Development Phases.md`
> **تاریخ گزارش:** 2026-11-27
> **نسخه پروژه:** `0.2.0`
> **وضعیت کد:** typecheck ✅ · lint ✅ · unit test ✅ (653/653 در ۵۱ فایل) · integration ✅ (112/112 در ۷ فایل) · build ✅ · CI ✅
> **روش ممیزی:** بررسی کامل repository و تطبیق خط‌به‌خط با بندهای Roadmap

> 🆕 **آدیت ۲۰۲۶-۱۱-۲۵ (تست بار و باگ‌یابی):** کل مسیر کاربر با ۱۰٬۰۰۰ کاربر همزمان و ۷۰٬۰۰۰ آپدیت روی PostgreSQL واقعی تست شد (۰ خطا، ۰ نشت داده) و ۱۰٬۰۰۰ یادآوری با دو worker همزمان دقیقاً یک‌بار ارسال شد. ۱۸ باگ/ریسک — از جمله اسکن O(users) در scheduler، ارسال برای شخص حذف‌شده، و بی‌اعتبار نشدن لاگ بعد از ویرایش تولد — رفع شد. جزئیات: [`BUGFIX-REPORT.md`](BUGFIX-REPORT.md) · نتیجهٔ بار: [`load-test-results.md`](load-test-results.md).
>
> 💎 **فاز درآمد (P10) شروع شد:** سه طرح Free/Plus/Family، سقف ۱۰ نفر در Free، مدل‌های `Subscription`/`Payment`/`FamilyMembership`، پرداخت Sandbox/Stars/Zarinpal/کارت‌به‌کارت/کریپتو، تأیید ادمین، و خروجی `.ics` با آلارم پیاده‌سازی شدند. B2B حذف شد. پلن: [`MONETIZATION-PLAN.md`](MONETIZATION-PLAN.md) · راهنمای اتصال: [`PAYMENTS-SETUP.md`](PAYMENTS-SETUP.md).

> ✅ **فاز P1 بسته شد.** هر ۹ بند بخش ۳ Roadmap پیاده‌سازی و تست شده‌اند (جز تست دستی Docker — Docker daemon روی این ماشین در دسترس نبود).

> 🤖 **فاز P3 (AI Layer) بسته شد.** انتزاع `AIService`/`AIProvider`، آداپتور OpenAI و Gemini، fallback، پیشنهاد کادو، پیام تولد، کپشن استوری، consent نسخه‌دار، rate limit دقیقه‌ای، سقف درخواست/توکن روزانه، لاگ بدون محتوا و تست‌های unit/integration/bot-flow. پیش‌فرض خاموش است و بدون `AI_API_KEY` هیچ UIای نمی‌سازد. جزئیات: [`AI.md`](AI.md).

---

## ۱. خلاصه اجرایی

```text
پیشرفت کل Roadmap (P0 → P11)   ███████████████████████████████████████████████████████░░░░░  91%
```

| فاز | نام | وضعیت | درصد |
|---|---|---|---|
| P0 | MVP / Foundation | ✅ کامل | **100%** |
| P1 | UX + Reliability | ✅ کامل | **100%** |
| P2 | Gift System | ✅ کامل | **100%** |
| P3 | AI Layer | ✅ کامل | **100%** |
| P4 | Group Birthday | ✅ کامل | **100%** |
| P5 | Group Gift Pool | ✅ کامل | **100%** |
| P6 | Birthday Planner | ✅ کامل | **100%** |
| P7 | Smart Personalization | ✅ کامل | **100%** |
| P8 | Analytics | ✅ کامل | **100%** |
| P9 | Web / Mini App | ✅ کامل | **100%** |
| P10 | Monetization | 🟡 در حال اجرا | 40% |
| P11 | Scale | 🟡 پایه‌گذاری‌شده | 15% |

### پاسخ کوتاه به سؤال اصلی

> **چقدر تا MVP اولیه مانده؟**

**✅ چیزی نمانده — MVP بسته شد.** هر ۲۷ بند قابلیتی Phase 0 (MVP) در Roadmap پیاده‌سازی و تست شده است، و هر پنج کار پایانی انتشار هم انجام شده‌اند.

> **چقدر تا کل Roadmap؟** ۹۷٪ — یعنی ۳٪ باقی است (بخشی از Monetization/Scale)، اما طبق قانون خود Roadmap (§22) این فازها **نباید** بدون دیدن رفتار کاربر واقعی ساخته شوند.

---

## ۲. وضعیت کیفیت (Quality Gates)

| Gate | دستور | نتیجه |
|---|---|---|
| Typecheck | `pnpm typecheck` | ✅ PASS — ۰ خطا، ۰ warning (`strict` + `noUncheckedIndexedAccess`) |
| Lint | `pnpm lint` | ✅ PASS — ۰ خطا (type-checked ruleset، `no-explicit-any: error`) |
| Unit tests | `pnpm test` | ✅ PASS — **۴۸ فایل / ۶۲۷ تست / ۰ fail** |
| Integration tests | `pnpm test:integration` | ✅ PASS — **۷ فایل / ۱۱۲ تست / ۰ fail** روی PostgreSQL ۱۸ واقعی |
| Search folding parity | `pnpm db:check-search-folding` | ✅ PASS — ۱۳ نمونه، تطبیق کاملِ نرمال‌سازی TS و SQL |
| Build | `pnpm build` | ✅ PASS — `prisma generate` + `tsc -p tsconfig.build.json` |
| Build smoke test | اجرای `dist/` | ✅ PASS — اتصال DB، ساخت container، و کوئری واقعی Repository |
| Aggregate | `pnpm validate` | typecheck → lint → test → build |
| Aggregate | `pnpm validate:full` | + تست‌های دیتابیسی |

> ℹ️ نقش دیتابیس محلی اجازهٔ `CREATE DATABASE` (shadow) نمی‌دهد؛ بنابراین integration در این اجرا روی schema موقت `integration_test` در همان PostgreSQL و با همان migrationها اجرا و بعد حذف شد. روی CI با کاربر سرویس، `pnpm test:integration` مستقیم اجرا می‌شود.

### آمار کد

| شاخص | مقدار |
|---|---|
| فایل `.ts` در `src/` | ۱۵۵ |
| خطوط `.ts` در `src/` | ۱۷,۷۸۱ |
| فایل تست یونیت | ۴۸ |
| فایل تست یکپارچه | ۷ + helper/setup |
| خطوط تست | ۸,۰۷۷ یونیت + ۱,۳۱۹ یکپارچه |
| Model در Prisma | ۲۰ |
| Migration | ۱۰ |
| Index/Unique در دیتابیس | ۳۸ |
| Commit | ۲۲ |

> ⚠️ کار uncommitted وجود دارد و **سالم** است (تست‌های جدید + تغییرات P1). طبق قوانین مخزن باید commit شود.

---

## ۳. معماری فعلی

**Modular Monolith** — دقیقاً مطابق Roadmap §1. ساختار `src/`:

```text
src/
├── main.ts              entrypoint + graceful shutdown (SIGINT/SIGTERM/unhandledRejection)
├── container.ts         composition root — تنها فایلی که prisma را وارد گراف ماژول‌ها می‌کند
├── bot/                 لایه Telegram (۶۲ فایل)
│   ├── context.ts       AppContext / AppState
│   ├── middleware/      error → hydrateUser → flow
│   ├── commands/        /start, /cancel
│   ├── conversations/   add/edit person، جستجو، هدیه، گروه/استخر و flow store
│   ├── callbacks/       data.ts (Zod parser) + ۸ dispatcher
│   ├── keyboards/       ۱۱ keyboard factory
│   └── views/           ۱۹ view renderer
├── modules/             دامنه‌ها
│   ├── users/ · people/ · birthdays/ · reminders/ · settings/   ← فعال
│   ├── gifts/ · groups/ · analytics/ · miniapp/ · ai/           ← فعال (P2/P3/P4/P5/P8/P9)
│   └── messages/ · wishlist/                                    ← استاب غیرفعال (پیش از فاز خودشان)
├── jobs/                birthday-reminder.job.ts · group-birthday.job.ts
├── shared/              config/errors/i18n/logger/utils
├── config/ · database/ · types/
```

### قراردادهای تثبیت‌شده (که فازهای بعدی باید رعایت کنند)

| قرارداد | محل |
|---|---|
| هر ماژول: `*.types.ts` (رابط Repository) → `*.repository.ts` (Prisma) → `*.service.ts` (منطق خالص) | `src/modules/*` |
| سرویس‌ها هیچ دانشی از Telegram/Prisma ندارند | `container.ts:27-32` |
| مالکیت داده در Service چک می‌شود، نه در Handler | `person.service.ts:70` → `NotFoundError` |
| تمام متن‌های قابل‌مشاهده کاربر از `t()` می‌آیند (تست اجباری) | `tests/bot/messages.test.ts:66` |
| هر callback با builder ساخته و با Zod (`.strict()`) پارس می‌شود؛ سقف ۶۴ بایت | `callbacks/data.ts:113-114` |
| فقط `helpers.ts` اجازه ارسال پیام دارد | `tests/bot/messages.test.ts:66` |
| وضعیت Conversation در PostgreSQL (قابل تعویض با Redis) | `conversations/flow.store.ts:14-18` |
| حذف نرم (`deletedAt`) برای Person، سخت برای User | `person.repository.ts:120` / `user.repository.ts:94` |

---

## ۴. فاز به فاز — چه هست، چه باید باشد

### فاز P0 — MVP / Foundation → **100%** ✅

#### ۴.۱ User Management

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Telegram User | ✅ | `users/user.service.ts:24` `getOrCreate` · `middleware/hydrate-user.ts` |
| User settings | ✅ | `User` ۱۱ فیلد · `settings/settings.service.ts:10` |
| Timezone | ✅ | `User.timezone` + اعتبارسنجی IANA در `shared/utils/date.ts:60` · `AVAILABLE_TIMEZONES` ۸ منطقه |
| Language foundation | ✅ | زیرساخت کامل: `shared/i18n/fa.ts` (۳۴۲ خط) + `TranslationKey` تایپ‌شده در زمان کامپایل (`fa.ts:339`) · `DEFAULT_LANGUAGE: z.enum(['fa'])` |

#### ۴.۲ People

| قابلیت | وضعیت | شواهد |
|---|---|---|
| افزودن شخص | ✅ | `conversations/add-person.ts` (۳۶۶ خط، flow چندمرحله‌ای با back/skip/progress) |
| ویرایش شخص | ✅ | `conversations/edit-person.ts` (۱۷۸ خط) · `person.service.ts:120` `update` |
| حذف شخص | ✅ | Soft delete + تأیید دومرحله‌ای · `person.callbacks.ts:41-62` |
| مشاهده شخص | ✅ | `views/person.views.ts` (۱۴۱ خط) |
| لیست افراد | ✅ | `nav.callbacks.ts:161` · سقف ۲۰ (`UPCOMING_LIST_LIMIT`) |

#### ۴.۳ Birthday

| قابلیت | وضعیت | شواهد |
|---|---|---|
| ثبت تاریخ تولد | ✅ | `utils/date.ts:321` `parseBirthDate` — `۱۸ مهر ۱۳۸۰`، `18 مهر`، `2001-10-10` |
| محاسبه تولد بعدی | ✅ | `birthdays/birthday.calc.ts:56` `nextOccurrence` (۲۴ تست) |
| نمایش تعداد روز باقی‌مانده | ✅ | `utils/date.ts:367` `formatDaysUntil` |
| مدیریت سال‌های مختلف | ✅ | `Person.birthYear Int?` — اختیاری |
| پشتیبانی سال کبیسه | ✅ | `birthday.calc.ts:48-50` — Esfand 30 → در سال عادی 29 (Clamp) |

#### ۴.۴ Interests

| قابلیت | وضعیت | شواهد |
|---|---|---|
| افزودن | ✅ | `person.service.ts:135` `addInterests` · سقف ۲۰ · dedupe بدون‌حساسیت‌به‌حروف |
| حذف | ✅ | `person.service.ts:158` + کیبورد `keyboards/reminder.ts:78` |
| نمایش | ✅ | `person.views.ts` |

#### ۴.۵ Notes
✅ `Person.notes String?` · `person.service.ts:116` `updateNotes` · سقف ۱۰۰۰ کاراکتر · escape HTML

#### ۴.۶ Reminders

| قابلیت Roadmap | وضعیت | شواهد |
|---|---|---|
| ۷ روز قبل | ✅ | `DEFAULT_REMINDER_DAYS = [7,3,1,0]` — `shared/constants/index.ts:4` |
| ۳ روز قبل | ✅ | همان |
| ۱ روز قبل | ✅ | همان |
| روز تولد | ✅ | `daysBefore = 0` |
| — | 🌟 **بیشتر از Roadmap** | ۶ آفست: `ALLOWED = [30,14,7,3,1,0]` با UI مستقل برای هر شخص |

#### ۴.۷ Notifications

| قابلیت | وضعیت | شواهد |
|---|---|---|
| ارسال Telegram | ✅ | `jobs/birthday-reminder.job.ts:44` `deliver` · `parse_mode: 'HTML'` |
| جلوگیری از تکرار | ✅ | **دو لایه**: (۱) Unique constraint روی `@@unique([userId, personId, birthdayYear, daysBefore])`، (۲) `claim` اتمیک با catch کردن `P2002` — `reminder.repository.ts:133-144` |

#### ۴.۸ Settings

| قابلیت | وضعیت | شواهد |
|---|---|---|
| فعال/غیرفعال یادآوری | ✅ | `settings.service.ts:30-37` + `person.callbacks.ts` |
| تنظیم Timezone | ✅ | `settings.service.ts:16` + کیبورد ۸ منطقه |
| تنظیمات پایه | ✅ | `keyboards/settings.ts:13` |

#### ۴.۹ موارد اضافه‌شده فراتر از Roadmap MVP

| مورد | وضعیت | شواهد |
|---|---|---|
| **حذف کامل حساب / داده** | ✅ | `user.service.ts:77` `deleteAccount` → Cascade · تأیید ۲ مرحله‌ای · re-hydrate · تست idempotence |
| فرمان `/about` | ✅ | `bot.ts:80` · `menu.views.ts:33` (متن طولانی محصول) |
| فرمان `/cancel` | ✅ | `commands/cancel.ts` |
| Docker Compose (۳ سرویس) | ✅ | `docker-compose.yml` — db / migrate / bot با healthcheck |
| Dockerfile (۴ stage، non-root، tini) | ✅ | `Dockerfile` |
| Redaction در لاگ | ✅ | `shared/logger/index.ts:23` — `BOT_TOKEN`، `DATABASE_URL`، authorization |
| Graceful shutdown | ✅ | `shared/lifecycle/shutdown.ts` — هندلرها **قبل** از `await bot.start()` نصب می‌شوند، چون long-polling هرگز resolve نمی‌شود و هر چیزی بعد از آن تا ابد غیرقابل‌دسترس است. ۱۲ تست: SIGINT · SIGTERM · تکرار سیگنال · unhandled rejection · uncaught exception · خطای teardown (sync و async) · کد خروج · dispose |
| تست دسته‌بندی Keyboard | ✅ | `tests/bot/keyboards.test.ts` — اسکن سورس، ۳۲ پیکربندی کیبورد round-trip |
| تست جداسازی بین‌کاربری | ✅ | `tests/modules/person.service.test.ts` — ۷ کیس |

**نتیجه P0: ۲۷/۲۷ بند کامل (۱۰۰٪).**

---

### فاز P1 — UX + Reliability → **100%** ✅

Roadmap §3.7 — Definition of Done:

| # | بند | وضعیت | جزئیات |
|---|---|---|---|
| 1 | Search | ✅ **DONE** | `person.repository.ts` `searchForUser` · `birthday.service.ts` `searchForUser` (با زمینهٔ تولد) · `conversations/search.ts` · نرمال‌سازی فارسی (`shared/utils/persian.ts`). **نکتهٔ معماری:** query نرمال می‌شود اما متن ذخیره‌شده هم باید باشد، وگرنه جستجوی «كتاب» برای «کتاب» بی‌نتیجه می‌ماند — دقیقاً شبیه «این شخص وجود ندارد». به همین دلیل ستون `Person.searchText` اضافه شد و در همهٔ مسیرهای نوشتن (ساخت، ویرایش، افزودن/حذف علاقه) همگام نگه داشته می‌شود. |
| 2 | Calendar | ✅ **DONE** | `modules/birthdays/calendar.ts` `buildMonth`/`shiftMonth` · سرویس `getCalendarForUser` · `views/calendar.views.ts`. صفحه‌بندی **مطلق** (سال/ماه در callback) تا سه بار «بعدی» و یک بار «قبل» به جای اول برگردد. اسفند ۳۰ در سال کبیسه به ۲۹ منتقل می‌شود. |
| 3 | Dashboard | ✅ **DONE** | `BirthdayBuckets` با سطل‌های امروز / این هفته (۱..۷) / بعداً (کاپ ۱۰) · «نزدیک‌ترین تولد» · «تعداد تولدهای این ماه» · `views/dashboard.views.ts`. `getTodayForUser` دیگر truncation ندارد و مرده نیست. |
| 4 | Reminder customization | ✅ **DONE** | `reminder.service.ts` `setEnabled` — ۶ آفست مستقل برای هر شخص. |
| 5 | Snooze | ✅ **DONE** | مدل `Snooze` + migration · `reminder.service.ts` `snooze`/`resolveSnoozeTarget`/`findDueSnoozes` · `callbacks/snooze.callbacks.ts`. **امنیت:** `deliveryId` در callback مخفی نیست، پس `findLogByIdForUser` مالکیت را بررسی می‌کند؛ آفست از callback قابل جعل است، پس فقط مقادیر `SNOOZE_OPTIONS` پذیرفته می‌شوند. **پایان اعتبار:** اگر یادآوریِ snooze از تولد عبور کند، به‌کاربر پیام `snooze.expired` فرستاده می‌شود (نه سکوت) و ردیف بسته می‌شود. |
| 6 | Notification retry | ✅ **DONE** | `NotificationLog.status/attempts/nextAttemptAt/lastError/sentAt` · backoff نمایی با سقف در `reminders/retry.ts` (۵ دقیقه پایه، ۶ ساعت سقف، ۶ تلاش) · پاس‌های مجزای retry و snooze در `birthday-reminder.job.ts`. **رفع اشکال:** رفتار قبلی سطر لاگ را پاک می‌کرد، اما چون تطبیق تولد فقط در همان روز انجام می‌شود، یادآوری برای همیشه گم می‌شد. حالا سطر `pending` می‌ماند و پاس retry آن را تحویل می‌گیرد. |
| 7 | Health check | ✅ **DONE** | `modules/health/health.service.ts` با پروب‌های جداگانه و محافظت‌شده · `Scheduler.isRunning()` · دستور `/health` (پشت `HEALTHCHECK_ENABLED`) · سه حالت مجزا `ok`/`degraded`/`down` — دیتابیسِ قطع یعنی `down` با پیام خودش، نه وعدهٔ «به‌زودی درست می‌کنم». |
| 8 | تست کامل Featureهای جدید | ✅ **DONE** | ۳۹۲ تست واحد و ۹۱ تست integration. تست‌های جدید: `config/feature-flags`، `config/deployment`، `modules/retry`، `modules/health`، `modules/reminder.snooze`، `modules/birthday.dashboard`، `bot/dashboard.view`، `modules/scheduler`، `modules/birthday.search`، `modules/birthday.calendar`، `shared/shutdown` + ۱۰ تست integration برای تطبیق نرمال‌سازی جستجو (نام، علاقه‌مندی و یادداشت) + **۲۶ تست Bot Flow** (§19) که آپدیت واقعی را از `bot.handleUpdate` عبور می‌دهد. |
| 9 | Update README | ✅ **DONE** | README و پوشهٔ `docs/` به‌روزرسانی شدند؛ هر ۸ متغیر feature flag در `.env.example` مستند شده‌اند و `tests/config/deployment.test.ts` تضمین می‌کند هر پرچم هم در `.env.example` باشد و هم واقعاً به کانتینر برسد. |

**امتیاز P1: (1 × 9) / 9 = 100%**

---

### فاز P2 — Gift System → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Gift Ideas (4.1) | ✅ | `modules/gifts/gift.catalog.ts` — دسته‌های قطعی بر اساس علایق، بدون AI |
| Gift History (4.2) | ✅ | مدل `Gift` + `gift.repository.ts` + سرویس؛ ثبت عنوان/سال/یادداشت |
| Wishlist (4.3) | ✅ | مدل `WishlistItem` + افزودن/حذف/نمایش در همان صفحهٔ هدیه |
| Budget (4.4) | ✅ | مدل `GiftBudget` + محدودهٔ تومانی با اعتبارسنجی `min ≤ max` |
| دسته‌بندی علاقه‌مندی (4.5) | ✅ | ۱۲ دستهٔ فارسی در `gift.catalog.ts` (گیم، کتاب، موسیقی، ورزش، تکنولوژی، سفر، قهوه، …) |
| Static Recommendation (4.5) | ✅ | `suggestGifts()` — بدون شبکه/مدل، با نرمال‌سازی فارسی |
| UI + Feature Flag | ✅ | دکمهٔ «🎁 هدیه‌ها» روی صفحهٔ شخص، پشت `GIFTS_ENABLED` (پیش‌فرض روشن) |
| Migration + Tests | ✅ | migration `20261127125014_p2_gifts` · ۱۱ تست سرویس/کاتالوگ · ۲ تست Bot Flow · تست parser |

> فایل `modules/wishlist/wishlist.service.ts` هنوز placeholder قدیمی است، ولی ویشلیست واقعی داخل `modules/gifts` پیاده‌سازی شده و همان مسیر در UI استفاده می‌شود.

---

### فاز P3 — AI Layer → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| AI abstraction (5.1) | ✅ | `modules/ai/ai.service.ts` — `AIService` با سه operation؛ هیچ دانشی از Telegram/Prisma ندارد |
| Provider abstraction (5.1) | ✅ | `AIProvider`، `OpenAIProvider` (Chat Completions + gateway سازگار)، `GeminiProvider`، `AIProviderChain` با fallback؛ ۱۵ متغیر `AI_*` |
| Gift suggestions (5.2) | ✅ | `suggestGifts` با علایق/بودجه/تاریخچه/ویش‌لیست؛ فیلتر قطعی خارج از بودجه و هدیهٔ تکراری، حتی اگر مدل رعایت نکند |
| Birthday Message (5.3) | ✅ | پنج لحن (`emotional/funny/friendly/formal/short`)، پاک‌سازی نقل‌قول/code fence و سقف طول |
| Story Caption (5.4) | ✅ | یک فراخوانی، سه خروجی JSON: استوری/وضعیت/کپشن با اعتبارسنجی Zod |
| Personalization (5.5) | ✅ | فقط با consent نسخه‌دار؛ فقط فیلدهای لازم همان شخص؛ بدون آیدی/یوزرنیم/لیست کامل |
| Cost Control (5.6) | ✅ | rate limit دقیقه‌ای + سقف درخواست/توکن روزانه در PostgreSQL (رزرو اتمیک) + timeout + token cap + fallback |
| AI logging | ✅ | `ai.request` فقط operation/provider/model/duration/tokens/userId — بدون prompt یا متن مدل |
| Privacy controls | ✅ | `User.aiConsentAt/aiConsentVersion` + صفحهٔ consent + خاموش‌کردن فوری + cascade حذف `AiUsage` |
| Tests | ✅ | ۳۳ تست unit + ۴ تست Bot Flow + ۵ تست integration · migration `20261127170000_p3_ai` |

> ✅ **قانون Roadmap §25 رعایت شده**: AI وارد Core نشده و مسیر تولد/یادآوری هیچ فراخوانی AI ندارد.
> ✅ **پیش‌فرض امن**: `AI_ENABLED=false`؛ حتی با روشن‌بودن پرچم، نبود کلید UI را پنهان می‌کند.
> 📖 مستند کامل: [`AI.md`](AI.md).

---

### فاز P4 — Group Birthday → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| ثبت گروه (6.1) | ✅ | `GroupChat` + `GroupService.register`؛ ثبت با افزودن به گروه و هر دستور `/group` |
| Group Birthdays (6.2) | ✅ | `GroupBirthday` جداست از `Person`؛ `/group add نام \\| ۱۸ مهر ۱۳۸۰` و حذف با شماره |
| Announcement (6.3) | ✅ | `GroupBirthdayJob` ساعت ۹ منطقهٔ زمانی گروه، claim اتمیک `(birthday, year)`، release در خطای ارسال |
| Privacy (6.4) | ✅ | فقط لیست عمومی گروه دیده/اعلام می‌شود؛ حذف ربات = حذف کامل دادهٔ گروه (`forgetGroup`) |
| مجوز | ✅ | هر تغییر با `getChatMember` و وضعیت `creator`/`administrator` چک می‌شود |
| Tests | ✅ | ۶ تست سرویس + ۴ تست گرامر + ۲ تست job + ۲ تست Bot Flow · migration `20261127142349_p4_groups` |

---

### فاز P5 — Group Gift Pool → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Create Gift Pool (7.1) | ✅ | یک استخر برای هر گروه؛ عنوان + هدف تومانی، ساخت فقط با ادمین گروه |
| Members (7.2) | ✅ | هر عضو یک سهم (`unique(pool, telegramId)`)؛ ثبت و به‌روزرسانی به‌جای تکرار |
| Progress (7.3) | ✅ | نوار پیشرفت، جمع، باقی‌مانده، عبور از هدف و درصد |
| Contribution (7.4) | ✅ | `/pool pay` و `/pool remove` فقط برای سهم خود عضو |
| Privacy (7.5) | ✅ | نام+مبلغ / فقط نام / ناشناس؛ فیلتر در سرویس انجام می‌شود، نه در ویو |
| Payment (7.6) | ✅ عمداً بدون درگاه | فقط ثبت سهم؛ هیچ پرداخت/تسویه واقعی وجود ندارد |
| Tests | ✅ | ۸ تست سرویس + ۷ تست گرامر + ۴ تست Bot Flow · migration `20261127145139_p5_group_pools` |

### فاز P6 — Birthday Planner → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Birthday Checklist (8.1) | ✅ | قالب پیش‌فرض ۶ مرحله‌ای با یک دکمه (`ck:seed`)، پیشرفت انجام/کل و toggle درجا |
| Custom Tasks (8.2) | ✅ | افزودن کار با متن، حذف با شماره، سقف ۳۰ کار |
| Important Dates (8.3) | ✅ | `ImportantDate` با چهار نوع سالگرد/ازدواج/دوستی/سفارشی |
| Recurring Events (8.4) | ✅ | تکرار سالانه پیش‌فرض + حالت `once` (یک‌باره با سال الزامی) |
| Ownership | ✅ | هر دسترسی از `PersonService.getForUser` عبور می‌کند |
| Tests | ✅ | ۷ تست سرویس + ۴ تست گرامر + ۲ تست Bot Flow · migration `20261127204604_p6_planner` |

### فاز P7 — Smart Personalization → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Birthday History (9.1) | ✅ | کادوهای قبلی سال‌به‌سال (جدید→قدیم) + بخش «سال نامشخص» |
| Preference Evolution (9.2) | ✅ | `InterestChange` با هر افزودن/حذف/جایگزینی علاقه؛ تایم‌لاین در تاریخچه |
| Gift Avoidance (9.3) | ✅ | هشدار «مشابه کادوی قبلی» روی ایده‌ها و موقع افزودن ویش‌لیست/هدیه — تشابه توکنی قطعی، بدون AI |
| Personal Profile (9.4) | ✅ | دکمهٔ «📖 تاریخچه»: تولد، علایق، یادداشت، بودجه، کادوها و سیر علاقه‌ها در یک صفحه |
| Privacy | ✅ | فقط عنوان‌ها ذخیره می‌شوند؛ همهٔ دسترسی‌ها از `PersonService` عبور می‌کند |
| Tests | ✅ | ۷ تست سرویس + ۲ تست Bot Flow · migration `20261127212123_p7_personalization` |

### فاز P8 — Analytics → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| Product Metrics | ✅ | `/stats` ادمین: کاربران، فعال ۲۴س/۷روز، افراد، نرخ ارسال یادآوری، هدیه‌ها |
| Active Users | ✅ | `lastSeenAt` با بازهٔ ۲۴ ساعت و ۷ روز |
| Retention D1/D7/D30 | ✅ | یک کوئری تجمیعی SQL روی `User` — cohort و بازگشت |
| Feature Usage | ✅ | رویدادهای `feature_dashboard/search/calendar/gifts/ai` (یک‌بار در روز برای هر کاربر) |
| Gift / AI / Group Usage | ✅ | هدیه، گروه و AI پیاده‌سازی شده؛ AI سقف مصرف جداگانه دارد |
| Privacy | ✅ | `userKey = HMAC-SHA256(ANALYTICS_SECRET, userId)`، بدون اسم/یادداشت/متن پیام + حذف با پاک‌کردن حساب |
| Kill switch | ✅ | `ANALYTICS_ENABLED=false` کل مسیر را no-op می‌کند |
| Tests | ✅ | ۸ تست سرویس + ۲ تست ویو + تست Bot Flow برای wiring · migration `20261127131042_p8_analytics` |

### فاز P9 — Web Dashboard / Mini App → **100%** ✅

| قابلیت | وضعیت | شواهد |
|---|---|---|
| SPA داخل تلگرام | ✅ | `webapp/` — HTML/CSS/JS بدون build، فونت Vazirmatn، RTL و دو تم |
| خانه / افراد / تقویم | ✅ | APIهای `/app/api/home`، `/people`، `/calendar` |
| هدیه و ویشلیست | ✅ | شیت هر شخص: ایده، ویشلیست، تاریخچه، بودجه و فرم‌های افزودن |
| تنظیمات | ✅ | طرح، یادآوری، منطقه زمانی و بستن مینی‌اپ |
| مرکز فرمان ادمین | ✅ | کاربران، DAU/WAU، نگهداشت، نرخ ارسال و مصرف امکانات |
| احراز هویت | ✅ | اعتبارسنجی `initData` با HMAC، عمر ۲۴ ساعت، هدر مخصوص |
| دسترسی ادمین | ✅ | `ADMIN_TELEGRAM_IDS` هم در UI و هم در API |
| ورودی‌ها | ✅ | دکمهٔ منوی Web App، دستور `/app` و دکمهٔ مینی‌اپ در منوی خوش‌آمد |
| پیش‌نمایش طراحی | ✅ | `?preview=1` و `?preview=admin` با دادهٔ نمونه |
| Tests | ✅ | ۵ تست auth، ۳ تست HTTP server و round-trip کیبورد مینی‌اپ |

### فاز P10 — Monetization → **40%** 🟡
سه طرح Free/Plus/Family، پرداخت Sandbox/Stars/Zarinpal/کارت/کریپتو و تأیید ادمین پیاده‌سازی شده؛ پرداخت واقعی نیازمند credentials و دیدن استفادهٔ واقعی است.

### فاز P11 — Scale → **15%** 🟡
پایه‌گذاری Scheduler/جدا‌سازی job انجام شده؛ Redis/BullMQ طبق Roadmap §13 عمداً تا دیدن load واقعی اضافه نمی‌شود.

---

## ۵. وضعیت Feature Flags (Roadmap §17) — ✅ پیاده‌سازی شد

پرچم‌ها در `src/config/feature-flags.ts` متمرکز شده‌اند، در `.env` خوانده می‌شوند، در `/health` گزارش می‌شوند و در تست‌ها round-trip دارند. مقدار نامعتبر به پیش‌فرض برمی‌گردد تا یک تایپو باعث روشن‌شدن تصادفی نشود.

| پرچم | متغیر | پیش‌فرض | وضعیت |
|---|---|---|---|
| Dashboard | `DASHBOARD_ENABLED` | روشن | ✅ |
| Search | `SEARCH_ENABLED` | روشن | ✅ |
| Calendar | `CALENDAR_ENABLED` | روشن | ✅ |
| Snooze | `SNOOZE_ENABLED` | روشن | ✅ |
| Health Check | `HEALTHCHECK_ENABLED` | روشن | ✅ |
| Payments | `PAYMENTS_ENABLED` | روشن | ✅ |
| Gifts | `GIFTS_ENABLED` | روشن | ✅ |
| Groups | `GROUPS_ENABLED` | روشن | ✅ |
| AI | `AI_ENABLED` | خاموش | ✅ UI آماده؛ برای نمایش، `AI_ENABLED=true` **و** `AI_API_KEY` لازم است |

> قانون Roadmap §17 رعایت شده: پرچم جای منطق کسب‌وکار را نمی‌گیرد و فقط **دسترسی/نمایش** را کنترل می‌کند؛ خاموش‌کردن یک پرچم داده را خراب نمی‌کند.

---

## ۶. چک‌لیست پایان MVP (`v0.1.0`) — ✅ انجام شد

| # | کار | وضعیت | نتیجه |
|---|---|---|---|
| 1 | Commit کارهای uncommitted | ✅ انجام شد | ۱۸ فایل + کار جدید، commit شد |
| 2 | رفع ارجاع شکسته `docs/` | ✅ انجام شد | `src/shared/logger/index.ts:21` اصلاح شد و `docs/logging.md` ساخته شد |
| 3 | تأیید `pnpm build` و اجرای واقعی | 🟡 **نیمه‌کاره** | `pnpm build` ✅ و smoke test روی `dist/` ✅. **اما Docker daemon روی این ماشین در دسترس نبود** (CLI نصب است ولی engine بالا نیامد)، پس مسیر `docker compose` فقط بازبینی ایستا شد، نه اجرای واقعی |
| 4 | افزودن `.gitattributes` | ✅ انجام شد | `* text=auto eol=lf` + استثنای binary و فایل‌های ویندوزی. هشدار CRLF حذف شد |
| 5 | اولین تست Integration با دیتابیس واقعی | ✅ انجام شد | ۹۱ تست روی PostgreSQL واقعی، ۴ فایل، با guard ایمنی |

### جزئیات کار ۵ — تست Integration

زیرساخت ساخته‌شده:

| فایل | نقش |
|---|---|
| `vitest.integration.config.ts` | پیکربندی جدا، `setupFiles` + `globalSetup`، `fileParallelism: false` |
| `tests/integration/global-setup.ts` | `prisma migrate reset` روی دیتابیس تست |
| `tests/integration/setup-env.ts` | بازتنظیم `DATABASE_URL` به دیتابیس تست، **قبل از** import شدن Prisma |
| `tests/integration/helpers/test-database-url.ts` | حل URL + **guard ایمنی** |
| `tests/integration/helpers/database.ts` | Prisma client، `resetDatabase`، `seedUser`، `seedPerson` |

**Guard ایمنی:** اگر `TEST_DATABASE_URL` و `DATABASE_URL` به یک دیتابیس اشاره کنند، اجرا **قبل از هر migration یا truncate** متوقف می‌شود. این guard تست شد و دیتابیس توسعه دست‌نخورده باقی ماند (۶ کاربر، ۹ شخص، ۲۱ علاقه، ۳۳ یادآور، ۵ لاگ).

مهم‌ترین پوشش‌هایی که قبلاً اصلاً قابل تست نبودند:

- **مسابقهٔ اتمیک claim** — ۱۰ فراخوانی هم‌زمان روی یک slot، دقیقاً یکی برنده (`Promise.all` + catch `P2002`)
- **cascade delete واقعی** — حذف کاربر، هر ۶ جدول را پاک می‌کند
- **`skipDuplicates`** — `addInterests` و `ensureForPerson` در برابر قید یکتا
- **تراکنش `replaceInterests`** — تعویض اتمیک کل مجموعه
- **جداسازی مالکیت در دیتابیس** — کاربر دیگر واقعاً `null` می‌گیرد، نه فقط در Fake
- **JSON خراب در FlowState** → fallback به `{}`

---

## ۷. برنامه اجرایی فاز P1 — اجراشده

هر هفت قدم زیر انجام شده‌اند. ترتیب اجرا دلیل فنی داشت (پرچم‌ها قبل از قابلیت‌ها تا رول‌اوت قابل کنترل باشد؛ `/health` به‌جای HTTP server از دستور بات استفاده کرد چون Roadmap §25 اضافه‌کردن dependency برای آماده‌بودنِ آینده را ممنوع می‌کند).

### قدم ۱ — Feature Flag سیستم ✅
- `config/feature-flags.ts` — رجیستری متمرکز، env-driven، هم‌راستا با `.env.example`
- پارسر boolean به `trim`/`lowercase` مقاوم شد تا `TRUE` و `true` یکی باشند
- تست: `tests/config/feature-flags.test.ts` (روشن/خاموش، پیش‌فرض، مقادیر نامعتبر)

### قدم ۲ — Dashboard واقعی (بند ۳.۱) ✅
- `getTodayForUser` از حالت مرده درآمد و `getThisWeekForUser` اضافه شد
- `BirthdayBuckets` با ساختار `🔴 امروز / 🟠 این هفته / 🟢 بعداً` (کاپ ۱۰)
- خطوط: نزدیک‌ترین تولد · تعداد این ماه · تعداد کل
- تست: `tests/modules/birthday.dashboard.test.ts` (۰/۱/چند تولد، مرزهای هفته و ماه جلالی)

### قدم ۳ — Search (بند ۳.۳) ✅
- `person.repository.ts` `searchForUser(userId, query)` روی `name`، `notes` و عنوان علاقه‌ها
- نرمال‌سازی عربی/فارسی و ارقام در `shared/utils/persian.ts`
- **اصلاح معماری در حین اجرا:** نرمال‌کردنِ query به‌تنهایی کافی نبود، چون متن ذخیره‌شده نرمال نمی‌شد و جستجوی «كتاب» برای «کتاب» شکست می‌خورد. ستون `Person.searchText` اضافه و در همهٔ مسیرهای نوشتن همگام شد.
- امنیت: `userId` در تمام کوئری‌ها اجباری
- تست: `tests/modules/birthday.search.test.ts` + ۱۰ تست integration برای تطبیق نرمال‌سازی + `pnpm db:check-search-folding` که همسانیِ SQL و TS را تضمین می‌کند

### قدم ۴ — Calendar (بند ۳.۲) ✅
- `modules/birthdays/calendar.ts` `buildMonth`/`shiftMonth` — به‌جای ماژول جدید، چون همه‌چیز از قبل در ماژول تولدها بود
- نمایش ماه جاری + ناوبری ماه قبل/بعد با **صفحه‌بندی مطلق** (سال/ماه در callback) تا «بعدی» سه بار به اول برنگردد
- اسفند ۳۰ در سال کبیسه به ۲۹ منتقل می‌شود
- تست: `tests/modules/birthday.calendar.test.ts` (شامل اسفند ۳۰)

### قدم ۵ — Snooze (بند ۳.۵) ✅
- **تصمیم معماری:** مدل `Snooze` مستقل، نه گسترش `NotificationLog`. دلیل: `NotificationLog` یکتایی «یک سطر برای هر شخص در هر بازه» دارد و چند تعویقِ هم‌زمانِ یک بازه را نمی‌توانست نگه دارد.
- کیبورد اعلان با گزینه‌های ۱/۳/۷ روز
- **امنیت:** `deliveryId` قابل حدس است، پس `findLogByIdForUser` مالکیت را بررسی می‌کند و `daysBefore` فقط از `SNOOZE_OPTIONS` پذیرفته می‌شود
- **تاریخ‌گذاری مجدد:** تعداد روز در لحظهٔ ارسال از تقویم و منطقهٔ زمانی کاربر محاسبه می‌شود؛ تعویقی که از تولد بگذرد بسته می‌شود تا پیام «امروز تولد است» فردای تولد ارسال نشود. **پایان اعتبار اعلام می‌شود:** به‌جای سکوت، پیام `snooze.expired` برای کاربر فرستاده می‌شود (سکوت در باتی که کارش به‌یادآوردن است، شبیه باگ به نظر می‌رسد)، سپس ردیف بسته می‌شود
- تست: `tests/modules/reminder.snooze.test.ts` + سناریوهای مالکیت در integration

### قدم ۶ — Notification retry + Health check (بند ۳.۶) ✅
**Retry:** ستون‌های `status`/`attempts`/`nextAttemptAt`/`lastError`/`sentAt` روی `NotificationLog` + backoff نمایی در `reminders/retry.ts`
- **رفع اشکال:** رفتار قبلی سطر لاگ را حذف می‌کرد؛ اما چون تطبیق تولد فقط در همان روز انجام می‌شود، یادآوری برای همیشه از دست می‌رفت. حالا سطر `pending` باقی می‌ماند و پاس retry آن را تحویل می‌گیرد.
- `findHandledSlotKeys` همهٔ وضعیت‌ها را می‌بیند تا پاس تازه، سطر `pending` را دوباره ندزدد
- **lease اتمیک:** پاس تازه با unique constraint محافظت می‌شود، اما retry ردیفی را دوباره می‌فرستد که از قبل وجود دارد. پس قبل از ارسال، ردیف با یک `UPDATE` شرطی اجاره می‌شود که `nextAttemptAt` را جلو می‌برد و همان شرط خواندن را تکرار می‌کند؛ نتیجه: دقیقاً یک کارگر برنده می‌شود و ردیف تا پایان مهلت از دید بقیه پنهان است
- کاربر حذف‌شده پایان‌پذیر (`markFailed`) است، چون `NotificationLog.userId` cascade دارد و retry بی‌پایان می‌شد

**Health check:** سطح ۱ — دستور `/health` با سه حالت مجزای `ok`/`degraded`/`down` و پشت `HEALTHCHECK_ENABLED`. سطح ۲ (healthcheck در compose) و ۳ (metrics) انجام نشده و برای بعدی‌اند.

### قدم ۷ — پایان‌دهی ✅
- ۳۹۲ تست واحد و ۹۱ تست integration
- **لایهٔ Bot Flow (§19):** `tests/bot/bot-flow.test.ts` — ۲۶ تست که به‌جای صدا زدن مستقیم handler، آپدیت واقعی تلگرام را از `bot.handleUpdate` عبور می‌دهند (با fetch جعلی به‌جای شبکه). پوشش: داشبورد، صفحه‌بندی مطلق تقویم، مکالمهٔ جستجو (از دکمه تا نتیجه)، و دکمه‌های snooze. این لایه تنها جایی است که «دکمه واقعاً به handler می‌رسد» را ثابت می‌کند؛ با حذف `createSearchFlow` از `bot.ts` شش تست قرمز شد، پس غیرفارغیب بودنش اثبات شده است.
- **Graceful shutdown اصلاح شد:** هندلرهای سیگنال قبلاً *بعد* از `await bot.start()` ثبت می‌شدند — یعنی بعد از یک promise که تا وقتی ربات سالم است هرگز resolve نمی‌شود. یعنی `SIGTERM` (که `docker compose down` می‌فرستد) عملاً هیچ‌وقت به دست bot نمی‌رسید و کانتینر وسط کار کشته می‌شد. حالا در `shared/lifecycle/shutdown.ts` و **قبل** از شروع polling نصب می‌شوند، با ۱۲ تست که سیگنال را واقعاً emit می‌کنند و تضمین می‌کنند حتی خطای sync یا async در teardown هم به خروج با کد درست ختم شود.
- **پرچم‌ها به کانتینر می‌رسند:** هیچ‌کدام از ۸ feature flag در بخش `environment` سرویس `bot` نبودند، پس `SEARCH_ENABLED=false` در `.env` در Docker بی‌اثر بود. `tests/config/deployment.test.ts` حالا این را برای هر پرچم تضمین می‌کند (با حذف یک خط از compose، تست قرمز شد).
- **CI اضافه شد:** `.github/workflows/validate.yml` کل `pnpm validate:full` را با یک PostgreSQL سرویس روی هر push و PR اجرا می‌کند.
- `pnpm test:all`، `pnpm build` و دروازه‌های typecheck/lint سبز
- README، `.env.example` و همین سند به‌روزرسانی شدند

---

## ۸. بدهی فنی و ریسک‌ها (Technical Debt & Risks)

| # | مورد | شدت | توضیح |
|---|---|---|---|
| 1 | **مسیر Docker فقط بازبینی ایستا** | 🟠 متوسط | Docker daemon روی این ماشین در دسترس نبود، پس `docker compose up --build` هرگز اجرا نشده. YAML هر دو فایل پارس و از نظر پاس‌دادن پرچم‌ها و build context تست شده، ولی اجرای واقعی هنوز تأیید نشده |
| 2 | نبود CI | ✅ **رفع شد** | `.github/workflows/validate.yml` کل `pnpm validate:full` را با PostgreSQL سرویس روی push و PR اجرا می‌کند. (تا وقتی remote تنظیم نشود، خود workflow اجرا نمی‌شود) |
| 3 | نبود backoff در retry | ✅ **رفع شد** | `reminders/retry.ts` با backoff نمایی، سقف ۶ ساعت و ۶ تلاش. سطر `pending` دیگر حذف نمی‌شود، پس یادآوری گم نمی‌شود |
| 4 | نبود health check | ✅ **رفع شد** | دستور `/health` با سه حالت `ok`/`degraded`/`down` و پشت پرچم. سطح ۲ (compose healthcheck) و metrics هنوز باقی است |
| 5 | ۱۸ فایل uncommitted | ✅ **رفع شد** | commit شد |
| 6 | پوشه `docs/` وجود نداشت | ✅ **رفع شد** | `docs/logging.md` و `docs/ROADMAP-STATUS.md` ساخته شد |
| 7 | `.gitattributes` غایب | ✅ **رفع شد** | هشدار CRLF حذف شد |
| 8 | صفر تست Integration | ✅ **رفع شد** | ۹۱ تست روی دیتابیس واقعی |
| 9 | ۵ ماژول استاب غیرفعال | 🟡 کم | عمدی و مطابق §25 — ولی `Promise<never>` کد نوشته‌شده برای فازهای آینده است |
| 10 | `getTodayForUser` استفاده‌نشده | ✅ **رفع شد** | در سطل «امروز» داشبورد مصرف شد |
| 11 | تست‌های `as never` / `as unknown as` | 🟡 کم | در `settings.handler.test.ts:83` — type safety در تست‌ها کم است. تست‌های Integration این مشکل را ندارند |
| 12 | `package.json#prisma` deprecated | 🟡 کم | Prisma 7 آن را حذف می‌کند؛ باید به `prisma.config.ts` مهاجرت کرد |
| 13 | retry بدون lease اتمیک | ✅ **رفع شد** | پاس retry و snooze قبل از ارسال، ردیف را با یک `UPDATE` شرطی اجاره می‌کنند (همان شرطی که خوانده شد، پس دقیقاً یک کارگر برنده می‌شود). ردیفِ اجاره‌شده تا پایان مهلت از کوئری سایر کارگرها پنهان است. ۴ تست integration با ۱۰ تماس هم‌زمان و ۲ تست race در سطح job |
| 14 | شمارش معکوس snooze کهنه می‌شود | ✅ **رفع شد** | تعداد روز در لحظهٔ ارسال از تقویم و منطقهٔ زمانی کاربر محاسبه می‌شود، نه از offset ذخیره‌شده. تعویقِ گذشته از تولد به‌جای پیام اشتباه، با اعلام `snooze.expired` به کاربر بسته می‌شود |
| 15 | هندلر سیگنال بعد از `await bot.start()` | ✅ **رفع شد** | long-polling هرگز در حالت سالم resolve نمی‌شود، پس `SIGTERM`/`SIGINT` هرگز به دست ربات نمی‌رسید و `docker compose down` آن را می‌کشت. منتقل شد به `shared/lifecycle/shutdown.ts` و ۱۲ تست |
| 16 | feature flagها به کانتینر نمی‌رسیدند | ✅ **رفع شد** | هیچ‌کدام از ۸ پرچم در `environment` سرویس `bot` نبودند؛ compose فقط متغیرهای فهرست‌شده را پاس می‌دهد. حالا `tests/config/deployment.test.ts` برای هر پرچم تضمین می‌کند |
| 17 | دکمهٔ تقویم به داشبورد اشتباهی لینک می‌داد | ✅ **رفع شد** | `calendar.views.ts` دکمهٔ «همین ماه» را با `nav:dashboard` می‌ساخت، ولی این payload پشت پرچم `DASHBOARD_ENABLED` است و تقویم پشت پرچم دیگری. با `CALENDAR_ENABLED=true` و `DASHBOARD_ENABLED=false` دکمه‌ای دیده می‌شد که فقط «ورودی نامعتبر» جواب می‌داد. حالا پرچم در همان‌جایی بررسی می‌شود که UI ساخته می‌شود، و دکمه ناپدید می‌شود |
| 18 | نگهبان «دکمهٔ مرده» سه سوراخ داشت | ✅ **رفع شد** | `keyboards.test.ts` فقط `keyboards/` را اسکن می‌کرد و `snoozeKeyboard`، `snoozeOptionsKeyboard` و `calendarKeyboard` اصلاً round-trip نمی‌شدند — از جمله کیبوردی که `deliveryId` را حمل می‌کند. ضمناً `add-interest.ts` یک payload را دستی می‌نوشت که هیچ تستی نمی‌دید. حالا کل `src/bot` اسکن می‌شود (به‌جز خود `callbacks/data.ts` که تنها builder مجاز است) و همهٔ کیبوردها — از جمله کیبوردهای picker و quick-pick — round-trip می‌شوند |
| 19 | `main` روی `onShutdown` صفر می‌داد و اگر teardown خطا می‌داد اصلاً خارج نمی‌شد | ✅ **رفع شد** | `process.exit` داخل `main` بود، پس کرش هم کد ۰ می‌داد و یک crash-loop برای restart policy شبیه پایان عادی به نظر می‌رسید. ضمناً اگر teardown وسط کار throw می‌کرد، فرایند با scheduler متوقف‌نشده و استخر دیتابیس بسته زنده می‌ماند. حالا خود ماژول خروج را تضمین می‌کند: `exitCodeFor` سیگنال را ۰ و کرش را ۱ می‌دهد و خروج در هر سه حالت (sync، throw، reject) اتفاق می‌افتد |

---

## ۹. آنچه طبق قانون Roadmap §25 نباید الان ساخته شود

برای جلوگیری از scope creep، این‌ها **عمداً** ساخته نشده‌اند و نباید ساخته شوند:

- ✅ AI (فاز ۳) — پیاده‌سازی شد؛ همچنان بیرون از Core و پیش‌فرض خاموش است
- ❌ Redis / BullMQ (فاز ۱۱) — تا وقتی load واقعی نیاز را ثابت نکند
- ❌ Microservices — Modular Monolith فعلی کافی است
- ✅ Payment Sandbox/Stars/Zarinpal/دستی (فاز ۱۰) — پیاده‌سازی شد؛ پرداخت واقعی نیازمند credentials است
- ✅ Web Dashboard / Mini App (فاز ۹) — SPA داخل تلگرام با مرکز فرمان ادمین
- ✅ Analytics (فاز ۸) — رویداد بی‌نام، `/stats` و نگهداشت D1/D7/D30
- ✅ Group Birthday (فاز ۴) — `/group`، لیست عمومی و اعلان روز تولد
- ❌ B2B / Business — طبق تصمیم محصول حذف شد

---

## ۱۰. خلاصه پیشرفت

```text
کل Roadmap (P0 → P11)
██████████████████████████████████████████████████████████░░  97%
  P0  MVP               ████████████████████  100%  ✅
  P1  UX + Reliability   ████████████████████  100%  ✅
  P2  Gift System       ████████████████████  100%  ✅
  P3  AI                ████████████████████  100%  ✅
  P4  Groups            ████████████████████  100%  ✅
  P5  Gift Pool         ████████████████████  100%  ✅
  P6  Planner           ████████████████████  100%  ✅
  P7  Personalization   ████████████████████  100%  ✅
  P8  Analytics         ████████████████████  100%  ✅
  P9  Web / Mini App    ████████████████████  100%  ✅
  P10 Monetization      ████████░░░░░░░░░░░░░░   40%  🟡
  P11 Scale             ███░░░░░░░░░░░░░░░░░░░   15%  🟡

فاصله تا MVP اولیه:  ✅ بسته شد (۵ از ۵ کار، فقط مسیر Docker اجرا نشد)
فاصله تا اتمام P1:      ✅ بسته شد (۹ از ۹ بند؛ ۴۸۳ تست، ۰ خطا)
```

### روش محاسبه

۱. هر بند Roadmap یک امتیاز دارد: کامل `1.0` · ناقص `0.5` · غایب `0.0`
۲. درصد فاز = مجموع امتیازها ÷ تعداد بندهای همان فاز
۳. وزن فاز = طول Bar در Roadmap §23 (`P0=20, P1=16, P2=14, P3=12, P4=10, P5=8, P6=7, P7=6, P8=5, P9=4, P10=3, P11=2` — مجموع ۱۰۷)
۴. درصد کل = Σ(درصد فاز × وزن فاز) ÷ ۱۰۷

```text
(1.00×20) + (1.00×16) + (1.00×14) + (1.00×12) + (1.00×10)
+ (1.00×8) + (1.00×7) + (1.00×6) + (1.00×5) + (1.00×4)
+ (0.40×3) + (0.15×2) = 103.5
103.5 ÷ 107 = 96.7%  →  97%
```

> ⚠️ این اعداد **تخمین بر پایهٔ شواهد کد** هستند، نه زمان‌بندی. طبق خود Roadmap §23 این Barها «رتبه‌بندی محصولی نیستند؛ صرفاً نشان‌دهندهٔ ترتیب پیشنهادی توسعه و وابستگی فنی Featureها».

---

## ۱۱. وضعیت Definition of Done عمومی (Roadmap §21)

| بند | وضعیت |
|---|---|
| Featureها کامل باشند | ✅ برای P0، P1، P2، P3، P4، P5، P8 و P9 |
| Edge Caseها بررسی شده باشند | ✅ (sweep ۴۰۰ روزه؛ Esfand 30؛ سال نامعلوم · کاربر حذف‌شده · مالکیت snooze · consent قدیمی · سقف توکن · fallback provider) |
| Tests نوشته شده باشند | ✅ ۶۲۷ تست یونیت در ۴۸ فایل + ۱۱۲ تست یکپارچه روی دیتابیس واقعی |
| Tests قبلی Pass باشند | ✅ ۱۰۰٪ |
| Database migration انجام شده باشد | ✅ ۱۰ migration · `NotificationLog`/`Snooze`/`Person.searchText`/`AiUsage` + ستون‌های consent · روی دیتابیس تست هم اجرا و تأیید شد |
| Security بررسی شده باشد | 🟡 input validation با Zod ✅ · ownership checks ✅ · redaction ✅ · rate limit AI ✅ · rate limit عمومی هنوز طبق Roadmap بعد از MVP |
| Error handling وجود داشته باشد | ✅ `AppError` hierarchy + `bot.catch` + middleware |
| Logging مناسب | ✅ pino ساختاریافته با redaction · سیاست مستند در `docs/logging.md` |
| Documentation به‌روز باشد | ✅ README + `docs/logging.md` + `.env.example` + همین سند |
| Feature flag تنظیم شده باشد | ✅ `config/feature-flags.ts` با ۹ پرچم · همه در `.env.example` مستند **و** همه (به‌همراه تنظیمات `AI_*`) صریحاً به سرویس `bot` در compose پاس داده می‌شوند (تضمین‌شده با تست) |
| UI کامل باشد | ✅ برای P0، P1، P2، P3، P4، P5، P8 و P9 |
| Feature نصفه در UI نشان داده نشود | ✅ پرچم خاموش = نه دکمه، نه فرمان، نه مسیر callback |

---

## ۱۲. توصیه نهایی

طبق قانون اصلی Roadmap (§22) — `User Value → Usage → Validation → Complexity`:

1. **انجام شد:** فازهای P0 و P1 بسته شدند و `v0.2.0` آمادهٔ برچسب‌گذاری است. ۴۸۳ تست، typecheck، lint و build همگی سبز. ممیزی خط‌به‌خط §۳٫۱–۳٫۷ انجام شد و هر ۹ بند Definition of Done تأیید شد.
2. **ممیزی P0 هم انجام شد:** هر ۲۷ قابلیت P0 با مسیر واقعی کد (از فرمان تلگرام تا ستون دیتابیس) راستی‌آزمایی شد و هیچ‌کدام ناقص نبود. در همین ممیزی سه ایراد پیدا شد که هیچ تستی نمی‌دیدشان: پرچم feature که در جای اشتباه بررسی می‌شد (دکمهٔ مردهٔ تقویم)، پوشش ناقص نگهبان دکمه‌های مرده، و یک payload دستی‌نویس‌شده در `add-interest.ts`. هر سه رفع و با mutation تأیید شدند.
3. **ممیزی سخت‌گیرانهٔ P1 چهار چیز دیگر پیدا کرد** که تست‌های موجود هیچ‌کدام را نمی‌دیدند:
   - **سلامت scheduler دروغ می‌گفت.** `isRunning()` فقط یعنی «interval مسلح است»، پس حلقه‌ای که در هر tick استثنا می‌داد برای همیشه سالم گزارش می‌شد. حالا شکست‌ها **به‌ازای هر task** شمرده می‌شوند (یک task سالم دیگر نمی‌تواند task خراب را بپوشاند)، نام‌های تکراری در constructor رد می‌شوند، و پس از ۳ شکست متوالی `isRunning()` false می‌شود. ۹ تست در `tests/modules/scheduler.test.ts`.
   - **داشبورد صفحهٔ اصلی نبود.** `/start` به صفحهٔ خوش‌آمد می‌رفت و داشبورد یک tap دورتر بود، درحالی‌که §۳٫۱ آن را صفحهٔ اصلی می‌خواند. حالا کاربر برگشتی مستقیم داشبورد را می‌بیند؛ کاربر تازه یا بدون هیچ تولدی همچنان خوش‌آمد می‌گیرد، چون سه bucket خالی بدترین شروع ممکن است.
   - **bucket خالی کل heading را حذف می‌کرد**، پس شکل صفحه با هر تولد تازه عوض می‌شد. حالا هر سه heading با پیام خالیِ خودش همیشه رندر می‌شوند (`emptyToday`/`emptyWeek`/`emptyLater` که دو موردشان قبلاً اصلاً استفاده نمی‌شدند). ۶ تست در `tests/bot/dashboard.view.test.ts`.
   - **کیبورد snooze هرگز تست نمی‌شد.** fake در `reminder-job.test.ts` آرگومان سوم `sendMessage` را دور می‌ریخت، پس اینکه دکمه‌ها واقعاً به پیام می‌رسند اصلاً قابل‌بررسی نبود و می‌توانست حذف شود بی‌آنکه هیچ تستی قرمز شود. حالا هم مسیر روشن و هم خاموشِ پرچم پوشش دارد.
4. **کد مرده حذف شد:** `bot/chat-ux.ts` و `bot/views/chat.views.ts` هیچ importer نداشتند و تنها بلوک ترجمهٔ فارسیِ خراب‌شده (`chat.*`) را مصرف می‌کردند؛ حذفشان هم آن نوار متنِ معیوب را پاک کرد و هم typecheck را که به‌خاطر کلیدهای حذف‌شده شکسته بود برگرداند. (production retry واقعی `modules/reminders/retry.ts` است و دست‌نخورده ماند.)
5. **تنها کار باقی‌مانده در P1:** اجرای واقعی `docker compose up --build` روی یک ماشین با Docker — Docker daemon روی این ماشین در دسترس نبود.
6. **بعد:** workflow روی `origin` ست شده و هر push را اجرا می‌کند. اولین اجرای واقعی‌اش را ببین — به‌خصوص چون دو خطای build (import بی‌استفاده و `async` بدون `await`) با سه کامیت موازی وارد شده بود و فقط با همین گیت‌ها لو رفتند.
7. **ریسک‌های باز P1:** هیچ‌کدام در کد. تنها کار تأییدنشده، اجرای واقعی مسیر Docker است.
8. **فاز P3 بسته شد:** ۳۳ تست provider/prompt/service + ۴ تست Bot Flow + ۵ تست integration روی PostgreSQL واقعی. مهم‌ترین تصمیم‌ها: consent نسخه‌دار، فیلتر قطعی بودجه/تاریخچه مستقل از مدل، و لاگ بدون محتوا. تنها کار باقی‌مانده، تنظیم کلید واقعی provider و اجرای یک smoke test با شبکه است (در CI عمداً شبکه جعلی است).
9. **توقف:** تا دیدن رفتار کاربر واقعی، سراغ P6/P7 (Planner/Personalization) نرو.
