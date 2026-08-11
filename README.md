# AI Resume Checker App

An AI-powered resume optimization platform that provides ATS scoring, intelligent bullet rewrites, version history tracking, and actionable insights — all in one polished dashboard.

---

## Features

*   **ATS Score Breakdown** — Get a detailed compatibility score with keyword analysis and gaps
*   **Intelligent Rewrites** — AI-powered bullet point improvements powered by Google Gemini
*   **Version History** — Track every revision, compare diffs, and revert to previous versions
*   **Resume Management** — Upload, organize, and manage multiple resumes
*   **Export to PDF** — Generate polished PDF exports of your optimized resumes
*   **Dashboard Analytics** — Score evolution charts, activity feeds, and performance insights
*   **User Authentication** — Secure sign-up and login with JWT + HTTP-only cookies
*   **Rate Limiting** — Built-in protection against brute force and abuse

---

Version restore is not currently implemented; users can compare versions and create new rewrite versions.

## Tech Stack

### Frontend

*   **React 19** + **Vite 8** — Modern, fast SPA with HMR
*   **Tailwind CSS 4** + **CVA** — Utility-first styling with variants
*   **React Router 7** — Client-side routing
*   **TanStack Query 5** — Server state management & caching
*   **Framer Motion** — Smooth animations and transitions
*   **Lucide React** — Icon library
*   **Recharts** — Data visualization (charts, gauges)
*   **React Dropzone** — Drag & drop PDF uploads
*   **@react-pdf/renderer** — Client-side PDF generation

### Backend

*   **Node.js** (>= 20) + **Express 5**
*   **MongoDB** + **Mongoose 9** — Database & ODM
*   **Google Gemini API** (`@google/genai`) — AI analysis & rewrites
*   **JWT** + **bcrypt** — Authentication & password hashing
*   **Zod 4** — Schema validation
*   **multer** — PDF file uploads
*   **pdf-parse** — PDF text extraction
*   **diff** — Version diffing engine
*   **express-rate-limit** — Rate limiting middleware

---

## Project Structure

```
AI Resume Checker App/
├── backend/
│   ├── src/
│   │   ├── config/          # env vars, DB connection
│   │   ├── middleware/      # auth, error, upload, validation, rate limit
│   │   ├── models/          # Mongoose schemas (User, Resume, Analysis, etc.)
│   │   ├── routes/          # REST API endpoints
│   │   ├── services/        # Business logic (Gemini, PDF, diff, parser)
│   │   ├── utils/           # Helpers (ApiError, asyncHandler, jwt)
│   │   └── server.js        # Express app entry point
│   ├── .env
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/             # API client modules
│   │   ├── assets/          # Static assets
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # React contexts (Auth, Theme, UI)
│   │   ├── hooks/           # Custom React hooks
│   │   ├── lib/             # Utilities & mock data
│   │   ├── pages/           # Route-level pages
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── routes.jsx
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Prerequisites

*   **Node.js** >= 20
*   **npm** (or yarn/pnpm)
*   **MongoDB** instance (local or Atlas)
*   **Google Gemini API Key** — Get one at [Google AI Studio](https://aistudio.google.com/)

---

## Environment Variables

Create a `backend/.env` file with the following:

| Variable | Description | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | Backend server port | `8000` |
| `MONGO_URI` | MongoDB connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Secret for signing JWT tokens | _(strong random string)_ |
| `JWT_EXPIRES_IN` | JWT token expiration | `7d` |
| `COOKIE_NAME` | HTTP-only cookie name | `arr_token` |
| `CLIENT_ORIGIN` | Allowed CORS origins (comma-separated) | `http://localhost:5173` |
| `GEMINI_API_KEY` | Google Gemini API key | _(your API key)_ |
| `GEMINI_MODEL` | Gemini model name | `gemini-2.5-flash` |

---

## Installation & Setup

### 1\. Install dependencies

```
# Backend
cd backend
npm install

# Frontend (open a new terminal)
cd ../frontend
npm install
```

### 2\. Configure environment

Copy/rename `.env` in `backend/` and fill in your credentials (especially `GEMINI_API_KEY` and `MONGO_URI`).

### 3\. Start the development servers

```
# Terminal 1 — Backend (runs on http://localhost:8000)
cd backend
npm run dev

# Terminal 2 — Frontend (runs on http://localhost:5173)
cd frontend
npm run dev
```

The Vite dev server automatically proxies `/api/*` requests to the backend at `http://localhost:8000`.

### Build for production

```
# Frontend build
cd frontend
npm run build

# Backend production start
cd ../backend
npm start
```

---

## API Routes

All routes are prefixed with `/api`.

### Auth

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/auth/register` | Create a new account |
| `POST` | `/auth/login` | Login (sets HTTP-only cookie) |
| `POST` | `/auth/logout` | Logout (clears cookie) |
| `GET` | `/auth/me` | Get current user |

### Resumes

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/resumes` | List user's resumes |
| `POST` | `/resumes` | Upload + parse a PDF resume |
| `GET` | `/resumes/:id` | Get resume and its versions |
| `GET` | `/resumes/:id/versions/:versionId` | Get a complete version |
| `POST` | `/resumes/:id/export` | Record a client-side PDF export |
| `DELETE` | `/resumes/:id` | Delete a resume |

### Analysis / AI

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/resumes/:id/analyze` | Run ATS + content analysis |
| `POST` | `/resumes/:id/rewrite` | AI rewrite for a bullet/section |
| `GET` | `/resumes/:id/analyses` | List analyses for a resume |
| `GET` | `/resumes/:id/versions/:versionId/analysis` | Get latest analysis for a version |
| `GET` | `/resumes/:id/diff` | Compare two versions |

### Versions

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/versions` | List all versions across the user's resumes |

### Dashboard

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/dashboard` | Stats, score trends, recent activity |
| `GET` | `/insights` | Keyword gaps & improvement insights |
| `GET` | `/history` | Full activity history |

### Health

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/health` | Server & DB health check |

---

## Frontend Pages

| Path | Page | Description |
| --- | --- | --- |
| `/` | Landing | Hero, features, testimonials, CTA |
| `/login` | Login | Credential login |
| `/register` | Register | New account creation |
| `/dashboard` | Dashboard | Stats, score evolution, activity |
| `/resumes` | Resumes | Resume list + upload |
| `/resumes/:id` | ResumeDetail | Full analysis, rewrites, sections |
| `/versions` | Versions | Version browser |
| `/insights` | Insights | Keyword analysis & improvements |
| `/history` | History | Full activity timeline |
| `/resumes/:id/export` | Export | PDF export preview |
| `/settings` | Settings | Account & preferences |

---

## Developed end-to-end by Shadi Sbaih .
