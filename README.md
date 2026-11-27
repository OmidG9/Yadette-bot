# Yadette

> دستیار تلگرامی یادته — تولد آدم‌های مهم زندگیت رو فراموش نکن.

یک ربات Telegram برای ثبت تولدها (شمسی)، یادآوری ۷/۳/۱ روز قبل و روز تولد، نگهداری علایق و یادداشت هر شخص، و دفتر هدیه (ایده، ویشلیست، تاریخچه و بودجه) — به‌همراه مینی‌اپ داخل تلگرام برای کاربر و ادمین.

- دستیار هوشمند **اختیاری** (فاز ۳): پیشنهاد کادو، پیام تولد و کپشن استوری — خاموش به‌صورت پیش‌فرض، با رضایت صریح کاربر
- تاریخ‌ها کاملاً جلالی: «۱۸ مهر ۱۳۸۰» یا «۲ آبان» (بدون سال)
- هر کاربر فقط داده‌های خودش را می‌بیند (مالکیت در سطح query)
- یادآوری تکراری هرگز ارسال نمی‌شود (claim اتمیک روی دیتابیس)

## روشن کردن پروژه محلی

```bash
pnpm install
cp .env.example .env      # BOT_TOKEN را پر کن
docker compose up -d db   # یا یک Postgres دلخواه
pnpm db:migrate
pnpm dev
```

با Docker برای همه‌چیز:

```bash
# در فایل .env فقط BOT_TOKEN را تنظیم کن
docker compose up -d --build
```

compose سه سرویس دارد: `db` (PostgreSQL 16 با healthcheck)، `migrate` (یک‌بار `prisma migrate deploy` می‌زند و تمام می‌شود) و `bot` که بعد از موفقیت migration بالا می‌آید. ایمیج چندمرحله‌ای است: build، migrate، prod-deps و runtime؛ در runtime فقط dev dependencyها حذف شده‌اند، کاربر `node` است و `tini` برای مدیریت سیگنال‌ها استفاده می‌شود.

پورت‌های دیتابیس و سرویس‌های HTTP به‌صورت پیش‌فرض فقط روی `127.0.0.1` باز می‌شوند و لاگ‌ها چرخش دارند. برای استقرار روی Ubuntu + aaPanel، [`docs/DEPLOY.md`](docs/DEPLOY.md) و پوشهٔ [`deploy/`](deploy) را ببین.

نُه feature flag در `.env` قابل تنظیم‌اند و همگی صریحاً به سرویس `bot` پاس داده می‌شوند — compose فقط متغیرهایی را که در بخش `environment` نوشته شده‌اند به کانتینر می‌برد. `docker compose down` و `docker stop` سیگنال `SIGTERM` می‌فرستند و ربات قبل از خروج زمان‌بند را متوقف و اتصال دیتابیس را می‌بندد.

## متغیرهای محیطی

| متغیر | پیش‌فرض | توضیح |
| --- | --- | --- |
| `BOT_TOKEN` | — | اجباری، توکن BotFather |
| `DATABASE_URL` | — | اجباری، آدرس PostgreSQL |
| `TEST_DATABASE_URL` | — | فقط برای `pnpm test:integration` (دیتابیس جدا) |
| `DEFAULT_TIMEZONE` | `Asia/Tehran` | منطقه زمانی کاربر جدید |
| `DEFAULT_LANGUAGE` | `fa` | زبان کاربر جدید |
| `REMINDER_CHECK_INTERVAL_MS` | `60000` | فاصله بررسی یادآوری‌ها |
| `LOG_LEVEL` | `info` | سطح لاگ (pino) |
| `AI_ENABLED` | `false` | نمایش دستیار هوشمند؛ کلید provider هم لازم است |
| `AI_PROVIDER` | `openai` | `openai` یا `gemini` |
| `AI_API_KEY` / `AI_MODEL` | — | کلید و مدل provider؛ خالی‌بودن کلید UI را پنهان می‌کند |
| `AI_REQUESTS_PER_DAY` / `AI_TOKENS_PER_DAY` | `20` / `50000` | سقف روزانهٔ هر کاربر |

