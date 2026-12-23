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
        self.assertEqual(gem["hint"], "••••")

        # Next request with no header must NEVER inherit User A's key
        r_user_b = self.client.get("/api/settings/keys")
        self.assertEqual(r_user_b.status_code, 200)
        self.assertFalse(r_user_b.json()["providers"]["gemini"]["configured"])

        # Health endpoint honors per-request BYOK header
        r_health_a = self.client.get("/api/health", headers={"X-Groq-Api-Key": "GROQ_TEST_9999"})
        self.assertEqual(r_health_a.status_code, 403)
        self.assertEqual(r_user_a.headers["cache-control"], "no-store")
        for path in ("/api/interview/banks", "/api/tts", "/api/resume/parse"):
            res = self.client.get(path, headers={"X-Gemini-Api-Key": secret})
            self.assertEqual(res.status_code, 403)
            self.assertNotIn(secret, res.text)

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

    def test_docx_to_four_turn_report(self):
        from io import BytesIO
        from docx import Document
        doc = Document()
        doc.add_paragraph("Sample Candidate")
        doc.add_paragraph("Skills: Python, SQL, FastAPI")
        doc.add_paragraph("Projects")
        doc.add_paragraph("DataDesk | Built a dashboard in Python and SQL for reporting on retail orders. Cached repeated queries.")
        buf = BytesIO()
        doc.save(buf)
        headers = {"X-Practice-Mode": "bank"}
        uploaded = self.client.post("/api/resume/parse", files={"file": ("sample.docx", buf.getvalue())})
        self.assertEqual(uploaded.status_code, 200)
        resume = uploaded.json()
        self.assertGreater(resume["char_count"], 80)
        inputs = {"config": {"role": "Full-Stack Engineer", "length_minutes": 5,
                             "company": "TCS", "job_description": "Build SQL dashboards in Python."},
                  "resume": resume}
        def send(action, **extra):
            result = self.client.post("/api/interview/" + action, headers=headers, json={**inputs, **extra})
            self.assertEqual(result.status_code, 200, result.text)
            return result.json()
        self.assertEqual(len(send("preview")["questions"]), 4)
        session = send("start")
        inputs["session_id"] = session["session_id"]
        history = []
        examples = ["I built DataDesk using Python and SQL. I owned the API for reporting.",
                    "I used a SQL join because each customer could have several orders.",
                    "I would test edge cases, including missing data and duplicate records.",
                    "What would success look like in the first three months?"]
        for i, q in enumerate(session["questions"]):
            history.append({"turn_id": f"t{i}", "question_id": q["id"], "question_text": q["text"],
                            "expected_keywords": q["expected_keywords"], "answer_text": examples[i],
                            "category": q["category"], "ideal_answer_hint": q["ideal_answer_hint"]})
            decision = send("turn", plan=session["questions"], current_question_index=i,
                            followups_used_on_current=1, history=history, latest_answer=examples[i])
            self.assertIsNone(decision.get("coaching"))
        report = send("finish", turns=history)
        self.assertIsNotNone(report["overall_score"])
        self.assertEqual([r["answer_snippet"] for r in report["question_reviews"]], examples)

    def test_progress_threshold_and_visibility_events(self):
        headers = {"X-Practice-Mode": "bank"}
        payload = {"session_id": "practice", "config": {"role": "Engineer"}, "resume": {},
                   "integrity_events": [{"type": t, "time_sec": 3, "detail": t}
                                        for t in ("window_blur", "tab_hidden", "possible_phone", "multiple_faces")],
                   "turns": []}
        for n in range(3):
            report = self.client.post("/api/interview/finish", json=payload, headers=headers).json()
            self.assertEqual(report["overall_score"] is None, n < 2)
            self.assertEqual(report["integrity_summary"]["tab_switches"], 1)
            self.assertEqual(len(report["integrity_events"]), 4)
            self.assertEqual(len(report["question_reviews"]), n)
            payload["turns"].append({"turn_id":str(n), "question_id":str(n),
                "question_text":"Explain your query", "expected_keywords":["sql", "join"],
                "answer_text":"I used a SQL left join because customers without any orders must be included."})

    def test_planning_modes_and_followup_preference(self):
        from app.models import InterviewConfig, ResumeProfile
        from app.services.company import tailor
        from app.services.question_gen import _fallback_questions
        for minutes, count in [(5, 4), (10, 6), (20, 9), (30, 12), (40, 15)]:
            for focus in ("balanced", "hr", "communication", "technical", "behavioral", "project_deep_dive"):
                config = {"role": "Developer", "resume_only": False, "length_minutes": minutes,
                          "focus": focus, "skill": "Python", "followups": False}
                settings = InterviewConfig(**config)
                resume = ResumeProfile()
                plans = []
                for live in (False, True):
                    items, _ = _fallback_questions(settings, resume, live=live)
                    plans.append([q.model_dump() for q in tailor(items, settings, resume, live)])
                self.assertTrue({q["text"] for q in plans[0]}.isdisjoint(q["text"] for q in plans[1]))
                for plan in plans:
                    self.assertEqual(len(set(q["text"] for q in plan)), count)
                    self.assertTrue(all(q["max_followups"] == 0 for q in plan))
                    self.assertEqual(plan[1]["source_evidence"], "Python")
                    if focus in ("hr", "communication"):
                        self.assertIn(focus, [q["source_evidence"] for q in plan])

    def test_study_sheet_and_live_questions_are_distinct(self):
        for minutes, count in [(5, 4), (10, 6), (20, 9), (30, 12), (40, 15)]:
            for focus in ("balanced", "hr", "communication"):
                config = {"role": "Full-Stack Engineer", "focus": focus, "length_minutes": minutes}
                if focus != "balanced":
                    config.update(company="TCS", skill="Python", job_description="Develop Python APIs")
                payload = {"config": config, "resume": {
                    "raw_text": "Built reports in Python and SQL. Developed a Python service to automate customer onboarding.",
                    "skills": ["Python", "SQL"]}}
                plans = []
                for endpoint in ("preview", "start"):
                    response = self.client.post("/api/interview/" + endpoint, json=payload,
                                                headers={"X-Practice-Mode": "bank"})
                    self.assertEqual(response.status_code, 200, response.text)
                    questions = response.json()["questions"]
                    self.assertEqual([q["order"] for q in questions], list(range(1, count + 1)))
                    if focus != "balanced":
                        self.assertTrue(any("TCS" in q["source_evidence"] for q in questions))
                        self.assertTrue(any(focus == q["source_evidence"] for q in questions))
                        self.assertIn("Python", questions[1]["text"])
                    plans.append({q["text"] for q in questions})
                self.assertTrue(plans[0].isdisjoint(plans[1]), plans[0] & plans[1])

    def test_keyword_lists_and_language_boundaries(self):
        from app.services.scorer import _keyword_matched
        self.assertFalse(_keyword_matched("java", "javascript", {"javascript"}))
        config = {"role": "Engineer"}
        turns = [{"turn_id": str(i), "question_id": str(i), "question_text": "Explain a join",
                  "expected_keywords": ["sql", "join", "left", "null", "SQL"],
                  "answer_text": "sql join left null"} for i in range(2)]
        response = self.client.post("/api/interview/finish",
            json={"session_id": "s", "config": config, "resume": {}, "turns": turns},
            headers={"X-Practice-Mode": "bank"}).json()
        self.assertIsNone(response["overall_score"])
        self.assertEqual(len(response["question_reviews"][0]["expected_keywords"]), 4)

    def test_company_workbooks(self):
        banks = self.client.get("/api/interview/banks").json()
        questions = [q for rows in banks.values() for q, _, _ in rows]
        self.assertGreaterEqual(len(questions), 124)
        self.assertEqual(len(set(questions)), len(questions))
        for rows in banks.values():
            self.assertGreaterEqual(sum("Example:" in q for q, _, _ in rows), 3)
            self.assertTrue(all(q and a and keywords for q,a,keywords in rows))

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
        self.assertIsNone(report["overall_score"])
        self.assertIn("Too few", report["overall_summary"])
        self.assertFalse(any(d["measured"] for d in report["dimensions"].values()))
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
