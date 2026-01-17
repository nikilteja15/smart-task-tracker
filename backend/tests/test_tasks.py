import os
import tempfile
import importlib

def _make_client():
    # Use a temp sqlite file per test run (isolated, stable)
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp.close()
    os.environ["TASK_TRACKER_DB_PATH"] = tmp.name

    # Import AFTER env var so app reads the right DB path
    from app import main
    importlib.reload(main)

    # Ensure tables exist for this temp DB
    from app.db import init_db
    init_db()

    from fastapi.testclient import TestClient
    return TestClient(main.app), tmp.name

def test_happy_path_create_project_and_task_and_list():
    client, _ = _make_client()

    # create project
    r = client.post("/api/projects", json={"name": "My Project"})
    assert r.status_code == 200
    project = r.json()
    assert project["name"] == "My Project"
    pid = project["id"]

    # create task
    r = client.post(
        f"/api/projects/{pid}/tasks",
        json={"title": "Buy milk", "priority": "High"},
    )
    assert r.status_code == 200
    task = r.json()
    assert task["title"] == "Buy milk"
    assert task["priority"] == "High"
    assert task["status"] == "Todo"
    assert task["project_id"] == pid

    # list tasks
    r = client.get(f"/api/projects/{pid}/tasks")
    assert r.status_code == 200
    tasks = r.json()
    assert len(tasks) == 1
    assert tasks[0]["id"] == task["id"]

def test_error_patch_missing_task_404():
    client, _ = _make_client()
    r = client.patch("/api/tasks/999999", json={"status": "Done"})
    assert r.status_code == 404

def test_ai_intake_deterministic():
    client, _ = _make_client()
    payload = {"input": "URGENT: pay rent today."}
    r1 = client.post("/api/ai/intake", json=payload)
    r2 = client.post("/api/ai/intake", json=payload)
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r1.json() == r2.json()
    assert r1.json()["priority"] == "High"
