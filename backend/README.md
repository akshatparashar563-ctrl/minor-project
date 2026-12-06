# Lecture IQ backend foundation

This folder is the active backend foundation. The older `server/` folder is preserved separately and is not the target of the Vite development proxy.

## Setup

From the project root, install frontend dependencies and create its local environment file:

```powershell
npm install
Copy-Item .env.example .env.local
```

Install the backend dependencies and create a private backend environment file:

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` locally:

- Set `MONGODB_URI` to your Atlas connection string or local MongoDB development URI. For Atlas, create a database user and allow the development machine's IP in Network Access.
- Replace `JWT_SECRET` with a unique, random value of at least 32 characters.
- Keep `FRONTEND_ORIGINS` set to the exact origins you use, including scheme and port.
- Set `CAMPUS_TIME_ZONE` to the campus IANA time zone; the default is `Asia/Kolkata`.
- `GRACE_PERIOD_MINUTES` defaults to 10. `QR_TOKEN_TTL_SECONDS` defaults to 90.
- Do not paste these values into chat or commit `.env`.

Start the backend from `backend/`:

```powershell
npm run dev
```

In another terminal, start Vite from the project root:

```powershell
npm run dev
```

The backend listens on port `3002` by default. The Vite proxy forwards `/api` and `/socket.io` to it. Test readiness directly with `Invoke-RestMethod http://127.0.0.1:3002/api/health`, or through Vite with `Invoke-RestMethod http://127.0.0.1:5173/api/health`.

## Current API scope

- `GET /api/health` and `GET /api/v1/health`: report API and MongoDB readiness.
- `POST /api/v1/auth/register`: create teacher/student accounts and their role profiles; public registration cannot create admins.
- `POST /api/v1/auth/login`: validate credentials and set an HttpOnly JWT cookie.
- `GET /api/v1/auth/me`: return the signed-in user's public profile.
- `POST /api/v1/auth/logout`: clear the session cookie.
- Classroom and lecture management routes are authenticated and admin-only where they create records.
- Teachers can issue short-lived attendance QR codes, start/end assigned lectures, and verify late arrival using one-use classroom QR codes.
- Student check-ins are stored in MongoDB and duplicate attendance is rejected by a unique lecture/student index.
- The scheduled-lecture monitor applies the configured campus time zone and 10-minute grace period, with Socket.IO events for teacher late alerts.

Feature routes under `/api/v1`:

| Route | Access |
| --- | --- |
| `GET /classrooms` | Signed-in users |
| `POST /classrooms` | Admin |
| `GET /admin/teachers` | Admin |
| `GET /lectures` | Admin sees all; teachers see assigned lectures |
| `POST /lectures` | Admin |
| `POST /lectures/:lectureId/arrival-qr` | Admin |
| `POST /lectures/:lectureId/attendance-qr` | Assigned teacher |
| `POST /attendance/verify` | Student |
| `GET /teacher/late-alerts` | Teacher |
| `POST /teacher/late-alerts/:lectureId/verify-arrival` | Assigned teacher |
| `POST /lectures/:lectureId/start` and `/end` | Assigned teacher |

QR responses contain the short-lived raw token only when issued; MongoDB stores its SHA-256 hash. The classroom arrival token is one-use, while a student attendance token can be used by multiple students until expiry or replacement.

Create the first administrator from `backend/` after setting `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the private `.env`:

```powershell
npm run create-admin
```

The script refuses to overwrite an existing account and does not print the password.

The browser UI uses the active backend for the classroom QR, teacher QR, and late-alert flows. Camera access still requires browser permission and a camera device; sound must be enabled by a user gesture in the teacher session.

## Important files

- `src/server.js`: loads configuration, connects to MongoDB, creates the HTTP and authenticated Socket.IO servers, runs the late-alert monitor, and handles shutdown signals.
- `src/app.js`: configures Express, Helmet, JSON parsing, cookies, CORS, routes, and error handling.
- `src/config/env.js`: validates environment variables before startup.
- `src/config/db.js`: connects Mongoose to Atlas and reports connection readiness.
- `src/models/`: defines the user/profile, timetable, lecture, attendance, classroom, and QR-token schemas and indexes.
- `src/routes/` and `src/controllers/`: map HTTP requests to application logic.
- `src/services/authService.js`: hashes passwords, validates logins, and creates session tokens.
- `src/middleware/`: provides authentication, role checks, not-found handling, and central error responses.
- `src/utils/`: contains reusable password, token, async-route, and HTTP-error helpers.
- `test/`: exercises health status, CORS, password hashing, session behavior, QR validity, attendance uniqueness, and late-alert behavior with in-memory model stubs. It does not connect to Atlas.

Run backend tests without Atlas:

```powershell
npm test
```
