from typing import Optional, List, Dict, Any
import sqlite3

# NOTE: This module keeps DB logic separate from FastAPI routes (clean + testable)

def list_projects(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute("SELECT id, name FROM projects ORDER BY id ASC;").fetchall()
    return [dict(r) for r in rows]

def create_project(conn: sqlite3.Connection, name: str) -> Dict[str, Any]:
    cur = conn.execute("INSERT INTO projects (name) VALUES (?);", (name,))
    project_id = cur.lastrowid
    row = conn.execute("SELECT id, name FROM projects WHERE id = ?;", (project_id,)).fetchone()
    return dict(row)

def project_exists(conn: sqlite3.Connection, project_id: int) -> bool:
    row = conn.execute("SELECT 1 FROM projects WHERE id = ?;", (project_id,)).fetchone()
    return row is not None

def list_tasks(conn: sqlite3.Connection, project_id: int, status: Optional[str]) -> List[Dict[str, Any]]:
    if status:
        rows = conn.execute(
            """
            SELECT id, title, description, status, priority, project_id
            FROM tasks
            WHERE project_id = ? AND status = ?
            ORDER BY id ASC;
            """,
            (project_id, status),
        ).fetchall()
    else:
        rows = conn.execute(
            """
            SELECT id, title, description, status, priority, project_id
            FROM tasks
            WHERE project_id = ?
            ORDER BY id ASC;
            """,
            (project_id,),
        ).fetchall()
    return [dict(r) for r in rows]

def create_task(
    conn: sqlite3.Connection,
    project_id: int,
    title: str,
    description: Optional[str],
    status: str,
    priority: str,
) -> Dict[str, Any]:
    cur = conn.execute(
        """
        INSERT INTO tasks (project_id, title, description, status, priority)
        VALUES (?, ?, ?, ?, ?);
        """,
        (project_id, title, description, status, priority),
    )
    task_id = cur.lastrowid
    row = conn.execute(
        """
        SELECT id, title, description, status, priority, project_id
        FROM tasks
        WHERE id = ?;
        """,
        (task_id,),
    ).fetchone()
    return dict(row)

def get_task(conn: sqlite3.Connection, task_id: int) -> Optional[Dict[str, Any]]:
    row = conn.execute(
        """
        SELECT id, title, description, status, priority, project_id
        FROM tasks
        WHERE id = ?;
        """,
        (task_id,),
    ).fetchone()
    return dict(row) if row else None

def update_task(
    conn: sqlite3.Connection,
    task_id: int,
    title: Optional[str],
    description: Optional[str],
    status: Optional[str],
    priority: Optional[str],
) -> Optional[Dict[str, Any]]:
    existing = get_task(conn, task_id)
    if not existing:
        return None

    new_title = title if title is not None else existing["title"]
    new_desc = description if description is not None else existing["description"]
    new_status = status if status is not None else existing["status"]
    new_priority = priority if priority is not None else existing["priority"]

    conn.execute(
        """
        UPDATE tasks
        SET title = ?, description = ?, status = ?, priority = ?
        WHERE id = ?;
        """,
        (new_title, new_desc, new_status, new_priority, task_id),
    )
    return get_task(conn, task_id)
