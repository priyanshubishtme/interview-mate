"""Shared practice assessments. Only the creator's browser has the review secret."""
import hashlib
import json
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field, StringConstraints

router = APIRouter(prefix="/api/assessments", tags=["assessments"])
Secret = Annotated[UUID, Header(alias="X-Workspace")]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Question = Annotated[str, Field(pattern=r"^(code|quiz|prompt):[a-zA-Z0-9:-]{1,60}$")]


class Assessment(BaseModel):
    id: UUID
    name: Name
    role: Name
    minutes: int = Field(ge=1, le=240)
    assistant: bool
    questions: list[Question] = Field(min_length=1, max_length=25)


class Candidate(BaseModel):
    ticket: UUID
    name: Name
    email: str = Field(max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Snapshot(BaseModel):
    seconds: int = Field(ge=0, le=86400)
    code: str = Field(max_length=20000)


class Result(BaseModel):
    question: Question
    answer: str = Field(max_length=20000)
    tests: list[bool] = Field(max_length=30)
    seconds: int = Field(ge=0, le=86400)
    snapshots: list[Snapshot] = Field(default_factory=list, max_length=4)


class Event(BaseModel):
    seconds: int = Field(ge=0, le=86400)
    question: Question
    kind: Name
    detail: str = Field(max_length=1500)


class Submission(BaseModel):
    ticket: UUID
    results: list[Result] = Field(min_length=1, max_length=25)
    events: list[Event] = Field(max_length=150)


class Review(BaseModel):
    stage: Literal["To review", "Advanced", "Rejected"]
    notes: str = Field(max_length=3000)


@contextmanager
def database():
    path = Path(os.getenv("ASSESSMENT_DB") or Path.home() / ".rehearse-lift" / "assessments.sqlite3")
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.execute("PRAGMA foreign_keys = ON")
            db.execute("""CREATE TABLE IF NOT EXISTS assessments (
                id TEXT PRIMARY KEY, owner TEXT NOT NULL, spec TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT, assessment TEXT REFERENCES assessments(id)
                ON DELETE CASCADE, ticket TEXT UNIQUE, name TEXT, email TEXT, started INTEGER,
                submitted INTEGER, report TEXT, stage TEXT DEFAULT 'In progress', notes TEXT DEFAULT '')""")
            yield db
    finally:
        db.close()


def digest(secret):
    return hashlib.sha256(secret.bytes).hexdigest()


def spec(db, assessment_id):
    row = db.execute("SELECT spec FROM assessments WHERE id=?", (str(assessment_id),)).fetchone()
    if not row:
        raise HTTPException(404, "This assessment link is unavailable.")
    return json.loads(row["spec"])


@router.get("")
def workspace(secret: Secret):
    with database() as db:
        papers = db.execute("SELECT spec FROM assessments WHERE owner=? ORDER BY rowid DESC",
                            (digest(secret),)).fetchall()
        rows = db.execute("""SELECT t.id,t.assessment,t.name,t.email,t.started,t.submitted,
            t.report,t.stage,t.notes FROM attempts t JOIN assessments a ON t.assessment=a.id
            WHERE a.owner=? ORDER BY t.id DESC""", (digest(secret),)).fetchall()
        return {"papers": [json.loads(r["spec"]) for r in papers],
                "attempts": [{**dict(r), "report": json.loads(r["report"]) if r["report"] else None}
                             for r in rows]}


@router.post("")
def save(paper: Assessment, secret: Secret):
    if len(set(paper.questions)) != len(paper.questions):
        raise HTTPException(400, "Choose distinct questions.")
    with database() as db:
        db.execute("INSERT OR IGNORE INTO assessments VALUES (?,?,?)",
                   (str(paper.id), digest(secret), paper.model_dump_json()))
        saved = db.execute("SELECT spec FROM assessments WHERE id=? AND owner=?",
                           (str(paper.id), digest(secret))).fetchone()
        if not saved or saved["spec"] != paper.model_dump_json():
            raise HTTPException(409, "This assessment already exists. Create a new copy.")
    return paper


@router.post("/{assessment_id}/remove")
def remove(assessment_id: UUID, secret: Secret):
    with database() as db:
        db.execute("DELETE FROM assessments WHERE id=? AND owner=?", (str(assessment_id), digest(secret)))
    return {"ok": True}


@router.get("/{assessment_id}")
def get_paper(assessment_id: UUID):
    with database() as db:
        return spec(db, assessment_id)


@router.post("/{assessment_id}/start")
def start(assessment_id: UUID, candidate: Candidate):
    with database() as db:
        paper = spec(db, assessment_id)
        key = digest(candidate.ticket)
        db.execute("""INSERT OR IGNORE INTO attempts (assessment,ticket,name,email,started)
            VALUES (?,?,?,?,?)""", (str(assessment_id), key, candidate.name, candidate.email, int(time.time())))
        row = db.execute("SELECT started, submitted FROM attempts WHERE ticket=? AND assessment=?",
                         (key, str(assessment_id))).fetchone()
        if not row or row["submitted"]:
            raise HTTPException(409, "This attempt is closed.")
        return {"remaining": max(0, row["started"] + paper["minutes"] * 60 - int(time.time()))}


@router.post("/{assessment_id}/submit")
def finish(assessment_id: UUID, data: Submission):
    with database() as db:
        paper = spec(db, assessment_id)
        if [r.question for r in data.results] != paper["questions"]:
            raise HTTPException(400, "Submission does not match this assessment.")
        test_counts = {"prompt": 0, "code": 6, "quiz": 1}
        if any(len(r.tests) != test_counts[r.question.split(":")[0]] for r in data.results):
            raise HTTPException(400, "Incomplete test results.")
        if any(e.question not in paper["questions"] for e in data.events):
            raise HTTPException(400, "Unknown event question.")
        key = digest(data.ticket)
        db.execute("""UPDATE attempts SET submitted=?,report=?,stage='To review'
            WHERE ticket=? AND assessment=? AND submitted IS NULL""",
                   (int(time.time()), data.model_dump_json(exclude={"ticket"}), key, str(assessment_id)))
        row = db.execute("SELECT report FROM attempts WHERE ticket=? AND assessment=?",
                         (key, str(assessment_id))).fetchone()
        if not row:
            raise HTTPException(404, "Unknown attempt.")
        return json.loads(row["report"])


@router.post("/review/{attempt_id}")
def review(attempt_id: int, data: Review, secret: Secret):
    with database() as db:
        updated = db.execute("""UPDATE attempts SET notes=?,stage=? WHERE id=? AND submitted IS NOT NULL
            AND assessment IN (SELECT id FROM assessments WHERE owner=?)""",
                             (data.notes, data.stage, attempt_id, digest(secret)))
        if not updated.rowcount:
            raise HTTPException(404, "Submission unavailable.")
    return {"ok": True}
