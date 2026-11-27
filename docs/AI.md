# دستیار هوشمند Yadette (فاز ۳)

> وضعیت: پیاده‌سازی‌شده و به‌صورت پیش‌فرض **خاموش**. برای فعال‌سازی هم `AI_ENABLED=true` لازم است و هم `AI_API_KEY`؛ بدون کلید، هیچ دکمه‌ای در UI ساخته نمی‌شود.

این سند معماری، محدودیت‌ها و سیاست حریم خصوصی لایهٔ AI را توضیح می‌دهد. لایهٔ AI هیچ‌وقت جای منطق اصلی تولد/یادآوری را نمی‌گیرد و قطع آن نباید هیچ قابلیت موجودی را از کار بیندازد.

---

## ۱. معماری

```text
Telegram (person page / settings)
        │  consent + ownership checks
        ▼
AIService ───────────────┐
  ├─ GiftSuggestionService (gift_suggestions)
  ├─ BirthdayMessageService (birthday_message)
  └─ StoryCaptionService (story_caption)
        │ prompts + budget/history filters + output validation
        ▼
AIProvider (interface)
  ├─ OpenAIProvider   (Chat Completions; OpenAI or compatible gateway)
  └─ GeminiProvider   (generateContent)
        │
        └─ optional AIProviderChain fallback
```

فایل‌های اصلی:

| فایل | نقش |
| --- | --- |
| `src/modules/ai/ai.service.ts` | consent، rate limit، quota، prompt، فراخوانی provider، اعتبارسنجی خروجی و لاگ |
| `src/modules/ai/ai.providers.ts` | آداپتور OpenAI/Gemini، timeout، خطاها و fallback |
| `src/modules/ai/ai.prompts.ts` | پرامپت‌های خالص + سقف طول + خنثی‌سازی delimiter |
| `src/modules/ai/ai.output.ts` | پارس JSON، فیلتر طول/قیمت، پاک‌سازی متن |
| `src/modules/ai/ai.repository.ts` | شمارندهٔ روزانه در PostgreSQL |
| `src/modules/ai/ai.rate-limit.ts` | محدودیت burst در حافظه (بدون Redis) |
| `src/bot/callbacks/ai.callbacks.ts` | مسیر Telegram و پیام‌های خطا |
| `src/bot/views/ai.views.ts` / `src/bot/keyboards/ai.ts` | UI دستیار |

---

## ۲. قابلیت‌ها

### ۲.۱ پیشنهاد کادو

ورودی محدود به همان شخص است: اسم، سن، علایق، یادداشت، بودجه، ویش‌لیست و تاریخچهٔ هدیه.
از مدل دقیقاً ۳ پیشنهاد خواسته می‌شود؛ قبل از نمایش:

- پیشنهادهایی که با تاریخچه یا ویش‌لیست هم‌پوشانی دارند حذف می‌شوند؛
- پیشنهادهایی که `estimatedPrice` آن‌ها از سقف بودجه بیشتر است حذف می‌شوند؛
- اگر همه حذف شوند، پیام «با این بودجه پیشنهاد مطمئنی پیدا نکردم» نمایش داده می‌شود و کاربر به ایده‌های ثابت صفحهٔ هدیه هدایت می‌شود.

### ۲.۲ پیام تولد

پنج لحن: احساسی، خنده‌دار، صمیمی، رسمی، کوتاه. خروجی متن خالص است، طول آن محدود می‌شود، HTML آن escape می‌شود و در `<blockquote>` نمایش داده می‌شود.

### ۲.۳ کپشن استوری

یک فراخوانی، سه خروجی ساختاریافته: متن استوری، وضعیت تلگرام و کپشن پست. هر سه اعتبارسنجی و length-cap می‌شوند.

---

## ۳. حریم خصوصی

### چه چیزی فرستاده می‌شود؟

فقط فیلدهای لازم برای همان عملیات:

- **کادو:** اسم، سن، علایق، یادداشت، بازهٔ بودجه، عنوان هدیه‌های قبلی و ویش‌لیست
- **پیام تولد:** اسم، سن، علایق، یادداشت، لحن
- **کپشن:** اسم، سن، علایق، یادداشت

