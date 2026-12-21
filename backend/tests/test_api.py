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
        self.client = TestClient(app)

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
