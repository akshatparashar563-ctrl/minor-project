# Future API services

Temporary sample records live under `src/data/mockData.ts`. Real API adapters belong in this directory and must report missing configuration or server errors explicitly rather than quietly substituting sample data.

`attendanceApi.ts` creates teacher attendance QR codes and submits only the decoded token to `POST /api/v1/attendance/verify`. The API uses the shared client, so it supports the Vite `/api` proxy in development and `VITE_API_BASE_URL` in deployed environments. Camera frames are never sent, stored, or logged. A check-in is only reported as successful after the backend records it.