### چه چیزی فرستاده نمی‌شود؟

- آیدی عددی تلگرام، username، نام خانوادگی
- لیست کامل افراد یا رابطهٔ بین افراد
- تاریخچهٔ یادآوری‌ها و لاگ‌های ارسال
- هیچ داده‌ای بدون consent معتبر

### Consent

- consent صریح است و از «⚙️ تنظیمات → 🤖 هوش مصنوعی» یا اولین ورود به دستیار گرفته می‌شود.
- `User.aiConsentAt` و `User.aiConsentVersion` ذخیره می‌شوند.
- با افزایش `AI_CONSENT_VERSION` (مثلاً بعد از تغییر سیاست حریم خصوصی)، consent قبلی دیگر معتبر نیست و کاربر باید دوباره تأیید کند.
- خاموش‌کردن دستیار فوراً جلوی درخواست‌های بعدی را می‌گیرد. داده‌های ذخیره‌شدهٔ شخص حذف نمی‌شوند، چون خاموش‌کردن AI به معنی حذف داده نیست.
- حذف کامل حساب، ردیف‌های `AiUsage` را هم با cascade پاک می‌کند.

### لاگ‌ها

لاگ `ai.request` فقط این‌ها را دارد: `operation`، `provider`، `model`، `durationMs`، `inputTokens`، `outputTokens`، `userId`. پرامپت، پاسخ مدل، اسم شخص و یادداشت هرگز لاگ نمی‌شوند. خطاها هم فقط `code` و پیام عمومی دارند؛ بدنهٔ پاسخ provider لاگ نمی‌شود تا کلید/جزئیات سرویس لو نرود.

> ⚠️ خود provider خارجی ممکن است طبق سیاست خودش درخواست‌ها را نگه دارد. اگر این برای نصب شما پذیرفتنی نیست، `AI_ENABLED=false` بگذارید یا از provider/gateway با سیاست نگهداری صفر استفاده کنید. ارسال به provider فقط بعد از رضایت صریح کاربر انجام می‌شود.

---

## ۴. کنترل هزینه

| متغیر | پیش‌فرض | کار |
| --- | --- | --- |
| `AI_REQUESTS_PER_MINUTE` | `5` | محدودیت burst هر کاربر در حافظهٔ هر process |
| `AI_REQUESTS_PER_DAY` | `20` | سقف درخواست روزانه در PostgreSQL (مشترک بین workerها) |
| `AI_TOKENS_PER_DAY` | `50000` | سقف توکن روزانه (ورودی + خروجی) |
| `AI_MAX_INPUT_CHARS` | `6000` | سقف کل پرامپت |
| `AI_MAX_OUTPUT_TOKENS` | `500` | سقف خروجی مدل |
| `AI_TIMEOUT_MS` | `20000` | timeout هر درخواست |
| `AI_CONSENT_VERSION` | `1` | نسخهٔ سیاست حریم خصوصی |

شمارندهٔ روزانه بر اساس **UTC** است. رزرو درخواست با یک `UPDATE ... WHERE requests < limit` اتمیک انجام می‌شود؛ بنابراین دو tap هم‌زمان نمی‌توانند آخرین سهم را دو بار مصرف کنند. توکن‌ها بعد از پاسخ ثبت می‌شوند (اگر provider عدد ندهد، `null` می‌ماند)؛ خطای ثبت شمارنده پاسخ کاربر را خراب نمی‌کند.

وقتی provider در سطح شبکه/HTTP شکست بخورد، fallback (اگر تنظیم شده باشد) امتحان می‌شود. خروجی JSON نامعتبر دوباره به provider دوم فرستاده نمی‌شود: این مشکل prompt/validation است و ارسال دوبارهٔ همان دادهٔ خصوصی فقط هزینه را بالا می‌برد.

---

## ۵. راه‌اندازی

1. یک provider انتخاب کنید:

```env
AI_ENABLED=true
AI_PROVIDER=openai
AI_API_KEY=sk-...
AI_MODEL=gpt-4o-mini
```

یا Gemini:

```env
AI_ENABLED=true
AI_PROVIDER=gemini
AI_API_KEY=...
AI_MODEL=gemini-2.0-flash
```

