"""Standard-library unittest suite for InterviewMate FastAPI backend.

Runs cleanly with zero API keys and zero extra test packages:
    python -m unittest discover -s backend/tests -v
"""

from __future__ import annotations

import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


class InterviewMateApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app, base_url="http://localhost", client=("127.0.0.1", 51000))

    def test_health_and_security_headers(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(res.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(res.headers.get("x-frame-options"), "DENY")
        self.assertIn("strict-origin-when-cross-origin", res.headers.get("referrer-policy", ""))
        self.assertIn("camera=(self)", res.headers.get("permissions-policy", ""))

    def test_byok_isolation_and_secret_masking(self) -> None:
        secret = "USER_TEST_SECRET_8421"
        r_user_a = self.client.get("/api/settings/keys", headers={"X-Gemini-Api-Key": secret})
        self.assertEqual(r_user_a.status_code, 200)
        self.assertNotIn(secret, r_user_a.text)
        gem = r_user_a.json()["providers"]["gemini"]
        self.assertTrue(gem["configured"])
        self.assertEqual(gem["source"], "browser_session")
        self.assertEqual(gem["hint"], "••••8421")

        # Next request with no header must NEVER inherit User A's key
        r_user_b = self.client.get("/api/settings/keys")
        self.assertEqual(r_user_b.status_code, 200)
        self.assertFalse(r_user_b.json()["providers"]["gemini"]["configured"])

        # Health endpoint honors per-request BYOK header
        r_health_a = self.client.get("/api/health", headers={"X-Groq-Api-Key": "GROQ_TEST_9999"})
        self.assertIn("groq", r_health_a.json()["llm_providers"])
        self.assertTrue(r_health_a.json()["stt_fallback_enabled"])

    def test_cors_preflight_allows_byok_headers(self) -> None:
        for origin in (
            "https://interview-matee.vercel.app",
            "https://interview-mate-git-main-demo.vercel.app",
        ):
            res = self.client.options(
                "/api/settings/keys",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "X-Gemini-Api-Key",
                },
            )
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.headers.get("access-control-allow-origin"), origin)
            allowed = res.headers.get("access-control-allow-headers", "")
            self.assertIn("X-Gemini-Api-Key", allowed)

    def test_resume_only_validation_guard(self) -> None:
        res = self.client.post(
            "/api/interview/start",
            json={
                "config": {
                    "role": "Frontend Developer",
                    "length_minutes": 5,
                    "difficulty": "mid",
                    "focus": "balanced",
                    "resume_only": True,
                },
                "resume": {"raw_text": "Too short", "char_count": 9},
            },
        )
        self.assertEqual(res.status_code, 400)

    def test_start_and_zero_base_finish_scoring(self) -> None:
        sample_resume = (
            "Built a React analytics dashboard with Vite, Tailwind, and Redis caching "
            "serving 500 daily active users and reducing latency by 42 percent."
        )
        started = self.client.post(
            "/api/interview/start",
            json={
                "config": {
                    "role": "Frontend Developer",
                    "length_minutes": 5,
                    "difficulty": "mid",
                    "focus": "balanced",
                    "resume_only": True,
                },
                "resume": {
                    "raw_text": sample_resume,
                    "char_count": len(sample_resume),
                    "skills": ["React", "Vite", "Redis"],
                    "projects": [{"name": "Analytics Dashboard", "summary": sample_resume}],
                    "experience_lines": [],
                },
            },
        )
        self.assertEqual(started.status_code, 200, started.text)
        payload = started.json()
        self.assertGreaterEqual(len(payload["questions"]), 3)

        q0 = payload["questions"][0]
        finished = self.client.post(
            "/api/interview/finish",
            json={
                "session_id": payload["session_id"],
                "config": {
                    "role": "Frontend Developer",
                    "length_minutes": 5,
                    "difficulty": "mid",
                    "focus": "balanced",
                },
                "resume": {"raw_text": sample_resume, "char_count": len(sample_resume)},
                "turns": [
                    {
                        "turn_id": "t1",
                        "question_id": q0["id"],
                        "category": q0["category"],
                        "is_followup": False,
                        "question_text": q0["text"],
                        "answer_text": "I built a React analytics dashboard with Vite and Redis caching.",
                        "started_at_sec": 1,
                        "ended_at_sec": 16,
                        "expected_keywords": q0.get("expected_keywords", []),
                        "speech_metrics": {
                            "duration_sec": 15,
                            "word_count": 11,
                            "wpm": 135,
                            "filler_count": 0,
                            "filler_rate_pct": 0,
                            "long_pauses": 0,
                            "longest_pause_sec": 0.4,
                            "voice_steadiness_cv": 0.24,
                            "active_speech_sec": 5.0,
                        },
                        "vision_metrics": {
                            "measured": True,
                            "face_detected_ratio": 0.92,
                            "eye_contact_ratio": 0.80,
                            "posture_upright_ratio": 0.85,
                            "head_stability_score": 0.82,
                            "fidget_shifts": 1,
                            "framing_ok_ratio": 0.90,
                        },
                    }
                ],
                "total_duration_sec": 22,
                "integrity_events": [],
            },
        )
        self.assertEqual(finished.status_code, 200, finished.text)
        report = finished.json()
        self.assertIn("overall_score", report)
        self.assertIn("technical_depth", report["dimensions"])
        self.assertIn("integrity_summary", report)

    def test_personal_keys_only_on_local_requests(self):
        headers = {"X-Gemini-Api-Key": "LOCAL_ONLY_EXAMPLE"}
        endpoint = "/api/settings/keys"
        self.assertEqual(self.client.get(endpoint, headers={**headers, "Origin": "https://example.org"}).status_code, 403)
        remote = TestClient(app, base_url="http://localhost", client=("192.0.2.1", 50000))
        self.assertEqual(remote.get(endpoint, headers=headers).status_code, 403)
        self.assertEqual(self.client.post(endpoint, json={}).status_code, 405)

    def test_bank_mode_disables_configured_keys(self):
        from unittest.mock import patch
        from app.config import settings
        with patch.object(settings, "GEMINI_API_KEY", "SERVER_EXAMPLE"):
            result = self.client.get("/api/health", headers={"X-Practice-Mode": "bank"})
            self.assertEqual(result.json()["llm_providers"], [])
            self.assertFalse(result.json()["stt_fallback_enabled"])
            self.assertIn("gemini", self.client.get("/api/health").json()["llm_providers"])

    def test_bank_and_job_appear_in_both_plans(self):
        for company in ("TCS", "Cognizant"):
            data = {
                "config": {"role": "Engineer", "company": company, "length_minutes": 5,
                           "job_description": "Maintain SQL reports for retail clients"},
                "resume": {"raw_text": "Built a SQL reporting system with scheduled exports for the retail analytics team." * 2,
                           "skills": ["SQL"]},
            }
            for endpoint in ("preview", "start"):
                result = self.client.post("/api/interview/" + endpoint, json=data)
                self.assertEqual(result.status_code, 200, result.text)
                items = result.json()["questions"]
                self.assertEqual(len(items), 4)
                self.assertIn("retail clients", items[1]["text"])
                self.assertIn(company, items[2]["source_evidence"])

    def test_turn_routing_defers_feedback_to_final_report(self):
        question = {"id": "q1", "category": "technical", "order": 1,
                    "text": "Explain a SQL join", "source_evidence": "job", "expected_keywords": ["join", "sql"]}
        turn = {"question_id": "q1", "turn_id": "t1", "question_text": question["text"],
                "expected_keywords": ["join", "sql"], "answer_text": "I use a SQL inner join because it returns matching rows from both tables."}
        base = {"session_id": "session", "config": {"role": "Engineer"}, "resume": {}}
        decision = self.client.post("/api/interview/turn", json={
            **base, "plan": [question], "current_question_index": 0,
            "history": [turn], "latest_answer": turn["answer_text"]})
        self.assertIsNone(decision.json().get("coaching"))
        self.assertEqual(decision.json()["action"], "finish")
        followup = {**turn, "turn_id": "t2", "is_followup": True, "answer_text": ""}
        payload = {**base, "turns": [turn, followup]}
        report = self.client.post("/api/interview/finish", json=payload).json()
        self.assertGreater(report["question_reviews"][0]["score"], report["question_reviews"][1]["score"])
        turn["speech_metrics"] = {"duration_sec": 60, "measured": True, "word_count": 160, "wpm": 160}
        turn["vision_metrics"] = {"measured": True, "eye_contact_ratio": 0.1, "face_detected_ratio": 0.9}
        payload["integrity_events"] = [{"type": "multiple_faces", "detail": "review"}]
        other = self.client.post("/api/interview/finish", json=payload).json()
        self.assertEqual(report["overall_score"], other["overall_score"])
        self.assertEqual(other["integrity_summary"]["total_violations"], 1)

    def test_provider_review_preserves_followups_and_recovers_from_invalid_data(self):
        from unittest.mock import AsyncMock, patch
        turns = [{"turn_id": f"t{i}", "question_id": "q1", "question_text": "Explain a join",
                  "answer_text": "An inner join selects matching rows from two tables.", "is_followup": i == 2}
                 for i in (1, 2)]
        payload = {"session_id": "s", "config": {"role": "Engineer"}, "resume": {}, "turns": turns}
        data = {"technical_depth": {"score": 80}, "relevance": {"score": 60},
                "question_reviews": [{"question_id": "t2", "score": 63}, {"question_id": "t1", "score": 82}]}
        with patch("app.services.scorer.generate_json", new=AsyncMock(return_value=(data, "mock", None))):
            report = self.client.post("/api/interview/finish", json=payload).json()
            self.assertFalse(report["demo_mode"])
            self.assertEqual(report["overall_score"], 71)
            self.assertEqual([r["score"] for r in report["question_reviews"]], [82, 63])
            data["technical_depth"]["score"] = "bad"
            self.assertTrue(self.client.post("/api/interview/finish", json=payload).json()["demo_mode"])

    def test_llm_cooldown_fast_fallback(self) -> None:
        import asyncio
        from unittest.mock import AsyncMock, patch
        from app.config import request_byok_keys
        from app.services import llm_client

        llm_client._COOLDOWN_UNTIL.clear()
        token = request_byok_keys.set({"gemini": "BAD_KEY_1234", "groq": "GOOD_KEY_5678"})
        try:
            with (
                patch.object(
                    llm_client,
                    "_call_gemini",
                    new=AsyncMock(side_effect=RuntimeError("429 quota exceeded")),
                ) as mock_gem,
                patch.object(
                    llm_client,
                    "_call_openai_compat",
                    new=AsyncMock(return_value='{"ok": true}'),
                ) as mock_groq,
            ):
                # First call hits gemini (fails 429 -> cooldown) then falls back to groq
                parsed1, prov1, _ = asyncio.run(llm_client.generate_json("sys", "usr"))
                self.assertEqual(parsed1, {"ok": True})
                self.assertEqual(prov1, "groq")
                self.assertEqual(mock_gem.call_count, 1)

                # Second call skips cooling gemini and goes straight to groq!
                parsed2, prov2, _ = asyncio.run(llm_client.generate_json("sys", "usr"))
                self.assertEqual(parsed2, {"ok": True})
                self.assertEqual(prov2, "groq")
                self.assertEqual(mock_gem.call_count, 1)
                self.assertEqual(mock_groq.call_count, 2)
        finally:
            request_byok_keys.reset(token)
            llm_client._COOLDOWN_UNTIL.clear()


if __name__ == "__main__":
    unittest.main()
