# Etude Panel API

Backend Production-Ready برای پنل هنرجویی اتود (NestJS + PostgreSQL + Prisma).

## Stack

- Node.js + TypeScript (strict)
- NestJS 11
- PostgreSQL 16
- Prisma 6
- JWT (Access + Refresh)
- Argon2
- Swagger / OpenAPI
- Helmet, CORS, Rate Limiting
- Pino logging

## Quick Start

### 1) Prerequisites

- Node.js 20+
- Docker (برای PostgreSQL)

### 2) Install

```bash
cd backend
npm install
cp .env.example .env
```

### 3) Database

```bash
npm run db:up
npx prisma migrate dev --name init
npm run prisma:seed
```

یا یکجا:

```bash
npm run setup
```

> اگر migrate قبلاً ساخته شده: `npm run prisma:migrate:deploy && npm run prisma:seed`

### 4) Development

```bash
npm run start:dev
```

- API: `http://localhost:4000/api/v1`
- Health: `http://localhost:4000/api/v1/health`
- Swagger: `http://localhost:4000/docs`

### 5) Production

```bash
npm run build
npm run prisma:migrate:deploy
npm run start:prod
```

## Environment Variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Access token secret (min 32 chars) |
| `JWT_REFRESH_SECRET` | Refresh token secret (min 32 chars) |
| `JWT_ACCESS_EXPIRES_IN` | e.g. `15m` |
| `JWT_REFRESH_EXPIRES_IN` | e.g. `7d` |
| `PORT` | Default `4000` |
| `CORS_ORIGIN` | Comma-separated origins |
| `SEED_ADMIN_EMAIL` | Seed admin email |
| `SEED_ADMIN_PASSWORD` | Seed admin password |
| `SEED_STUDENT_PASSWORD` | Seed student password |

## Seed Accounts

After seeding:

- **Student login (matches frontend form):**
  - firstName: `آوا`
  - lastName: `محمدی`
  - password: `etudepiano123` (or `SEED_STUDENT_PASSWORD`)
- **Admin:**
  - email: `admin@etude.academy`
  - password: `AdminEtude!2026` (or env overrides)

## Main Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | ثبت‌نام هنرجو |
| POST | `/auth/login` | Public | Student login |
| POST | `/auth/admin/login` | Public | Admin login |
| POST | `/auth/refresh` | Public | Refresh tokens |
| POST | `/auth/logout` | Bearer | Logout |
| GET | `/auth/me` | Bearer | Current user |
| POST | `/auth/register/student` | Admin | Create student |
| GET | `/dashboard` | Bearer | Multi-course dashboard |
| GET | `/courses` | Bearer | Enrolled courses |
| GET | `/courses/:id` | Bearer | Course detail |
| GET | `/sessions?courseId=` | Bearer | Sessions for a course |
| GET | `/sessions/:id` | Bearer | Session detail |
| GET | `/sessions/:id/slides` | Bearer | Slides (available only) |
| GET | `/schedule?courseId=` | Bearer | Schedule |
| GET | `/profile` | Bearer | Student profile |
| GET | `/users` | Admin | لیست کاربران |
| GET | `/users/stats` | Admin | آمار کاربران |
| GET | `/users/:id` | Admin | جزئیات کاربر |
| PATCH | `/users/:id` | Admin | ویرایش کاربر |
| POST | `/users/:id/reset-password` | Admin | ریست رمز |
| POST | `/users/:id/activate` | Admin | فعال‌سازی |
| POST | `/users/:id/deactivate` | Admin | غیرفعال‌سازی |
| POST | `/users/:id/enrollments` | Admin | ثبت در دوره |
| DELETE | `/users/:id/enrollments/:courseId` | Admin | حذف از دوره |
| GET | `/health` | Public | Health check |

Response envelope:

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 10 }
}
```

## Testing

```bash
npm test
```

## Frontend Integration

Frontend should call API with:

```
Authorization: Bearer <accessToken>
```

Set in frontend:

```
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

Login body matches current UI:

```json
{
  "firstName": "آوا",
  "lastName": "محمدی",
  "password": "etudepiano123"
}
```

Session fields returned as `session.firstName/lastName/displayName/loggedInAt` for drop-in compatibility.

### ضبط صوتی جلسه

برای اجرای محلی، فرمان `ffmpeg` با پشتیبانی از AAC و DASH باید در PATH
بک‌اند موجود باشد. Dockerfile بک‌اند این وابستگی را نصب می‌کند.
برای ارسال فایل به مسیر پیوست جلسه، سقف درخواست multipart در پراکسی را
حداقل ۶۶ مگابایت تنظیم کنید. زمان انتظار پراکسی باید برای پردازش ضبط‌های طولانی کافی باشد.

ادمین در بخش «عکس و ضبط جلسه» فایل MP3، MP4 یا M4A تا ۶۴ مگابایت و بدون محدودیت مدت ضبط بارگذاری می‌کند. فقط قطعه‌های صوتی AAC در StoredFile ذخیره می‌شوند.
پخش از مسیر احراز هویت شدهٔ هنرجو انجام می‌شود و به مرورگر دارای
MediaSource یا ManagedMediaSource با پشتیبانی AAC نیاز دارد.
پخش آنلاین مانع ضبط خروجی صدا یا استخراج قطعه‌ها توسط کاربر مجاز نمی‌شود.

#### تنظیم Nginx برای آپلود چند فایل

پنل هر فایل را جداگانه با حداکثر دو درخواست هم‌زمان می‌فرستد.
برای چهار ضبط نیازی به چهار برابر کردن سقف هر درخواست نیست.

۱. با `nginx -T` در محیطی که Nginx اجرا می‌شود، تنظیمات دامنهٔ
`api.etudepianoacademy.com` و بلوک رسیدگی به مسیر
`POST /api/v1/admin/sessions/<sessionId>/attachments` را پیدا کنید.
۲. فایل [تنظیمات پیوست](../deploy/nginx/session-attachments.conf) را در
`/etc/nginx/snippets/session-attachments.conf` قرار دهید. در Docker فایل
را در همین مسیر به کانتینر متصل کنید. داخل بلوک location مربوطه خط زیر
را اضافه کنید. اگر همان دستورها قبلاً در آن بلوک تعریف شده‌اند، مقدار
آن‌ها را به‌روز کنید تا تعریف تکراری ایجاد نشود.

```nginx
include /etc/nginx/snippets/session-attachments.conf;
```

این تنظیمات روی همهٔ مسیرهای آن بلوک اعمال می‌شوند. برای محدود کردن تغییر
به پیوست‌ها، از یک location اختصاصی با همان تنظیمات پراکسی، هدرها و
کنترل‌های دسترسی مسیر فعلی استفاده کنید. در صورت وجود پراکسی دیگری در مسیر،
سقف حجم و زمان انتظار آن را هم بررسی کنید.

۳. پیش از بارگذاری مجدد، نسخهٔ قبلی تنظیمات را نگه دارید.
`nginx -t && nginx -s reload` را در محیط Nginx اجرا کنید.
پس از انتشار هر دو سرویس، در یک جلسهٔ آزمایشی چهار ضبط را با هم
انتخاب کنید که یکی از آن‌ها بزرگ‌تر از ۱۰ مگابایت باشد. ذخیرهٔ هر چهار
مورد و پخش از حساب هنرجوی مجاز را بررسی کنید.