2. برای gateway سازگار با OpenAI (OpenRouter، DeepSeek، …):

```env
AI_PROVIDER=openai
AI_API_KEY=...
AI_MODEL=...
AI_BASE_URL=https://gateway.example/v1
```

3. migration را اعمال کنید (فقط یک‌بار):

```bash
pnpm db:migrate:deploy
pnpm db:generate
```

4. ربات را ری‌استارت کنید. اگر `AI_ENABLED=true` باشد اما کلید خالی باشد، UI دستیار ظاهر نمی‌شود و `/health` هم آن را به‌عنوان feature روشن گزارش می‌کند (ولی `available` داخلی false است).

5. در تلگرام: صفحهٔ یک شخص → «🤖 دستیار هوشمند» → تأیید حریم خصوصی → یکی از سه عمل.

---

## ۶. رفتار خطا

| وضعیت | پیام کاربر |
| --- | --- |
| بدون consent | صفحهٔ توضیح حریم خصوصی و دکمهٔ تأیید |
| سقف دقیقه | «تا X ثانیهٔ دیگه دوباره امتحان کن» |
| سقف روز/توکن | «سهم امروزت تمام شد. فردا دوباره سر بزن» |
| خروجی نامعتبر | «الان نتوانستم جواب بسازم» |
| provider قطع/401/429 | «الان نتوانستم جواب بسازم» |
| همهٔ پیشنهادها خارج از بودجه | «پیشنهاد مطمئنی پیدا نکردم» |
| پیکربندی ناقص | «هوش مصنوعی هنوز تنظیم نشده» |

هیچ خطای خام provider، status code، متن مدل یا جزئیات دیتابیس به کاربر نمایش داده نمی‌شود.

---

## ۷. تست

- `tests/modules/ai.providers.test.ts` — بدنهٔ HTTP، auth، JSON mode، Gemini، خطاها و fallback (با fetch جعلی؛ بدون شبکه)
- `tests/modules/ai.service.test.ts` — consent، سقف دقیقه/روز، فیلتر بودجه/تاریخچه، مالکیت، خروجی نامعتبر و خطای provider
- `tests/modules/ai.prompts.test.ts` — پرامپت، خنثی‌سازی delimiter، سقف طول، پارس و پاک‌سازی خروجی
- `tests/bot/bot-flow.test.ts` — مسیر واقعی دکمه‌ها از `bot.handleUpdate`: consent، پیشنهاد کادو، پیام تولد، روشن/خاموش از تنظیمات
- `tests/bot/keyboards.test.ts` — round-trip همهٔ callbackهای `ai:*`
- `tests/integration/ai.repository.integration.test.ts` — رزرو اتمیک، سقف توکن، cascade و ذخیرهٔ consent روی PostgreSQL واقعی

---

## ۸. محدودیت‌های شناخته‌شده

- خروجی مدل می‌تواند نادرست یا غیرواقعی باشد؛ UI این را صریح می‌گوید. اعتبارسنجی ساختاری جلوی متن خراب را می‌گیرد، نه صحت واقعی محتوا را.
- قیمت‌ها تخمینی‌اند و به بازار ایران وابسته‌اند؛ فیلتر بودجه فقط روی `estimatedPrice` کار می‌کند.
- rate limit دقیقه‌ای در حافظهٔ هر process است. برای چند instance، سقف روزانهٔ دیتابیسی همچنان مشترک است؛ اگر burst دقیق بین instanceها لازم شد، این لایه باید به Redis منتقل شود (طبق Roadmap فقط وقتی load واقعی نیاز را نشان دهد).
- فیلد «نسبت/رابطه» هنوز در `Person` ذخیره نمی‌شود؛ پیام تولد از اسم، سن، علایق، یادداشت و لحن استفاده می‌کند. اگر بعداً رابطه به مدل اضافه شد، فقط یک فیلد به همین پرامپت اضافه می‌شود.
- AI در گروه‌ها و مینی‌اپ در این فاز عمداً وصل نشده است.
- streaming و moderation پیشرفته وجود ندارد؛ پاسخ کامل دریافت و بعد اعتبارسنجی می‌شود.