## معماری

Modular monolith: هر ماژول یک دامنه است و فقط از طریق interface با بقیه حرف می‌زند.

```
src/
  main.ts              entrypoint: DB → bot → scheduler → graceful shutdown
  container.ts         composition root (تنها جایی که Prisma شناخته می‌شود)
  bot/                 لایه Telegram: context، middleware، commands، keyboards،
                       views، callbackها و conversationها (state در دیتابیس)
  modules/
    users/             ثبت کاربر و تنظیمات پایه
    people/            افراد، علایق، حذف نرم
    birthdays/         محاسبه تکرار سالانه (Jalali) — خالص و قابل تست
    reminders/         یادآوری‌ها، due detection، claim/release
    settings/          منطقه زمانی، زبان، فعال/غیرفعال یادآوری
    gifts|groups|analytics|miniapp|ai/   فعال (P2/P3/P4/P8/P9)
    wishlist|messages/                   placeholder غیرفعال برای فاز بعد
  jobs/                ارسال یادآوری در Telegram
  shared/              config، logger، errors، i18n، تاریخ و ابزارها
```

قواعد مهم:

- **تاریخ جلالی مبنای تکرار است.** `Person` ماه/روز/سال جلالی نگه می‌دارد؛ «۳۰ اسفند» در سال‌های غیرکبیسه روی ۲۹ اسفند یادآوری می‌شود.
- **منطقه زمانی کاربر ملاک است.** «امروز» برای هر کاربر در `User.timezone` محاسبه می‌شود.
- **مکالمه‌ها stateless-ish هستند:** وضعیت در جدول `UserFlowState` ذخیره می‌شود، پس ری‌استارت یا چند نمونه (instance) مشکلی ایجاد نمی‌کند.
- **callback data هرگز مستقیم استفاده نمی‌شود:** اول با Zod اعتبارسنجی و بعد به مالکیت رکورد چک می‌شود.
- **AI بیرون از Core است:** ماژول `modules/ai` فقط پیشنهاد/متن می‌سازد؛ منطق تولد، یادآوری و مالکیت هیچ وابستگی‌ای به آن ندارد و خاموش‌کردنش هیچ داده‌ای را خراب نمی‌کند.

## دستورها

| دستور | کار |
| --- | --- |
| `pnpm dev` | اجرا در حالت watch |
| `pnpm build` | بیلد TypeScript |
| `pnpm start` | اجرای بیلد |
| `pnpm test` | تست‌های یکتا (vitest) |
| `pnpm test:integration` | تست‌های دیتابیسی (PostgreSQL واقعی) |
| `pnpm test:all` | هر دو |
| `pnpm load:test` | تست بار واقعی روی PostgreSQL (کاربران همزمان + انفجار یادآوری) |
| `pnpm lint` / `pnpm format` | eslint / prettier |
| `pnpm typecheck` | فقط بررسی تایپ |
| `pnpm validate` | typecheck + lint + test + build |
| `pnpm validate:full` | همان + تست‌های دیتابیسی |
| `pnpm db:generate` | ساخت Prisma Client |
| `pnpm db:migrate` | اعمال migration |

## تست

```bash
pnpm test              # تست‌های یکتا (بدون دیتابیس)
pnpm test:integration  # تست‌های دیتابیسی (PostgreSQL واقعی)
pnpm test:all          # هر دو
```

**یونیت:** مبدل و parse تاریخ، محاسبه تکرار سالانه، انتخاب یادآوری‌های due بر اساس منطقه زمانی، و claim/release برای جلوگیری از ارسال تکراری. هیچ دیتابیسی لازم نیست و همیشه اجرا می‌شود.

**یکپارچه (Integration):** `tests/integration/` همان Repositoryهای واقعی Prisma را روی یک PostgreSQL واقعی اجرا می‌کند — چیزهایی که با Fake قابل پوشش نیست: مسابقهٔ روی unique constraint، رفتار `skipDuplicates`، تراکنش‌ها، و cascade delete.

