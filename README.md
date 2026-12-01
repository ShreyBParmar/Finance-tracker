# FinTrack — Personal Finance Tracker

A full-stack Personal Finance Management application built with **React.js (Vite + Tailwind CSS)**, **Python FastAPI**, and **PostgreSQL (SQLAlchemy 2.0 + Alembic)**.

Designed for individual users to track income and expenses, manage monthly budgets, monitor savings goals, analyze spending patterns, and export financial reports (CSV & PDF) with strict per-user data isolation.

---

## Features

- **Authentication & Security**
  - User registration with automatic default category seeding
  - JWT Bearer authentication, Argon2 password hashing (`pwdlib`), and password strength validation
  - Rate limiting (`slowapi`) on auth endpoints (`/register`, `/login`, `/forgot-password`, `/reset-password`)
  - Forgot/reset password flow and in-app password change
- **Financial Dashboard**
  - Real-time KPIs: Total Income, Total Expenses, Period & Overall Balance, Total Savings, Monthly Budget Utilization
  - Interactive date filters (`This Week`, `This Month`, `Last Month`, `Last 3 Months`, `This Year`, `Custom Range`)
  - Recharts visualizations: Monthly Income vs Expenses bar chart (6/12 months), Expense Distribution donut chart, Daily Spending Trend line chart
  - Recent transactions & monthly budget overview
- **Transaction Management**
  - Income & Expense tracking using PostgreSQL `NUMERIC(14, 2)` and Python `Decimal`
  - Search, multi-criteria filtering (type, category, payment method, date range), sorting, and pagination
  - View details modal, edit, and delete with automatic recalculation of analytics and budgets
- **Category Management**
  - Default income and expense categories seeded per user
  - Custom categories with icon & color selection
  - Safe deletion: prevents deleting categories with linked transactions unless reassigned to another category of the same type
- **Monthly Budgets & Alerts**
  - Total monthly budget and category-wise expense budgets
  - Real-time spent, remaining, utilization percentage, and overspending indicators
  - Deduplicated in-app notifications at 50%, 75%, 90%, and 100% thresholds
- **Savings Goals**
  - Goal creation with target amount, target date, and contribution history
  - Progress percentage, remaining amount, and automatic goal completion notifications
- **Financial Reports & Exports**
  - Monthly summary, category-wise breakdown, annual income vs expense, and payment method distribution
  - Downloadable **CSV** (with formula-injection sanitization) and **PDF** reports (`fpdf2`)
- **Settings & Theming**
  - Light & Dark mode with persistent user preference
  - Multi-currency formatting (`INR ₹` default, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`)
  - Notification preference toggles

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v7, Axios, TanStack Query, React Hook Form, Zod, Recharts, Lucide React, Sonner |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PyJWT, pwdlib (Argon2), SlowAPI, fpdf2 |
| **Database** | PostgreSQL (`psycopg` v3) |
| **Testing** | Pytest, HTTPX / FastAPI TestClient |
| **DevOps** | Docker, Docker Compose, Nginx, Vercel |

---

## Architecture & Project Structure

```text
personal-finance-tracker/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── api/v1/               # FastAPI route handlers (auth, transactions, categories, dashboard, budgets, savings, reports, notifications, settings)
│   │   ├── core/                 # Config, JWT/Argon2 security, centralized exception handlers, rate limiter
│   │   ├── db/                   # SQLAlchemy Base & session management
│   │   ├── models/               # SQLAlchemy 2.0 ORM models & constraints
│   │   ├── repositories/         # Database query layer
│   │   ├── schemas/              # Pydantic v2 request/response schemas
│   │   ├── services/             # Business logic & Decimal financial calculations
│   │   ├── utils/                # Currency & date range helpers
│   │   └── main.py               # FastAPI application entrypoint + /health
│   ├── tests/                    # Pytest integration tests
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/                  # Centralized Axios client & error parser
│   │   ├── components/ui/        # Reusable UI primitives
│   │   ├── context/              # AuthContext & persistent theme
│   │   ├── features/             # Modular feature pages
│   │   ├── layouts/              # Responsive sidebar AppLayout
│   │   ├── routes/               # ProtectedRoute wrapper
│   │   └── utils/                # Currency & date formatters
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vercel.json
│   └── .env.example
├── docker-compose.yml
└── README.md
```

---

## Database Schema Overview

- `users`: User account credentials, preferred currency, theme, notification preferences
- `categories`: User-scoped income/expense categories (`UNIQUE(user_id, name, transaction_type)`)
- `transactions`: Monetary entries (`NUMERIC(14, 2)`, `CHECK(amount > 0)`, indexed by `(user_id, transaction_date)`)
- `budgets`: Monthly total (`category_id IS NULL`) or category-specific spending limits
- `savings_goals` & `savings_contributions`: Goal targets and contribution logs
- `notifications`: In-app alerts with `UNIQUE(user_id, dedupe_key)` to prevent duplicate threshold alerts

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Update DATABASE_URL and SECRET_KEY in .env

alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Interactive API docs will be available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health Check: `http://localhost:8000/health`

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173` (proxying `/api` to `http://localhost:8000` in Vite dev mode).

### 3. Docker Compose (Full Stack + PostgreSQL)

```bash
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- PostgreSQL: `localhost:5432`

---

## Running Tests

Backend tests use an isolated in-memory SQLite database with foreign keys enabled:

```bash
cd backend
.venv\Scripts\pytest -v
```

Frontend production build check:

```bash
cd frontend
npm run build
```

---

## Deployment Guide

### Database (Supabase / Managed PostgreSQL)
1. Create a PostgreSQL database and copy the connection string.
2. Format it as `postgresql+psycopg://<user>:<password>@<host>:<port>/<dbname>?sslmode=require`.

### Backend (Render)
1. Deploy `backend/` using the included `backend/Dockerfile` or Python runtime:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
2. Set environment variables: `DATABASE_URL`, `SECRET_KEY`, `APP_ENV=production`, `DEBUG=false`, `CORS_ORIGINS=https://your-frontend.vercel.app`.

### Frontend (Vercel)
1. Import `frontend/` as a Vite project on Vercel (`frontend/vercel.json` handles SPA routing).
2. Set `VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1`.
