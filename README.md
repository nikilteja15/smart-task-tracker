# Smart Task Tracker — Barebones Scaffold (NNext.js + FastAPI + SQLite + Docker)

---

## Objective

The objective of this project is to implement the core features of a small **Smart Task Tracker** within a ~4 hour timebox, starting from a barebones scaffold.

The focus is on:

- Completing missing backend APIs
- Implementing persistent data storage
- Designing a deterministic Fake AI Smart Intake
- Building a stakeholder-friendly frontend
- Ensuring the entire system runs using Docker with clear, repeatable commands

---

## Introduction

This repository was provided as a **barebones scaffold**:

- Backend routes existed but returned `501 Not Implemented`
- Frontend UI was a placeholder with no business logic
- No database was wired
- No Smart Intake logic was implemented

This submission completes all requested features and turns the scaffold into a fully working, end‑to‑end application that can be used daily by customers and stakeholders.

---

## Tech Stack

- Frontend: Next.js (TypeScript)
- Backend: FastAPI (Python)
- Data: SQLite (DB‑agnostic repository design)
- AI: Deterministic Fake Smart Intake
- Infrastructure: Docker + Docker Compose

---

## Running the Project

### Prerequisites

- Docker Desktop (or Docker Engine)
- Docker Compose v2

### Start frontend + backend

```bash
docker compose up --build
```

Builds Docker images and starts both services.

### URLs

- Web UI: http://localhost:3000
- API: http://localhost:8000
- API Docs (Swagger): http://localhost:8000/docs

### Stop services

```bash
docker compose down
```

---

## Commands Used (with Explanation)

### Docker & Containers

```bash
docker compose up --build
```

Builds images and starts containers in the foreground.

```bash
docker compose up -d --build api
```

Rebuilds and starts only the backend API service.

```bash
docker compose ps
```

Shows running services and exposed ports.

```bash
docker ps -a --format "table {{.Names}}	{{.Status}}	{{.Ports}}"
```

Lists all containers including exited ones.

```bash
docker logs smart-task-tracker-skeleton-v7-candidate-api-1 --tail=250
```

Shows recent API logs (used during DB debugging).

---

### API Verification

```bash
curl -i http://localhost:8000/api/projects
```

Verifies Projects API endpoint.

```bash
curl -s -X POST http://localhost:8000/api/ai/intake   -H "Content-Type: application/json"   -d '{"input":"urgent: finish assignment today"}'
```

Tests Fake AI Smart Intake.

---

### Tests (inside Docker)

```bash
docker compose exec api pytest -q
```

Runs backend tests inside the API container.

```bash
./scripts/test.sh
```

Convenience wrapper for running tests.

---

### Open UI (macOS)

```bash
open http://localhost:3000
```

---

## Requirements Checklist (Completed)

### 1) Projects & Tasks API

Implemented:

- GET /api/projects
- POST /api/projects
- GET /api/projects/{project_id}/tasks?status=...
- POST /api/projects/{project_id}/tasks
- PATCH /api/tasks/{task_id}

All endpoints are backed by SQLite persistence.

---

### 2) Data Layer (SQLite, DB‑agnostic)

- SQLite database initialized at app startup
- Tables created automatically if missing
- Repository layer (`repo.py`) isolates SQL logic
- API routes remain DB‑agnostic

Tables:

- projects(id, name)
- tasks(id, title, description, status, priority, project_id)

---

### 3) Smart Intake (Fake AI)

Endpoint:

- POST /api/ai/intake

Behavior:

- Deterministic keyword‑based logic
- Returns `{ title, priority }`
- No external AI dependencies

Priority rules:

- High → urgent, asap, today, immediately
- Low → optional, later, low priority, when time allows
- Medium → default

---

### 4) Frontend UI (Next.js)

Features:

- Project selection and creation
- Task creation (title + priority)
- Smart Intake → prefill task form
- Status filter (All / Todo / In‑Progress / Done)
- Status toggles per task
- Overview dashboard (counts by status & priority)
- Color‑coded priorities:
  - Red = High
  - Orange = Medium
  - Green = Low
- Interactive cards, hover states, empty states

Designed for clarity and ease of use by stakeholders.

---

### 5) Tests

Backend tests include:

- Happy path: create project → create task → list tasks
- Error path: patch missing task → 404
- Fake AI deterministic behavior

All tests pass inside Docker.

---

## Files Modified / Added

### Backend

- backend/app/main.py — FastAPI routes and startup logic
- backend/app/db.py — SQLite connection & table initialization
- backend/app/repo.py — Repository layer (SQL queries)
- backend/app/schemas.py — API request/response models
- backend/tests/test_tasks.py — Backend tests
- backend/requirements.txt — Dependencies (includes httpx, pytest)
- backend/Dockerfile — API image build

### Frontend

- frontend/app/page.tsx — Main UI implementation

### Scripts

- scripts/test.sh — Runs backend tests in Docker

## Backend Tests

All backend tests run inside Docker:

```bash
docker compose exec api pytest -q
```

**Tests covered (4 passed):**

- **Health check** — verifies `/healthz` responds correctly
- **Happy path** — create project → create task → list tasks
- **Error path** — updating a non-existent task returns `404`
- **Fake AI intake** — ensures deterministic `{ title, priority }` output

These tests validate core API functionality, error handling, and Smart Intake behavior.

---

## Docker Setup

Services:

- web → Next.js frontend (port 3000)
- api → FastAPI backend (port 8000)

Docker Compose handles:

- Networking
- Environment consistency
- One‑command startup for reviewers

---

## AI Usage Report

Tool used: ChatGPT

Used for:

- Debugging Docker and pytest issues
- Designing deterministic Fake AI logic
- Improving frontend UX and layout
- Structuring commands and documentation

All suggestions were reviewed, adapted, and manually validated.

---

## Future Improvements

- Replace SQLite with PostgreSQL for production-scale deployments
- Migrate FastAPI startup events to lifespan handlers to remove deprecation warnings
- Add user authentication and task ownership
- Support due dates, assignees, and task search
- Replace Fake AI Smart Intake with a real LLM while keeping the same API contract
- Improve frontend with pagination, accessibility, and keyboard navigation