قبل از اولین اجرا یک دیتابیس جدا بساز (هرگز همان دیتابیس توسعه نباشد) و `TEST_DATABASE_URL` را در `.env` بگذار:

```bash
createdb -U yadette yadette_test
```

قبل از هر اجرا، migrationها روی این دیتابیس اعمال و جدول‌ها خالی می‌شوند. اگر `TEST_DATABASE_URL` و `DATABASE_URL` یک نام داشته باشند، اجرا **قبل از هر تغییری متوقف می‌شود** تا داده‌های واقعی پاک نشوند.

**Bot Flow:** `tests/bot/bot-flow.test.ts` آپدیت واقعی تلگرام را از `bot.handleUpdate` عبور می‌دهد (با fetch جعلی به‌جای شبکه)، پس مسیر واقعی از دکمه تا handler و دیتابیس تست می‌شود.

**تست بار:** `scripts/load-test.ts` هزاران کاربر همزمان را از `/start` تا ذخیرهٔ شخص عبور می‌دهد و بعد دو worker یادآوری را همزمان روی یک دیتابیس واقعی اجرا می‌کند. نام دیتابیس باید به `_test` یا `_load` ختم شود، چون ابتدا همهٔ جدول‌ها خالی می‌شوند:

```bash
$env:DATABASE_URL="postgresql://yadette:yadette@localhost:5432/yadette_test?schema=public"
pnpm load:test --users=10000 --concurrency=96
```

نتیجهٔ آخرین اجرا در [`docs/load-test-results.md`](docs/load-test-results.md) است.

**در CI:** `.github/workflows/validate.yml` روی هر push و PR کل `pnpm validate:full` را با یک PostgreSQL سرویس اجرا می‌کند.

## نکته ویندوز

`pnpm build` یک `prisma generate` اجرا می‌کند که باید فایل `query_engine-*.dll.node` را جابه‌جا کند. اگر `pnpm dev` هم‌زمان در حال اجرا باشد، ویندوز فایل را قفل نگه می‌دارد و بیلد با `EPERM ... rename` شکست می‌خورد. راه‌حل: `pnpm dev` را متوقف کن، بعد `pnpm build` را اجرا کن.

## اگر migration یا استارت نشد

1. اول مطمئن شو PostgreSQL روی پورت `5432` در حال اجراست:
   ```powershell
   Get-Service postgresql-x64-18
   Test-NetConnection 127.0.0.1 -Port 5432
   ```
2. migrationها را غیرتعاملی اعمال کن:
   ```bash
   pnpm db:migrate:deploy
   pnpm prisma migrate status
   ```
3. اگر `EPERM ... query_engine` دیدی، یعنی `pnpm dev` فایل Prisma را قفل کرده است. اول dev را ببند، بعد migrate/build را بزن و دوباره `pnpm dev` را اجرا کن.
4. اگر از Docker استفاده می‌کنی، به‌جای Postgres محلی:
   ```bash
   docker compose up -d db
   pnpm db:migrate:deploy
   pnpm dev
   ```

بررسی سریع سلامت بدون تلگرام:

```bash
pnpm build
node --input-type=module -e "import('./dist/main.js'); setTimeout(() => process.emit('SIGTERM'), 8000);"
```

باید `db.connected`، `bot.initialized`، `polling started` و در پایان `db.disconnected` را ببینی.

## مستندات

