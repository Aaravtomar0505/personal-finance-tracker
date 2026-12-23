# Full Stack Personal Finance Tracker (FinTrack)

A clean, beginner-friendly **Full Stack Personal Finance Tracker** built with **React 18**, **Node.js + Express**, **PostgreSQL**, **Redis**, **Recharts**, and **Swagger/OpenAPI**.

---

## Live Demo

- **Web App**: https://publications-solely-ser-farming.trycloudflare.com
- **Swagger / OpenAPI Docs**: https://publications-solely-ser-farming.trycloudflare.com/api-docs
- **Health Check**: https://publications-solely-ser-farming.trycloudflare.com/api/health

> **Demo credentials (Password: `Password@123`)**: `admin@finance.com` (admin) · `user@finance.com` (user) · `viewer@finance.com` (read-only)  
> **1-Click Permanent Hosting:** Import this repo via **[Render Blueprint](https://dashboard.render.com/blueprints)** using the included [render.yaml](render.yaml) (deploys both the React frontend and Express API + Swagger `/api-docs` on a single permanent HTTPS URL). Optionally add `DATABASE_URL` (PostgreSQL) and `REDIS_URL` (Redis) in Render's Environment tab and set `ALLOW_IN_MEMORY_FALLBACK=false` for persistent production storage.

---

## Features Implemented

### 1. Authentication & Role-Based Access Control (RBAC)
- User registration and login with `bcryptjs` password hashing and **JWT** tokens (`Authorization: Bearer <token>`).
- Protected backend routes and frontend `<ProtectedRoute />`.
- Three roles stored in PostgreSQL `users.role` (default: `'user'`):

| Role | Transactions | Analytics Dashboard | User Management (`/api/users`) |
| :--- | :--- | :--- | :--- |
| **`admin`** | Full CRUD on own & all users' data (`?scope=all`) | Own & all users' analytics | View users, change roles, delete users |
| **`user`** | Full CRUD on own data only | Own analytics | Blocked (`403 Forbidden`) |
| **`read-only`** | View & inspect details only (form/buttons disabled) | Own analytics | Blocked (`403 Forbidden`) |

### 2. Transaction Management
- Add, edit, and delete income/expense transactions (`admin` and `user` only).
- Pre-seeded categories: **Salary, Freelance, Investment, Food, Transport, Entertainment, Shopping, Bills, Health, Other**.
- Search by title/notes, filter by type/category/date range, and sort by date/amount/title.
- **Pagination** (standard table view) AND **Virtual Scrolling** (windowed custom virtual list rendering only visible DOM rows).

### 3. Interactive Dashboard & Analytics
- Monthly and Yearly spending overview with year selector.
- **3 Chart Types (Recharts)**:
  1. **Pie Chart** — Category-wise expense breakdown
  2. **Bar Chart** — Income vs Expense comparison
  3. **Line Chart** — Monthly/Yearly spending & net savings trend
- Accessible to all roles including `read-only`.

### 4. Performance & Security
- **React Hooks**:
  - `useContext`: `AuthContext` (user/JWT global state) and `ThemeContext` (Light/Dark mode).
  - `useCallback`: Optimized event handlers in `TransactionForm` and `TransactionsPage`.
  - `useMemo`: Derived KPIs (averages, top category, filtered summaries) and virtual scroll windowing.
- **Lazy Loading**:
  - Route-based code splitting with `React.lazy()` + `React.Suspense` in `src/App.jsx`.
  - Component-level lazy loading for `ChartsSection` in `DashboardPage.jsx`.
- **Redis Caching**:
  - Analytics endpoint cached for **15 minutes** (`900s`).
  - Categories endpoint cached for **1 hour** (`3600s`).
  - Automatic cache invalidation when any transaction is created, updated, or deleted.
  - Exposes `X-Cache: HIT | MISS`, `X-Cache-Mode`, and `X-Response-Time-Ms` headers plus a live **Cache Performance Metrics** panel on the Dashboard (`GET /api/analytics/metrics`).
- **Rate Limiting (`express-rate-limit`)**:
  - Auth endpoints (`/api/auth/login`, `/api/auth/register`): **5 requests / 15 minutes**
  - Transaction endpoints (`/api/transactions`): **100 requests / hour**
  - Analytics endpoints (`/api/analytics`): **50 requests / hour**
- **Security**:
  - Parameterized SQL queries (`$1, $2, ...`) + whitelisted sort columns to prevent **SQL Injection**.
  - Input validation (`express-validator`) + HTML/script sanitization (`src/utils/sanitize.js`) + `helmet` headers to prevent **XSS**.

---

## Project Structure

```text
personal-finance-tracker/
├── docker-compose.yml          # PostgreSQL 16 + Redis 7 services
├── backend/
│   ├── db/schema.sql           # PostgreSQL schema & indexes
│   ├── src/
│   │   ├── app.js              # Express app, middleware, Swagger UI
│   │   ├── server.js           # Startup (DB + Redis + Seed + Listen)
│   │   ├── config/             # db.js, redis.js, swagger.js
│   │   ├── middleware/         # auth.js, rateLimiter.js, errorHandler.js
│   │   ├── controllers/        # auth, categories, transactions, analytics, users
│   │   ├── routes/             # Express route definitions
│   │   └── utils/              # sanitize.js, seed.js
└── frontend/
    └── src/
        ├── api/apiClient.js    # Axios instance with JWT interceptor
        ├── context/            # AuthContext.jsx, ThemeContext.jsx
        ├── components/         # Navbar, Forms, Modal, VirtualList, Charts
        └── pages/              # Login, Register, Dashboard, Transactions, AdminUsers
```

---

## Demo Credentials

Seeded automatically when the backend starts:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@finance.com` | `Password@123` |
| **User** | `user@finance.com` | `Password@123` |
| **Read-Only** | `viewer@finance.com` | `Password@123` |

> Note: On the Login page, click the **Admin**, **User**, or **Read-Only** quick-fill button to test each role easily.

---

## Local Setup Instructions

### Prerequisites
- **Node.js** 18+ (tested on Node v20)
- **PostgreSQL 16** and **Redis 7** (or **Docker**)

> **Student Demo Tip (No Postgres/Redis installed?):** If PostgreSQL or Redis is not running locally and `ALLOW_IN_MEMORY_FALLBACK=true` (default in `.env.example`), the backend automatically falls back to **`pg-mem`** (executing the exact same PostgreSQL SQL queries in memory) and an **in-memory TTL cache** so you can still run and present the entire app immediately!

### 1. Start PostgreSQL & Redis (Optional with Docker)
```bash
docker compose up -d
```

### 2. Setup & Start Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
- Backend API: `http://localhost:5000/api`
- Health Check: `http://localhost:5000/api/health`
- **Swagger / OpenAPI Docs**: `http://localhost:5000/api-docs`

### 3. Setup & Start Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
- Frontend App: `http://localhost:5173`

---

## Key API Endpoints

| Method | Endpoint | Access | Rate Limit | Cache |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | 5 / 15 min | — |
| `POST` | `/api/auth/login` | Public | 5 / 15 min | — |
| `GET` | `/api/auth/me` | Authenticated | — | — |
| `GET` | `/api/categories` | All roles | — | **1 hour** |
| `GET` | `/api/transactions` | All roles | 100 / hr | — |
| `POST` | `/api/transactions` | `admin`, `user` | 100 / hr | Invalidates analytics |
| `PUT` | `/api/transactions/:id` | `admin`, `user` | 100 / hr | Invalidates analytics |
| `DELETE` | `/api/transactions/:id` | `admin`, `user` | 100 / hr | Invalidates analytics |
| `GET` | `/api/analytics` | All roles | 50 / hr | **15 minutes** |
| `GET` | `/api/analytics/metrics` | All roles | — | Live stats |
| `GET` | `/api/users` | `admin` only | — | — |
| `PUT` | `/api/users/:id/role` | `admin` only | — | — |
| `DELETE` | `/api/users/:id` | `admin` only | — | Invalidates analytics |

---

## Caching Performance Verification

1. Log in and open the **Dashboard**.
2. Notice the badge shows **`Last Request: MISS`** on the first request (queries DB and saves to cache).
3. Click **Refresh (Test Cache)** — the badge changes to **`Last Request: HIT`** with significantly lower response time.
4. Go to **Transactions** and add, edit, or delete a transaction.
5. Return to **Dashboard** — the **Invalidations** counter increments and the next analytics fetch is a fresh **`MISS`** with updated totals.

Measured during API smoke testing (`db=pg-mem`, `cache=memory` TTL fallback — actual Redis + PostgreSQL speedups are even larger over network I/O):

| Request | `X-Cache` Header | Measured Response Time |
| :--- | :--- | :--- |
| 1st `GET /api/analytics?period=monthly` | `MISS` | `14.63 ms` |
| 2nd `GET /api/analytics?period=monthly` | `HIT` | `0.02 ms` |
| 1st `GET /api/categories` | `MISS` | `1.91 ms` |
| 2nd `GET /api/categories` | `HIT` | `0.05 ms` |
| Average across smoke test | `MISS` vs `HIT` | `11.50 ms` vs `0.03 ms` |
