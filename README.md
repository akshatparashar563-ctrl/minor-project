# Lecture IQ

Lecture IQ is a React/Vite frontend with an Express/Mongoose backend in `backend/`. A previous backend prototype is preserved in `server/`; the active Vite development proxy targets `backend/` on port `3002`.

## Technology

- Frontend: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts
- Backend: Node.js, Express, MongoDB Atlas, Mongoose, Socket.IO
- Authentication foundation: JWT in an HttpOnly session cookie; bcrypt password hashing
- Validation and security: Zod, CORS allowlist, Helmet, role middleware
- QR and camera UI: QRCode generation, ZXing scanning, browser `MediaDevices`
- PWA: web app manifest and service worker

## Run locally

Install frontend dependencies and create the frontend's local environment file from the project root:

```bash
npm install
Copy-Item .env.example .env.local
```

For local development, leave `VITE_API_BASE_URL` empty so requests use the Vite proxy. Its default target is `http://127.0.0.1:3002`.

Install and configure the active backend:

```powershell
Set-Location backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` with a MongoDB URI and a unique `JWT_SECRET` of at least 32 characters. Add the exact frontend origins to `FRONTEND_ORIGINS`. For Atlas, configure the database user and network access. Do not commit `.env` or expose its values to the frontend.

Start the backend from `backend/`:

```bash
npm run dev
```

In another terminal, from the project root, start the frontend:

```bash
npm run dev
```

The backend listens on port `3002` by default. Change `PORT` and `VITE_DEV_API_PROXY_TARGET` together if needed. For a deployed frontend, set `VITE_API_BASE_URL` to the API origin and `FRONTEND_ORIGINS` to the exact frontend origin(s). Production must use HTTPS for secure cookies.

Check API and database readiness at `GET /api/health` or `GET /api/v1/health`. The health route returns HTTP `200` when MongoDB is connected and HTTP `503` otherwise.

## Backend features

The active `backend/` provides account registration/login, classroom and lecture management, attendance QR verification, teacher late alerts, Socket.IO events, and the related MongoDB models. AI endpoints are not implemented yet.

Backend tests use in-memory model stubs and Supertest, so they do not prove a live MongoDB workflow:

```bash
Set-Location backend
npm test
```

The older `server/` folder is preserved and is not the backend targeted by the current Vite proxy. See [backend/README.md](./backend/README.md) for the new foundation's file guide and commands.

## Vercel UI preview

The root `vercel.json` configures the Vite build (`npm run build`, output `dist`). From the project root, run these commands yourself to publish the frontend:

```powershell
npx vercel
npx vercel --prod
```

Sign in when the Vercel CLI prompts you, accept the detected Vite settings, and share the production URL it prints. This is a **UI preview only**: the Express API, MongoDB, login, QR workflows, and Socket.IO alerts are not hosted by this static deployment. Do not add JWT/database/Gemini secrets as `VITE_` variables. A full-stack deployment needs a separate persistent backend host and a public MongoDB Atlas database.

## Frontend checks

From the project root:

```bash
npm run build
npm run lint
```

## Preview pages and unfinished integrations

The frontend includes the landing, authentication, role dashboards, timetable, live lecture, attendance, analytics, AI insights, AI assistant, settings, and reports. Several screens still use sample data. Existing UI pages do not imply that their corresponding APIs are available in the new `backend/` foundation.

General camera scanning requires a secure browser context (`localhost` in development or HTTPS in production), user permission, and a camera. The scanner can select available cameras and reports permission/device errors.
