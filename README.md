# AI Resume Checker

An AI-powered resume optimization app with ATS analysis, bullet rewrites, version history, PDF export, and account analytics.

## Technology

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5
- **Backend:** Node.js 20+, TypeScript, NestJS 12, Mongoose 9
- **Database:** MongoDB
- **AI:** Groq API
- **API contract:** Nest Swagger/OpenAPI, generated frontend types via `openapi-typescript`

## Repository layout

```text
backend/
  src/
    auth/          Authentication, JWT cookie, and profile endpoints
    resumes/       Upload, analysis, rewrite, version, diff, and export endpoints
    analytics/     Dashboard, insights, versions, and history endpoints
    health/        Health endpoint
    database/      Mongoose schemas and connection module
    integrations/  Groq, PDF extraction, AI parsing, and diff providers
    common/        Guards, request types, and exception filter
  test/e2e/        Replica-set-backed API regression tests
frontend/
  src/
    api/           Axios client and generated OpenAPI contract types
    components/    Shared UI components
    context/       Auth, theme, and UI contexts
    hooks/         React Query hooks
    pages/         Route-level pages
```

## Requirements

- Node.js 20 or newer and npm
- MongoDB configured as a replica set (Atlas clusters qualify)
- A Groq API key

Uploads, analyses, rewrites, and resume deletion use MongoDB transactions. A standalone MongoDB server does not support those operations.

## Configure and run

Create `backend/.env` (or copy `backend/.env.example`) and set the database URI, JWT secret, and Groq API key:

```dotenv
NODE_ENV=development
PORT=8000
MONGO_URI=mongodb://127.0.0.1:27017/ai-resume-checker?replicaSet=rs0
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
COOKIE_NAME=arr_token
CLIENT_ORIGIN=http://localhost:5173
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=llama-3.3-70b-versatile
```

Install and start the backend:

```bash
cd backend
npm install
npm run dev
```

In another terminal, install and start the frontend:

```bash
cd frontend
npm install
npm run dev
```

The backend listens on `http://localhost:8000`; Vite serves the app at `http://localhost:5173` and proxies `/api` requests to port 8000.

## Useful commands

Backend, from `backend/`:

```bash
npm run build
npm run start:prod
npm run openapi:generate
npm run test:e2e
```

Frontend, from `frontend/`:

```bash
npm run typecheck
npm run lint
npm run build
npm run api:types       # Regenerate src/api/generated.ts from backend/openapi.json
npm run api:types:check # Fail if generated API types are out of date
```

Regenerate the API contract after changing backend DTOs or routes: run `npm run openapi:generate` in `backend/`, then run `npm run api:types` in `frontend/` and commit the updated generated file.

## API

All endpoints are prefixed with `/api`. Authentication uses an HTTP-only JWT cookie.

- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/password`
- `GET /resumes`, `POST /resumes`, `GET /resumes/:id`, `DELETE /resumes/:id`
- `GET /resumes/:id/versions/:versionId`, `GET /resumes/:id/versions/:versionId/analysis`
- `POST /resumes/:id/analyze`, `POST /resumes/:id/rewrite`, `GET /resumes/:id/analyses`, `GET /resumes/:id/diff`, `POST /resumes/:id/export`
- `GET /dashboard`, `GET /insights`, `GET /versions`, `GET /history`, `GET /health`

Version restore remains unimplemented; users can compare versions and create a new rewrite version.