| فایل | محتوا |
| --- | --- |
| [`docs/ROADMAP-STATUS.md`](docs/ROADMAP-STATUS.md) | وضعیت پیشرفت هر فاز، درصد پیشرفت، و کارهای باقی‌مانده |
| [`docs/logging.md`](docs/logging.md) | سیاست لاگ: چه چیزی مجاز است، چه چیزی ممنوع، و الگوی استاندارد |
| [`docs/BUGFIX-REPORT.md`](docs/BUGFIX-REPORT.md) | گزارش باگ‌های پیدا‌شده در تست بار و سخت‌گیرانه، علت ریشه‌ای و تست هر رفع |
| [`docs/MONETIZATION-PLAN.md`](docs/MONETIZATION-PLAN.md) | پلن کسب درآمد: سه طرح Free/Plus/Family، affiliate و اقتصاد واحد |
| [`docs/PAYMENTS-SETUP.md`](docs/PAYMENTS-SETUP.md) | راهنمای اتصال Sandbox، Telegram Stars، زرین‌پال، کارت‌به‌کارت و کریپتو |
| [`docs/CALENDAR-FEED.md`](docs/CALENDAR-FEED.md) | لینک عمومی تقویم، فید `webcal`، Reverse Proxy و نکات امنیتی |
| [`docs/ANALYTICS.md`](docs/ANALYTICS.md) | رویدادهای بی‌نام، `/stats` ادمین، فرمول نگهداشت و حریم خصوصی |
| [`docs/AI.md`](docs/AI.md) | دستیار هوشمند: providerها، consent، حریم خصوصی، سقف هزینه و راه‌اندازی |
| [`docs/MINIAPP.md`](docs/MINIAPP.md) | مینی‌اپ تلگرام: فعال‌سازی، Reverse Proxy، احراز هویت و پیش‌نمایش |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | استقرار روی Ubuntu + aaPanel، بدون دامنه و بدون دست‌زدن به فایروال پنل |
| [`docs/load-test-results.md`](docs/load-test-results.md) | آخرین نتیجهٔ تست بار ۱۰٬۰۰۰ کاربر روی PostgreSQL واقعی |
| [`Prompts/Yadette — Product Roadmap & Development Phases.md`](Prompts/Yadette%20%E2%80%94%20Product%20Roadmap%20%26%20Development%20Phases.md) | نقشه راه اصلی محصول (P0 تا P11) |

## طرح‌ها و پرداخت

سه طرح وجود دارد:

- **Free:** تا ۱۰ نفر، یادآوری تلگرام، ایده/ویشلیست/تاریخچه هدیه.
- **Plus:** افراد نامحدود + خروجی تقویم گوشی به‌شکل لینک عمومی یا فایل `.ics`، با آلارم (۷ روز قبل، ۱ روز قبل، صبح تولد).
- **Family:** تا ۵ حساب با یک پرداخت و لینک دعوت.

پیش‌فرض `PAYMENTS_MODE=sandbox` است؛ یعنی هیچ پول واقعی جابه‌جا نمی‌شود و همهٔ روش‌ها با دکمهٔ «تأیید پرداخت آزمایشی» قابل تست‌اند. برای اتصال واقعی Telegram Stars، زرین‌پال، کارت‌به‌کارت و کریپتو، [`docs/PAYMENTS-SETUP.md`](docs/PAYMENTS-SETUP.md) را بخوان.

```bash
/plans          # طرح‌ها و پرداخت
/payments       # صف پرداخت دستی، فقط برای ADMIN_TELEGRAM_IDS
/stats          # گزارش آنالیتیکس، فقط برای ADMIN_TELEGRAM_IDS
/admin          # بررسی ادمین بودن و نمایش آیدی عددی تلگرام
/app            # باز کردن مینی‌اپ (وقتی WEBAPP_BASE_URL تنظیم شده باشد)
```

بعد از تغییر `ADMIN_TELEGRAM_IDS` ربات را یک‌بار ری‌استارت کن؛ منوی دستورات و دکمهٔ «📊 آمار» در تنظیمات فقط بعد از ری‌استارت ظاهر می‌شوند.

آنالیتیکس بی‌نام است (HMAC شناسهٔ کاربر، بدون اسم/یادداشت/متن پیام) و با `ANALYTICS_ENABLED=false` کامل خاموش می‌شود. جزئیات: [`docs/ANALYTICS.md`](docs/ANALYTICS.md).

## دستیار هوشمند (فاز ۳)

دستیار AI اختیاری است و فقط بعد از تأیید صریح حریم خصوصی فعال می‌شود. سه کار انجام می‌دهد:

