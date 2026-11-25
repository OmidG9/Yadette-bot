# راهنمای اتصال پرداخت‌ها — Yadette

> این فایل برای وقتی است که می‌خواهی از حالت آزمایشی خارج شوی و مردم واقعاً پول بدهند.
> تا وقتی `PAYMENTS_MODE=sandbox` است، **هیچ پول واقعی جابه‌جا نمی‌شود** و همهٔ روش‌ها با دکمهٔ «تأیید پرداخت آزمایشی» تست می‌شوند.

---

## ۱. وضعیت فعلی

| روش | در Sandbox | در Live | تأیید |
|---|---|---|---|
| Sandbox | ✅ | ❌ | دکمهٔ آزمایشی |
| Telegram Stars | ✅ (شبیه‌سازی) | ✅ | `successful_payment` |
| درگاه بانکی (زرین‌پال) | ✅ (شبیه‌سازی) | ✅ | verify سمت سرور |
| کارت به کارت | ✅ (شبیه‌سازی) | ✅ | ادمین |
| کریپتو USDT | ✅ (شبیه‌سازی) | ✅ | ادمین |

طرح‌ها: **Free / Plus / Family**. Business/B2B وجود ندارد.

---

## ۲. متغیرهای محیطی

همه در `.env` (و برای Docker در `docker-compose.yml`) قرار می‌گیرند.

### عمومی

| متغیر | پیش‌فرض | توضیح |
|---|---|---|
| `PAYMENTS_ENABLED` | `true` | نمایش/فعال بودن بخش پرداخت |
| `PAYMENTS_MODE` | `sandbox` | `sandbox` یا `live` |
| `FREE_PERSON_LIMIT` | `10` | سقف افراد طرح رایگان |
| `FAMILY_MAX_MEMBERS` | `5` | مالک + اعضای خانواده |
| `ADMIN_TELEGRAM_IDS` | خالی | آیدی عددی ادمین‌ها با کاما |
| `PAYMENT_EXPIRY_MINUTES` | `30` | انقضای پرداخت آنلاین |
| `MANUAL_PAYMENT_EXPIRY_HOURS` | `24` | انقضای کارت/کریپتو |

### قیمت‌ها (تومان)

```env
PLUS_MONTHLY_PRICE=39000
PLUS_YEARLY_PRICE=349000
FAMILY_MONTHLY_PRICE=89000
FAMILY_YEARLY_PRICE=790000
```

### Telegram Stars

```env
PLUS_MONTHLY_STARS=50
PLUS_YEARLY_STARS=450
FAMILY_MONTHLY_STARS=100
FAMILY_YEARLY_STARS=900
```

### کریپتو (سنت USDT)

```env
PLUS_MONTHLY_USDT_CENTS=199
PLUS_YEARLY_USDT_CENTS=1799
FAMILY_MONTHLY_USDT_CENTS=399
FAMILY_YEARLY_USDT_CENTS=3599
CRYPTO_WALLET=
CRYPTO_NETWORK=TRC20
```

### کارت به کارت

```env
CARD_NUMBER=
CARD_HOLDER=
```

### زرین‌پال

```env
ZARINPAL_MERCHANT_ID=
PAYMENT_CALLBACK_URL=https://bot.example.com/payments/zarinpal/callback
PAYMENT_CALLBACK_PORT=8080
```

---

## ۳. تست Sandbox (همین حالا)

1. `.env` را روی حالت پیش‌فرض نگه دار:
   ```env
   PAYMENTS_MODE=sandbox
   PAYMENTS_ENABLED=true
   ```
2. ربات را اجرا کن: `pnpm dev`
3. در تلگرام:
   - `/plans`
   - یکی از طرح‌ها (مثلاً Plus ماهانه)
   - یکی از روش‌ها (درگاه/استارز/کارت/کریپتو)
   - دکمهٔ «🧪 تأیید پرداخت آزمایشی»
4. باید پیام «پرداخت تأیید شد» بیاید و در تنظیمات، طرح Plus شود.
5. برای تست سقف رایگان: ۱۰ شخص اضافه کن؛ نفر یازدهم باید paywall بدهد.

> Sandbox همان مسیر `finalizePayment` را طی می‌کند؛ یعنی idempotency، تمدید و تاریخ انقضا واقعی تست می‌شوند.

---

## ۴. Telegram Stars

### چرا ساده‌ترین روش واقعی است

Stars نیازی به درگاه بانکی، مرچنت یا callback server ندارد. Telegram خودش پرداخت را انجام می‌دهد.

### مراحل

