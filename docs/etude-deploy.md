# انتشار پنل اتود

## ۱. کامیت و ارسال از کامپیوتر

پس از تست، در ریشهٔ پروژه روی شاخهٔ main تغییرات را بررسی کنید. خروجی اطلاعات هنرجویان، فایل‌های محیطی و بکاپ‌ها نباید وارد کامیت شوند. برای نسخهٔ ضبط جلسه از مسیرهای زیر استفاده کنید. در نسخه‌های بعدی فهرست را مطابق تغییرات تنظیم کنید.

```bash
git status -sb
git add -- .github/docker/backend.Dockerfile backend/README.md backend/src front-end/next.config.ts front-end/package.json front-end/src deploy/nginx/session-attachments.conf docs/etude-deploy.md
git diff --cached --name-status
git diff --cached
```

پس از تأیید فهرست و شاخه اجرا کنید.

```bash
git commit -m "Update etude panel"
git push origin main
git rev-parse HEAD
```

## ۲. ساخت ایمیج‌ها

در [Publish Docker Images](https://github.com/mani-hosseini/etude-panel/actions/workflows/publish-images.yml) گزینهٔ Run workflow را برای main اجرا کنید. منتظر موفقیت هر دو ایمیج بمانید. شناسهٔ کامل کامیت اجرا را با خروجی مرحلهٔ قبل تطبیق دهید.

## ۳. بررسی سرور در Termius

```bash
sudo -i
cd /root/etude-panel
git fetch origin main
git log -1 --oneline origin/main
git --no-pager diff --name-only HEAD origin/main
git --no-pager diff HEAD origin/main -- backend/prisma
df -h /
docker images
docker compose ps
```

شناسهٔ کامل اجرای موفق را در پاسخ به دستور زیر وارد کنید. اگر حتی یک بررسی شکست خورد ادامه ندهید. در انتشار مبتنی بر ایمیج، HEAD سرور ممکن است قدیمی‌تر از نسخهٔ فعال باشد.

```bash
read -r -p 'Successful Actions commit SHA: ' ACTION_SHA
RELEASE=$(git rev-parse origin/main)
TAG=${RELEASE:0:7}
test "$ACTION_SHA" = "$RELEASE" && echo "Verified $TAG"
```

فضای کافی برای هر دو ایمیج جدید، بکاپ و نگهداری نسخهٔ قبلی لازم است. از پاک‌سازی کلی ایمیج‌ها خودداری کنید. تغییرات Compose، محیط و Nginx را جداگانه بررسی کنید. هیچ بیلدی روی سرور لازم نیست.

## ۴. بکاپ و حفظ نسخهٔ فعال

```bash
mkdir -p /root/etude-backups
umask 077
STAMP=$(date +%F-%H%M%S)
BACKUP="/root/etude-backups/pre-deploy-$STAMP.dump"
docker compose exec -T db sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP" &&
  test -s "$BACKUP" &&
  docker compose exec -T db pg_restore -l < "$BACKUP" > /dev/null &&
  ls -lh "$BACKUP"
```

اگر بکاپ یا خواندن فهرست آن موفق نبود، توقف کنید. برای هر دو سرویس، ایمیج کانتینر فعال را برای بازگشت نگه دارید.

```bash
docker tag "$(docker inspect -f '{{.Image}}' "$(docker compose ps -q backend)")" "etude-panel-backend:rollback-$STAMP"
docker tag "$(docker inspect -f '{{.Image}}' "$(docker compose ps -q frontend)")" "etude-panel-frontend:rollback-$STAMP"
df -h /
```

## ۵. دریافت و استقرار با همان شناسه

در همان نشست ترمینال، تنها پس از موفقیت بررسی‌های قبلی اجرا کنید. در صورت شکست هر دستور توقف کنید.

```bash
IMAGE=ghcr.io/mani-hosseini/etude-panel
docker pull "$IMAGE-backend:${TAG:?}"
docker pull "$IMAGE-frontend:${TAG:?}"
docker tag "$IMAGE-backend:$TAG" etude-panel-backend:latest
docker compose up -d --no-deps --no-build --pull never backend
sleep 10
docker compose logs --tail=30 backend
docker compose exec -T backend npx prisma migrate status
docker compose exec -T backend ffmpeg -version
docker compose exec -T backend node -e 'fetch("http://127.0.0.1:"+(process.env.PORT||4000)+"/api/v1/health").then(async r=>{if(!r.ok||(await r.json()).data?.status!=="ok")process.exit(1);console.log("API and DB OK")})'
```

اگر بک‌اند، دیتابیس یا migration خطا داشت، فرانت را تغییر ندهید. برای ضبط جلسه [راهنمای Nginx](../backend/README.md#تنظیم-nginx-برای-آپلود-چند-فایل) را اعمال کنید. دستور fetch فایل‌ها را در پوشهٔ کاری تغییر نمی‌دهد. برای دیدن قطعهٔ تنظیمات نسخهٔ تأییدشده از دستور زیر استفاده کنید.

```bash
git show "$RELEASE:deploy/nginx/session-attachments.conf"
docker compose exec -T nginx nginx -T
```

تنظیمات را در منبع پایدار کانتینر اعمال کنید. پیش از تغییر از تنظیمات نسخهٔ پشتیبان بگیرید. اگر mount جدید لازم باشد، reload به‌تنهایی کافی نیست. خروجی کامل تنظیمات ممکن است محرمانه باشد.

```bash
docker compose exec -T nginx nginx -t
docker tag "$IMAGE-frontend:$TAG" etude-panel-frontend:latest
docker compose up -d --no-deps --no-build --pull never frontend
sleep 10
docker compose exec -T nginx nginx -t && docker compose exec -T nginx nginx -s reload
```

## ۶. تأیید نهایی

```bash
docker compose ps
docker compose logs --tail=20 backend
docker compose logs --tail=15 frontend
curl -I --max-time 15 https://panel.etudepianoacademy.com/login
curl -fsS --max-time 15 https://api.etudepianoacademy.com/api/v1/health
```

پاسخ ۲۰۰ صفحهٔ ورود، سلامت API و دیتابیس، وضعیت سرویس‌ها و لاگ‌ها را بررسی کنید. در جلسهٔ آزمایشی چهار ضبط شامل یک فایل بالای ۱۰ مگابایت را انتخاب کنید. پخش با هنرجوی مجاز، رد دسترسی بدون ورود و حذف فایل‌های تست را بررسی کنید.

برای بازگشت، نخست سازگاری نسخهٔ قبلی با دیتابیس فعلی را بررسی کنید. ایمیج‌های rollback همان STAMP را دوباره با تگ latest علامت‌گذاری کنید و مراحل راه‌اندازی و بررسی سرویس‌ها را به ترتیب تکرار کنید. بازگشت ایمیج، migration یا تغییرات Nginx را برنمی‌گرداند.