- 🎁 **پیشنهاد کادو** بر اساس علایق، بودجه، ویش‌لیست و تاریخچهٔ هدیه (پیشنهادهای خارج از بودجه یا تکراری فیلتر می‌شوند)
- ✍️ **پیام تولد** در پنج لحن
- 📸 **کپشن استوری** برای اینستاگرام، وضعیت تلگرام و پست

برای روشن‌کردن، در `.env` این‌ها را بگذار:

```env
AI_ENABLED=true
AI_PROVIDER=openai        # یا gemini
AI_API_KEY=...
AI_MODEL=gpt-4o-mini      # برای Gemini: gemini-2.0-flash
```

بدون `AI_API_KEY` هیچ دکمه‌ای در UI ساخته نمی‌شود. بعد از تغییر `.env` ربات را ری‌استارت کن. سقف درخواست/توکن روزانه، rate limit دقیقه‌ای، timeout و fallback اختیاری در `docs/AI.md` توضیح داده شده‌اند. هیچ پرامپت یا متنی لاگ نمی‌شود و اطلاعات فقط پس از consent کاربر به provider می‌رود.

## فاز بعد

فاز ۱ (تجربه کاربری و پایداری) کامل است: Feature Flag، داشبورد تولدهای نزدیک، جستجو، تقویم، Snooze و Health Check.

فاز ۲ (Gift Intelligence) پیاده‌سازی شد: ایده‌های هدیه بر اساس علایق، ویشلیست، تاریخچه هدیه و بودجه؛ بدون AI و با منطق قطعی.

فاز ۳ (AI Layer) هم پیاده‌سازی شد: provider abstraction (OpenAI/Gemini)، پیشنهاد کادو، پیام تولد، کپشن استوری، consent، سقف مصرف و fallback — با پرچم خاموش و بدون اثر روی Core.

فاز ۸ (Analytics) هم پیاده‌سازی شد: رویدادهای بی‌نام با HMAC، گزارش `/stats` برای ادمین، نرخ ارسال یادآوری و نگهداشت D1/D7/D30.

فاز ۴ (تولدهای گروه)، فاز ۵ (استخر هدیهٔ مشترک)، فاز ۶ (چک‌لیست تولد و تاریخ‌های مهم) و فاز ۷ (تاریخچهٔ شخصی) هم اضافه شدند: لیست عمومی تولد، اعلان روز تولد، ثبت سهم اعضا برای خرید هدیه — بدون پرداخت واقعی — برنامه‌ریزی تولد هر شخص و حافظهٔ سال‌به‌سال کادوها و علایق.

**مینی‌اپ تلگرام** هم اضافه شد: یک SPA فارسی/RTL با طراحی تیره و شیشه‌ای برای خانه، افراد، تقویم، هدیه‌ها، تنظیمات و مرکز فرمان ادمین. فعال‌سازی و امنیت: [`docs/MINIAPP.md`](docs/MINIAPP.md).

## تولد در گروه

ربات را به گروه اضافه کن؛ پیام خوش‌آمد و راهنمای دستورها می‌آید. فقط ادمین گروه می‌تواند لیست را تغییر دهد:

```bash
/group                          # دیدن لیست تولدهای گروه
/group add رضا | ۱۸ مهر ۱۳۸۰    # نام | تاریخ (سال اختیاری)
/group remove ۲                 # حذف مورد شماره ۲
/group on                       # روشن‌کردن اعلام روز تولد
/group off                      # خاموش‌کردن اعلام
```

لیست گروه کاملاً جداست از افراد خصوصی: هیچ اسم، یادداشت یا علاقه‌ای از چت خصوصی به گروه نمی‌رود. اعلان هر تولد سالی یک‌بار و از ساعت ۹ به وقت گروه ارسال می‌شود؛ claim اتمیک در دیتابیس از ارسال تکراری با چند worker جلوگیری می‌کند. اگر ربات از گروه حذف شود، دادهٔ همان گروه پاک می‌شود. با `GROUPS_ENABLED=false` کل این مسیر خاموش می‌شود.

## استخر هدیهٔ گروه

