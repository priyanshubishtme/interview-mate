"""Exercise the owner and candidate flows against a disposable SQLite database."""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app


class AssessmentTests(unittest.TestCase):
    def test_shared_attempt_and_private_review(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, ASSESSMENT_DB=str(Path(directory) / "test.sqlite3")
        ), TestClient(app) as client:
            base = "/api/assessments"
            owner = {"X-Workspace": str(uuid4())}
            other = {"X-Workspace": str(uuid4())}
            spec = dict(id=str(uuid4()), name="Practice", role="Developer", minutes=15,
                        assistant=False, questions=["quiz:0", "code:pair-sum"])
            link = base + "/" + spec["id"]
            for _ in range(2):
                self.assertEqual(client.post(base, headers=owner, json=spec).json(), spec)
            self.assertEqual(client.get(link).json(), spec)
            self.assertEqual(client.get(base).status_code, 422)
            candidate = dict(ticket=str(uuid4()), name="Tester", email="demo@example.org")
            for _ in range(2):
                self.assertEqual(client.post(link + "/start", json=candidate).status_code, 200)
            attempt, = client.get(base, headers=owner).json()["attempts"]
            self.assertEqual(attempt["stage"], "In progress")
            self.assertNotIn("ticket", attempt)
            body = dict(ticket=candidate["ticket"], events=[], results=[
                dict(question="quiz:0", answer="A", tests=[False], seconds=5),
                dict(question="code:pair-sum", answer="", tests=[False] * 6, seconds=5),
            ])
            submit = link + "/submit"
            self.assertEqual(client.post(submit, json={**body, "ticket": str(uuid4())}).status_code, 404)
            self.assertEqual(client.post(submit, json={**body, "results": body["results"][:1]}).status_code, 400)
            submitted = client.post(submit, json=body)
            self.assertEqual(submitted.status_code, 200)
            body["results"][0]["tests"] = [True]
            self.assertEqual(client.post(submit, json=body).json(), submitted.json())
            review = base + "/review/" + str(attempt["id"])
            decision = {"notes": "Review needed", "stage": "To review"}
            self.assertEqual(client.post(review, headers=other, json=decision).status_code, 404)
            self.assertEqual(client.post(review, headers=owner, json=decision).status_code, 200)
            self.assertEqual(client.get(base, headers=other).json(), {"papers": [], "attempts": []})
            self.assertEqual(client.get(base, headers=owner).json()["attempts"][0]["notes"], decision["notes"])
            client.post(link + "/remove", headers=owner)
            self.assertEqual(client.get(link).status_code, 404)
            self.assertEqual(client.get(base, headers=owner).json()["attempts"], [])
