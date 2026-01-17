import os
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import schemas
from .db import init_db, get_conn
from . import repo

app = FastAPI(title="Smart Task Tracker API", version="0.1.0")

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in CORS_ORIGINS.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def _startup():
    init_db()

@app.get("/healthz")
def healthz():
    return {"ok": True}

# --- Projects ---

@app.get("/api/projects", response_model=List[schemas.ProjectRead])
def list_projects():
    with get_conn() as conn:
        return repo.list_projects(conn)

@app.post("/api/projects", response_model=schemas.ProjectRead)
def create_project(body: schemas.ProjectCreate):
    with get_conn() as conn:
        return repo.create_project(conn, body.name)

# --- Tasks ---

@app.get("/api/projects/{project_id}/tasks", response_model=List[schemas.TaskRead])
def list_tasks(project_id: int, status: Optional[schemas.Status] = Query(None)):
    with get_conn() as conn:
        if not repo.project_exists(conn, project_id):
            raise HTTPException(status_code=404, detail="Project not found")
        # status comes in as one of "Todo" / "In-Progress" / "Done" due to schemas.Status
        return repo.list_tasks(conn, project_id, status)

@app.post("/api/projects/{project_id}/tasks", response_model=schemas.TaskRead)
def create_task(project_id: int, body: schemas.TaskCreate):
    with get_conn() as conn:
        if not repo.project_exists(conn, project_id):
            raise HTTPException(status_code=404, detail="Project not found")

        # Use defaults from schema if not provided
        return repo.create_task(
            conn=conn,
            project_id=project_id,
            title=body.title,
            description=body.description,
            status=body.status,
            priority=body.priority,
        )

@app.patch("/api/tasks/{task_id}", response_model=schemas.TaskRead)
def update_task(task_id: int, body: schemas.TaskUpdate):
    with get_conn() as conn:
        updated = repo.update_task(
            conn=conn,
            task_id=task_id,
            title=body.title,
            description=body.description,
            status=body.status,
            priority=body.priority,
        )
        if not updated:
            raise HTTPException(status_code=404, detail="Task not found")
        return updated

# --- Fake AI Intake (deterministic) ---

@app.post("/api/ai/intake", response_model=schemas.AIIntakeResponse)
def ai_intake(body: schemas.AIIntakeRequest):
    text = body.input.strip()
    lower = text.lower()

    # deterministic keyword rules
    high_words = ["urgent", "asap", "immediately", "today", "now", "deadline"]
    low_words = ["later", "someday", "whenever", "nice to have", "optional"]

    if any(w in lower for w in high_words):
        priority: schemas.Priority = "High"
    elif any(w in lower for w in low_words):
        priority = "Low"
    else:
        priority = "Med"

    # title: first sentence-ish, trimmed
    title = text.split("\n")[0].split(".")[0].strip()
    if not title:
        title = "New Task"
    title = title[:80]

    return schemas.AIIntakeResponse(title=title, priority=priority)