برای خرید مشترک یک هدیه، ادمین گروه یک استخر می‌سازد و هر عضو سهم خودش را ثبت می‌کند:

```bash
/pool                                      # دیدن استخر و پیشرفت
/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰      # ساخت (فقط ادمین)
/pool new ... | name                       # نمایش فقط نام
/pool new ... | anonymous                  # نمایش ناشناس
/pool pay ۱٬۰۰۰٬۰۰۰                       # ثبت/به‌روزرسانی سهم خودم
/pool remove                               # حذف سهم خودم
/pool privacy amount|name|anonymous        # تغییر نمایش (فقط ادمین)
/pool delete                               # حذف استخر (فقط ادمین)
```

یک گروه در هر لحظه یک استخر دارد؛ برای ساخت استخر جدید اول استخر قبلی را حذف کن. در حالت «ناشناس» فقط تعداد مشارکت‌کننده‌ها و جمع کل دیده می‌شود و در حالت «فقط نام» مبلغ هر نفر پنهان می‌ماند. این مرحله عمداً فقط ثبت سهم است و هیچ درگاه پرداخت یا تسویه‌ای ندارد. بررسی ادمین بودن هم مثل `/group` با `getChatMember` انجام می‌شود.

> نکتهٔ تلگرام: اگر ربات در حالت Privacy Mode باشد، دستورهای تایپ‌شدهٔ ساده را دریافت نمی‌کند. یا Privacy Mode را در BotFather خاموش کن، یا دستور را به‌شکل `/pool@YourBotUsername` بفرست. انتخاب دستور از منوی گروه خودش نام ربات را اضافه می‌کند.

## چک‌لیست و تاریخ‌های مهم

روی صفحهٔ هر شخص دو دکمهٔ جدید هست:

- **🎂 چک‌لیست تولد:** قالب پیش‌فرض شش‌قدمی (کادو، کیک، هماهنگی، پیام، رستوران) با یک دکمه، افزودن کار سفارشی، تیک‌زدن درجا و حذف با شماره.
- **📅 تاریخ‌های مهم:** سالگرد، ازدواج، دوستی یا رویداد سفارشی؛ تکرار سالانه پیش‌فرض و حالت `once` برای یک‌باره.

برای افزودن تاریخ مهم:

```text
wedding | ۱۸ مهر ۱۳۹۰
custom | ۲۱ آذر | جشن خانه
friendship | ۵ اردیبهشت | once
```

`once` یعنی بدون تکرار و سالش الزامی است. همهٔ این‌ها به ازای هر شخص ذخیره می‌شوند و با حذف شخص پاک می‌شوند.

## تاریخچه و شخصی‌سازی

دکمهٔ **«📖 تاریخچه»** روی صفحهٔ هر شخص یک پروفایل کامل نشان می‌دهد:

- 🎂 تولد، ❤️ علایق فعلی، 📝 یادداشت و 💰 بودجه
- 🎁 کادوهای قبلی **سال‌به‌سال** (جدیدترین اول) + «سال نامشخص»
- 📈 **سیر علاقه‌ها:** هر افزودن/حذف/تغییر علاقه به‌صورت تایم‌لاین ثبت می‌شود

علاوه بر این، سیستم **هشدار کادوی تکراری** دارد: اگر ایده یا ویش‌لیستی شبیه کادویی باشد که قبلاً خریده‌ای، پیام «⚠️ مشابه کادوی قبلی» می‌گیری. این مقایسه قطعی است (اشتراک کلمه‌های معنادار عنوان‌ها) و هیچ داده‌ای به سرویس بیرونی نمی‌رود.

برای مقیاس افقی، `Scheduler` و `BirthdayReminderJob` طوری نوشته شده‌اند که جایگزینی با BullMQ فقط تغییر محل اجرا باشد. ماژول `messages` هنوز placeholder است؛ `ai` پیاده‌سازی شده اما پیش‌فرض خاموش است و به کلید provider و رضایت کاربر نیاز دارد. وضعیت دقیق در [`docs/ROADMAP-STATUS.md`](docs/ROADMAP-STATUS.md).
