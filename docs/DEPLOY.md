# استقرار Yadette روی Ubuntu + aaPanel (بدون دامنه)

> این مسیر برای سروری است که **aaPanel** روی آن نصب است و فعلاً **دامنه نداری**.
> ربات با Docker جدا از پنل اجرا می‌شود. aaPanel و سایت‌های دیگرش دست‌نخورده می‌مانند.
>
> اگر aaPanel هنوز نصب نیست، اول از [سایت رسمی aaPanel](https://www.aapanel.com) دستور نصب Ubuntu را بگیر و اجرا کن، وارد پنل شو و بعد این راهنما را ادامه بده.

---

## ۰. خلاصه در یک نگاه

- aaPanel برای پنل، Nginx، MySQL و سایت‌های دیگر می‌ماند.
- ربات با **Docker Compose** و PostgreSQL داخلی خودش اجرا می‌شود؛ با MySQL پنل کاری ندارد.
- ربات **long polling** است؛ یعنی برای کار کردن به هیچ پورت ورودی، سایت، SSL یا دامنه‌ای نیاز ندارد.
- بدون دامنه:
  - یادآوری‌ها، داشبورد، جستجو، Snooze و `/health` کامل کار می‌کنند.
  - به‌جای لینک عمومی تقویم، ربات فایل `.ics` می‌فرستد؛ همان را در گوشی ایمپورت می‌کنی.
  - پرداخت‌ها در قالب تولیدی خاموش‌اند (`PAYMENTS_ENABLED=false`).
- **مهم:** روی سرور aaPanel **UFW یا فایروال سیستم را روشن نکن**؛ ممکن است پورت پنل بسته شود. اسکریپت `deploy/setup-aapanel.sh` فایروال و Nginx پنل را دست نمی‌زند.

### دستورهای سریع (خلاصه)

```bash
sudo apt update && sudo apt install -y git
sudo mkdir -p /www/wwwroot/yadette
sudo chown "$USER":"$USER" /www/wwwroot/yadette
git clone https://github.com/OmidG9/Yadette-bot.git /www/wwwroot/yadette
cd /www/wwwroot/yadette
chmod +x deploy/*.sh

sudo bash deploy/setup-aapanel.sh
./deploy/install.sh
```

بقیهٔ این فایل فقط توضیح همین دستورها، نکات aaPanel و کارهای بعدی است.

---

## ۱. پیش‌نیازها

- Ubuntu 20.04 / 22.04 / 24.04 با aaPanel نصب‌شده.
- حداقل **۱ گیگ RAM** (۲ گیگ توصیه می‌شود؛ aaPanel خودش هم مصرف دارد) و ۱۵–۲۰ گیگ دیسک.
- دسترسی root از طریق SSH یا **Terminal** داخل aaPanel.
- توکن ربات از [@BotFather](https://t.me/BotFather).
- **دامنه لازم نیست.**
- سرور باید به `api.telegram.org` دسترسی خروجی داشته باشد:
  ```bash
  curl -sS -o /dev/null -w '%{http_code}\n' https://api.telegram.org
  ```

---

## ۲. نصب (حدود ۵ دقیقه + زمان build)

### ۲.۱ گرفتن کد

در ترمینال aaPanel یا SSH:

```bash
sudo apt update && sudo apt install -y git
sudo mkdir -p /www/wwwroot/yadette
sudo chown "$USER":"$USER" /www/wwwroot/yadette
git clone https://github.com/OmidG9/Yadette-bot.git /www/wwwroot/yadette
cd /www/wwwroot/yadette
chmod +x deploy/*.sh
```

> اگر ریپازیتوری خصوصی است، یک deploy key بساز:
>
> ```bash
> ssh-keygen -t ed25519 -C "yadette-deploy" -f ~/.ssh/yadette_deploy -N ""
> cat ~/.ssh/yadette_deploy.pub
> ```
>
> کلید عمومی را در GitHub → repo → **Settings → Deploy keys → Add deploy key** (بدون write access) اضافه کن. بعد:
>
> ```bash
> cat >> ~/.ssh/config <<'EOF'
> Host github.com
>   IdentityFile ~/.ssh/yadette_deploy
>   IdentitiesOnly yes
> EOF
> chmod 600 ~/.ssh/config
>
> git clone git@github.com:OmidG9/Yadette-bot.git /www/wwwroot/yadette
> cd /www/wwwroot/yadette && chmod +x deploy/*.sh
> ```

### ۲.۲ آماده‌سازی مخصوص aaPanel

```bash
sudo bash deploy/setup-aapanel.sh
```

این اسکریپت:

- Docker و Compose را نصب می‌کند (اگر از قبل نصب باشند، همان را استفاده می‌کند).
- اگر RAM کم باشد، ۲ گیگ swap می‌سازد.
- پورت‌های 5432/8080/8081 را چک می‌کند و اگر اشغال باشند هشدار می‌دهد.
- **به UFW، firewalld یا فایروال aaPanel دست نمی‌زند.**
- هیچ وب‌سرور جدا نصب نمی‌کند؛ Nginx خود aaPanel سر جایش می‌ماند.

اگر از قبل Docker را از **App Store → Docker** نصب کرده‌ای، مشکلی نیست؛ اسکریپت تشخیص می‌دهد.

> اگر با کاربر غیر root کار می‌کنی، بعد از این اسکریپت یک‌بار از سرور خارج و دوباره وارد شو (یا `newgrp docker` بزن). در Terminal خود aaPanel معمولاً root هستی و نیازی نیست.

### ۲.۳ محیط و اجرا

```bash
cd /www/wwwroot/yadette
./deploy/install.sh
```

اسکریپت:

1. توکن را می‌پرسد (ورودی مخفی است).
2. رمز قوی برای PostgreSQL و کلید تقویم می‌سازد.
3. `.env` را با دسترسی `600` می‌سازد.
4. اگر پورت ۵۴۳۲ اشغال باشد (مثلاً PostgreSQL خود aaPanel)، خودکار پورت هاست را ۵۴۳۳ می‌کند؛ پورت داخلی کانتینر همان ۵۴۳۲ می‌ماند.
5. می‌پرسد همین حالا استک بالا بیاید یا نه.

اگر اسکریپت آماده‌سازی دربارهٔ پورت **8080 یا 8081** هشدار داد:

- در سؤال `Start the bot now?` جواب `n` بده.
- در aaPanel → **Files** فایل `/www/wwwroot/yadette/.env` را باز کن (اگر دیده نشد، **Show Hidden Files** را روشن کن).
- مقدارها را عوض کن:
  ```env
  PAYMENT_CALLBACK_PORT=18080
  CALENDAR_FEED_PORT=18081
  ```
- بعد:
  ```bash
  docker compose up -d --build
  ```

وگرنه جواب `y` بده تا همه‌چیز خودکار بالا بیاید.

### ۲.۴ بررسی

```bash
docker compose ps
# db       healthy
# migrate  exited (0)
# bot      running

docker compose logs -f bot
```

باید `db.connected`، `bot.initialized` و `polling started` را ببینی. در تلگرام `/start` و `/health` را بزن.

> اگر `.env` را بعداً عوض کردی، `restart` کافی نیست؛ باید کانتینر بازسازی شود:
> ```bash
> docker compose up -d bot
> ```

---

## ۳. در aaPanel چه چیزهایی را دست نزن؟

- ❌ **UFW یا فایروال سیستم را روشن نکن.** فایروال aaPanel کار خودش را می‌کند.
- ❌ **وب‌سرور جدا نصب نکن.** Nginx خود aaPanel روی 80/443 است.
- ❌ **برای ربات Site نساز.** بدون دامنه نیازی نیست.
- ❌ **پورت 5432/8080/8081 را در فایروال aaPanel باز نکن.** این‌ها فقط روی `127.0.0.1` باز می‌شوند.
- ❌ کانتینرها را از UI اپ Docker پنل دوباره نساز یا حذف نکن؛ منبع حقیقت، `docker-compose.yml` و CLI است.
- ✅ فایروال aaPanel را همان‌طور که هست بگذار. ربات فقط اتصال **خروجی** به تلگرام و Docker Hub/Registry نیاز دارد.
- ✅ اگر Docker را از App Store نصب می‌کنی، اشکالی ندارد؛ فقط برای اجرای دستورها از Terminal استفاده کن.

---

## ۴. بدون دامنه دقیقاً چه کار می‌کند؟

| قابلیت | وضعیت |
|---|---|
| ثبت تولد و یادآوری ۷/۳/۱ روز قبل | ✅ کامل |
| داشبورد، جستجو، Snooze، `/health` | ✅ کامل |
| لینک عمومی تقویم (`https://.../calendar/...`) | ❌ بدون دامنه/HTTPS؛ ربات فایل `.ics` می‌فرستد |
| ایمپورت `.ics` در Calendar گوشی | ✅ (فایل از تلگرام ذخیره و ایمپورت می‌شود) |
| پرداخت آنلاین / زرین‌پال | ❌ تا وقتی دامنه و HTTPS نداری خاموش است |
| پنل aaPanel و سایت‌های دیگر | ✅ دست‌نخورده |

پس الان هیچ پورتی را باز نکن و هیچ سایتی نساز؛ ربات با همان توکن و اینترنت خروجی کار می‌کند.

> تا وقتی پرداخت فعال نشده، سقف ۱۰ نفرِ طرح رایگان ممکن است زود پر شود. می‌توانی موقتاً در `.env` مقدار `FREE_PERSON_LIMIT=100` بگذاری و بعد `docker compose up -d bot` را بزنی.

---

## ۵. آپدیت، بکاپ و بازگردانی

> دستورهای این بخش را در Terminal پنل (root) اجرا کن تا دسترسی به Docker و `/var/backups` ساده باشد.

### آپدیت

```bash
cd /www/wwwroot/yadette
./deploy/deploy.sh
```

اسکریپت خودش قبل از migration بکاپ می‌گیرد. اگر از قبل بکاپ تازه داری:

```bash
SKIP_BACKUP=1 ./deploy/deploy.sh
```

### بکاپ روزانه از خود aaPanel

aaPanel → **Cron** → **Add Task**:

- Type: `Shell script`
- Name: `yadette-backup`
- Period: روزانه، ساعت ۳ بامداد
- Script:

```bash
mkdir -p /var/backups/yadette
/www/wwwroot/yadette/deploy/backup-db.sh >> /www/wwwlogs/yadette-backup.log 2>&1
```

اگر اسکریپت اجرا نشد (مجوز اجرا نداشت):

```bash
bash /www/wwwroot/yadette/deploy/backup-db.sh >> /www/wwwlogs/yadette-backup.log 2>&1
```

می‌توانی مقصد را داخل `/www/backup` بگذاری:

```bash
BACKUP_DIR=/www/backup/yadette KEEP_DAYS=30 bash /www/wwwroot/yadette/deploy/backup-db.sh >> /www/wwwlogs/yadette-backup.log 2>&1
```

### بازگردانی

```bash
cd /www/wwwroot/yadette
./deploy/restore-db.sh /var/backups/yadette/yadette-20260101-030000.sql.gz
```

> بکاپ را روی همان سرور نگه ندار؛ روزی یک‌بار با `scp`/`rclone` به یک مقصد دیگر منتقل کن. بکاپ تست‌نشده بکاپ نیست.

---

## ۶. بعداً که دامنه گرفتی

بدون دامنه همه‌چیز کار می‌کند؛ این بخش فقط برای فعال‌کردن لینک تقویم و کالبک بانک است.

1. دامنه را در aaPanel → **Website → Add site** اضافه کن (نوع سایت را Static/بدون PHP بگذار؛ Root می‌تواند یک پوشهٔ خالی مثل `/www/wwwroot/yadette-web` باشد؛ ربات داخل آن نیست).
2. برای همان Site از **SSL → Let's Encrypt** گواهی بگیر و HTTPS را روشن کن.
3. در تنظیمات Site → **Reverse Proxy** دو مسیر اضافه کن:

| مسیر | مقصد |
|---|---|
| `/calendar/` | `http://127.0.0.1:8081` |
| `/payments/zarinpal/callback` | `http://127.0.0.1:8080` |

اگر پورت‌ها را در `.env` عوض کرده‌ای (مثلاً 18080/18081)، همان‌ها را بگذار:

```bash
grep -E 'CALENDAR_FEED_PORT|PAYMENT_CALLBACK_PORT' .env
```

اگر ترجیح می‌دهی مستقیم در Nginx بنویسی، در کانفیگ Site (معمولاً `/www/server/panel/vhost/nginx/domain.conf`) این را اضافه کن:

```nginx
location /calendar/ {
    proxy_pass http://127.0.0.1:8081;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location = /payments/zarinpal/callback {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

> مسیر `/calendar/` را حذف نکن؛ خود برنامه بر اساس همین prefix مسیردهی می‌کند.

4. در `.env`:

```env
CALENDAR_FEED_BASE_URL=https://bot.example.com/calendar
CALENDAR_FEED_SECRET=<حداقل ۳۲ کاراکتر>
```

5. کانتینر را بازسازی کن:

```bash
docker compose up -d bot
```

6. تست:

```bash
curl -I https://bot.example.com/calendar/test
# باید 404 بدهد (توکن نامعتبر)، نه خطای TLS/502
```

برای پرداخت واقعی، [`PAYMENTS-SETUP.md`](PAYMENTS-SETUP.md) را کامل کن و بعد:

```env
PAYMENTS_ENABLED=true
PAYMENTS_MODE=live
ZARINPAL_MERCHANT_ID=...
PAYMENT_CALLBACK_URL=https://bot.example.com/payments/zarinpal/callback
ADMIN_TELEGRAM_IDS=...
```

و دوباره `docker compose up -d bot`.

---

## ۷. عیب‌یابی مخصوص aaPanel

| علامت | علت | راه‌حل |
|---|---|---|
| پنل aaPanel باز نمی‌شود | UFW یا فایروال سیستم پورت پنل را بسته | از کنسول VPS: `ufw allow <پورت پنل>/tcp` یا `ufw disable`؛ پورت را از `/www/server/panel/data/port.pl` بخوان |
| `docker: command not found` | Docker نصب نیست | `sudo bash deploy/setup-aapanel.sh` یا نصب از App Store |
| `permission denied ... docker.sock` | کاربر در گروه docker نیست | با root در Terminal پنل اجرا کن، یا `sudo usermod -aG docker $USER` و دوباره login |
| `port is already allocated` | 5432/8080/8081 اشغال است | `POSTGRES_PORT=5433` یا `PAYMENT_CALLBACK_PORT=18080` و `CALENDAR_FEED_PORT=18081` در `.env`، بعد `docker compose up -d` |
| `409 Conflict: terminated by other getUpdates` | ربات هم‌زمان روی سیستم خودت هم روشن است | نسخهٔ محلی را ببند |
| build با OOM کشته می‌شود | RAM کم (aaPanel هم مصرف دارد) | `setup-aapanel.sh` را اجرا کن (swap) یا RAM را زیاد کن |
| `docker pull` timeout | دسترسی به Docker Hub محدود است | از registry mirror یا سرور خارج استفاده کن |
| `/calendar` لینک نمی‌دهد | دامنه نداری | طبیعی است؛ فایل `.ics` را از تلگرام ایمپورت کن |
| بعد از دامنه، 502 | پورت اشتباه یا پورت‌های عوض‌شده | مقدارهای `.env` را چک کن و Reverse Proxy را همان‌ها بگذار |
| کالبک زرین‌پال نمی‌رسد | HTTPS/WAF/مسیر اشتباه | `curl -I` روی آدرس کالبک و تنظیمات SSL aaPanel را چک کن |
| `install.sh` می‌گوید `.env` هست | قبلاً ساخته شده | همان را ویرایش کن یا اول جابه‌جا/حذفش کن |
| `git pull`: `dubious ownership` | مالک پوشه با کاربر اجراکننده یکی نیست | `git config --global --add safe.directory /www/wwwroot/yadette` |

> پورت پنل aaPanel معمولاً در `/www/server/panel/data/port.pl` نوشته شده است:
> ```bash
> cat /www/server/panel/data/port.pl
> ```

---

## ۸. چک‌لیست نهایی

- [ ] پنل aaPanel سالم است و فایروال پنل دست نخورده
- [ ] `docker compose ps`: `db` healthy، `migrate` exited (0)، `bot` running
- [ ] `/start` و `/health` در تلگرام جواب می‌دهند
- [ ] `.env` دسترسی `600` دارد و جای امن نگه داشته شده
- [ ] فقط یک نمونه با `BOT_TOKEN` در حال اجراست
- [ ] بکاپ روزانه در Cron پنل ثبت شده
- [ ] هیچ پورت ورودی جدیدی در aaPanel باز نشده
- [ ] `PAYMENTS_ENABLED=false` تا پرداخت واقعی آماده شود
- [ ] (بعداً) دامنه + SSL + Reverse Proxy برای `/calendar/` و کالبک بانک