1. `PAYMENTS_MODE=live`
2. قیمت‌های Stars را در env بگذار (عدد صحیح).
3. ربات را ری‌استارت کن.
4. `/plans` → طرح → `⭐ Telegram Stars` → دکمهٔ پرداخت.
5. Telegram فاکتور را باز می‌کند. پس از پرداخت:
   - `pre_checkout_query` تأیید می‌شود.
   - `successful_payment` می‌آید و اشتراک فعال می‌شود.

### نکات

- مبلغ Stars را خیلی بالا نگذار؛ کاربر باید موجودی Stars داشته باشد.
- Telegram کارمزد پلتفرم دارد؛ قیمت Stars را طوری بگذار که بعد از کارمزد هم به‌صرفه باشد.
- `provider_token` برای Stars خالی است.
- اگر ربات هنوز به‌عنوان فروشنده تأیید نشده، پرداخت Stars ممکن است در دسترس نباشد؛ ابتدا با یک مبلغ کم تست کن.

---

## ۵. درگاه بانکی (زرین‌پال)

### پیش‌نیازها

1. ثبت‌نام در [zarinpal.com](https://www.zarinpal.com) و ساخت درگاه.
2. دریافت `merchant_id`.
3. یک دامنهٔ عمومی با **HTTPS** برای callback.
4. باز کردن پورت `PAYMENT_CALLBACK_PORT` (پیش‌فرض ۸۰۸۰) روی سرور یا reverse proxy.

### تنظیمات

```env
PAYMENTS_MODE=live
ZARINPAL_MERCHANT_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
PAYMENT_CALLBACK_URL=https://bot.example.com/payments/zarinpal/callback
PAYMENT_CALLBACK_PORT=8080
```

### اجرا

- در حالت live، ربات یک HTTP server کوچک روی `PAYMENT_CALLBACK_PORT` بالا می‌آورد.
- مسیر `/payments/zarinpal/callback` باید از دامنه به این پورت برسد.

نمونهٔ Nginx:

```nginx
location /payments/zarinpal/callback {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```

### جریان

1. کاربر دکمهٔ «💳 درگاه بانکی» را می‌زند.
2. سرور از Zarinpal `authority` می‌گیرد و URL پرداخت را می‌فرستد.
3. کاربر پرداخت می‌کند و به `PAYMENT_CALLBACK_URL` برمی‌گردد.
4. سرور با `Authority` و `Status=OK`، مبلغ را verify می‌کند.
5. در صورت موفقیت، همان `finalizePayment` اشتراک را فعال می‌کند.
6. کاربر پیام موفقیت در تلگرام می‌گیرد (سرور یک صفحهٔ HTML هم نشان می‌دهد).

### نکات

- مبلغ در env **تومان** است؛ کد به‌صورت خودکار در تماس با زرین‌پال ×۱۰ (ریال) می‌کند.
- callback باید **idempotent** باشد؛ اگر دو بار بیاید، فقط یک اشتراک فعال می‌شود.
- اگر `PAYMENT_CALLBACK_URL` خالی باشد، روش درگاه در live نمایش داده نمی‌شود.
- برای تست واقعی، اول یک پرداخت کم‌مبلغ انجام بده و بعد refund کن.
- اگر پشت Cloudflare هستی، مطمئن شو مسیر callback بلاک نشود.

---

## ۶. کارت به کارت

### تنظیمات

```env
PAYMENTS_MODE=live
CARD_NUMBER=6037-xxxx-xxxx-xxxx
CARD_HOLDER=نام صاحب کارت
ADMIN_TELEGRAM_IDS=123456789,987654321
```

### جریان

1. کاربر مبلغ و شماره کارت را می‌بیند.
2. کارت به کارت می‌کند.
3. دکمهٔ «📤 ثبت رسید / هش تراکنش» را می‌زند و شماره پیگیری/۴ رقم آخر کارت را می‌فرستد.
4. ادمین‌ها پیام «پرداخت دستی در انتظار تأیید» با دکمه‌های ✅/❌ می‌گیرند.
5. با ✅، اشتراک فعال می‌شود؛ با ❌، پرداخت رد می‌شود.
6. صف ادمین: `/payments` (فقط برای `ADMIN_TELEGRAM_IDS`).

### نکات امنیتی

- **هیچ‌وقت** فقط با یک متن خودکار تأیید نکن؛ رسید را در بانک/اپلیکیشن بررسی کن.
- `ADMIN_TELEGRAM_IDS` را فقط برای افراد مطمئن بگذار.
- پرداخت‌های تأییدنشده بعد از `MANUAL_PAYMENT_EXPIRY_HOURS` منقضی می‌شوند.
- برای هر پرداخت یک ردیف `Payment` ساخته می‌شود؛ تأیید دوباره اشتراک دوم نمی‌سازد.

---

## ۷. کریپتو (USDT)

### تنظیمات

```env
PAYMENTS_MODE=live
CRYPTO_WALLET=T...آدرس...
CRYPTO_NETWORK=TRC20
ADMIN_TELEGRAM_IDS=123456789
```

`*_USDT_CENTS` را با قیمت روز تنظیم کن (۱۹۹ = ۱.۹۹ USDT).

### جریان

1. کاربر مبلغ USDT و شبکه و آدرس را می‌بیند.
2. تراکنش را می‌فرستد.
3. هش تراکنش را با دکمهٔ «ثبت رسید» می‌فرستد.
4. ادمین در explorer بررسی می‌کند و ✅ می‌زند.

### نکات

- شبکه را دقیق مشخص کن (TRC20 / ERC20 / BEP20). اشتباه در شبکه = پول از دست رفته.
- اگر شبکه memo/tag دارد، در متن توضیح بده.
- تأیید خودکار روی زنجیره پیاده‌سازی نشده؛ فعلاً ادمین تأیید می‌کند.
- قیمت USDT را دوره‌ای به‌روز کن؛ نرخ ثابت با نوسان بازار هم‌خوان نمی‌شود.

---

## ۸. ادمین و صف پرداخت

- `ADMIN_TELEGRAM_IDS` را با آیدی عددی (`/start` یا `@userinfobot`) پر کن.
- `/payments` لیست پرداخت‌های دستی pending را می‌فرستد.
- روی هر پیام، دکمه‌های «✅ تأیید» و «❌ رد» هست.
- تأیید، اشتراک را فعال و به کاربر اطلاع می‌دهد.
- رد، وضعیت را failed می‌کند و به کاربر اطلاع می‌دهد.

بدون ادمین، پرداخت‌های کارت/کریپتو در live قابل تأیید نیستند؛ یا ادمین بگذار یا این دو روش را غیرفعال کن.

---

## ۹. چک‌لیست رفتن به Live

```text
[ ] migration جدید روی دیتابیس اجرا شده باشد: pnpm db:migrate:deploy
[ ] PAYMENTS_MODE=live
[ ] ADMIN_TELEGRAM_IDS پر شده باشد
[ ] CARD_NUMBER/CARD_HOLDER برای کارت‌به‌کارت
[ ] CRYPTO_WALLET/CRYPTO_NETWORK برای کریپتو
[ ] ZARINPAL_MERCHANT_ID + PAYMENT_CALLBACK_URL + reverse proxy
[ ] یک پرداخت واقعی کم‌مبلغ تست و refund شود
[ ] Stars با مبلغ کم تست شود
[ ] یک پرداخت کارت‌به‌کارت تستی تأیید شود
[ ] privacy policy / terms آماده باشد
[ ] BACKUP دیتابیس قبل از تغییر mode گرفته شود
```

---

## ۱۰. عیب‌یابی

| مشکل | علت احتمالی | راه‌حل |
|---|---|---|
| روش درگاه دیده نمی‌شود | merchant/callback خالی یا mode sandbox | env را پر کن و ری‌استارت |
| بعد از پرداخت زرین‌پال خبری نیست | callback به سرور نمی‌رسد | Nginx/فایروال/HTTPS را چک کن |
| Stars خطا می‌دهد | ربات فروشنده نیست یا Stars موجود نیست | با مبلغ کم و حساب تست بررسی کن |
| پرداخت کارت تأیید نمی‌شود | ADMIN_TELEGRAM_IDS خالی است | آیدی ادمین را اضافه کن |
| پرداخت دستی تکراری فعال می‌شود | نباید؛ `finalizePayment` اتمیک است | لاگ `Payment` را چک کن |
| قیمت اشتباه است | env قدیمی | `.env` را عوض و ری‌استارت کن |

---

## ۱۱. امنیت

- `ZARINPAL_MERCHANT_ID` و توکن‌ها را در git نگذار.
- callback فقط از HTTPS عمومی باشد.
- `ADMIN_TELEGRAM_IDS` را محدود نگه دار.
- هیچ داده‌ای از کاربر به درگاه/فروشندهٔ کادو فرستاده نمی‌شود؛ فقط شناسهٔ پرداخت.
- `Payment` و `Subscription` با cascade به کاربر پاک می‌شوند (حق فراموش شدن).
- در حالت live، `PAYMENT_CALLBACK_URL` را با یک مسیر غیرقابل حدس یا rate limit محافظت کن.
