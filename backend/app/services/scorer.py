from app.models import (
    DimensionScore,
    FinishInterviewRequest,
    InterviewReport,
    KeyMoment,
    QuestionReview,
    TurnRecord,
)
from app.services.llm_client import generate_json

SCORING_SYSTEM_PROMPT = """You are an objective, encouraging interview coach writing an evidence-backed mock interview report.
Rules:
- Score ONLY Technical Depth (0-100) and Relevance to the Job (0-100). (Confidence & Body Language are already computed deterministically from audio/video telemetry.)
- Back every score with specific quoted moments from the candidate's answers and ONE concrete, actionable fix.
- Never invent things the candidate didn't say or things not in the resume.
- If no relevant answer exists (e.g., empty transcript), set measured=false and explain why instead of guessing.
Return strict JSON:
{
  "overall_summary": "2-3 crisp sentences grounded in the transcript",
  "technical_depth": {
    "score": 78,
    "measured": true,
    "unmeasured_reason": null,
    "evidence": ["Short exact quote + why it helped or hurt"],
    "one_fix": "One concrete actionable fix"
  },
  "relevance": {
    "score": 82,
    "measured": true,
    "unmeasured_reason": null,
    "evidence": ["Short exact quote + how well it matched role/question"],
    "one_fix": "One concrete actionable fix"
  },
  "question_reviews": [
    {
      "question_id": "q1",
      "tags": ["Clear structure", "Specific example"],
      "evidence_note": "1 crisp sentence citing what they said",
      "one_fix": "1 concrete improvement"
    }
  ]
}"""


def _clamp(val: float) -> int:
    return int(max(0, min(100, round(val))))


def _fmt_time(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def _compute_confidence(turns: list[TurnRecord]) -> DimensionScore:
    valid = [t for t in turns if t.speech_metrics.word_count >= 10 and t.speech_metrics.duration_sec >= 4]
    total_words = sum(t.speech_metrics.word_count for t in turns)
    total_sec = sum(t.speech_metrics.duration_sec for t in turns)

    if total_words < 20 or total_sec < 10 or not valid:
        return DimensionScore(
            label="Confidence",
            score=None,
            measured=False,
            unmeasured_reason="Not enough spoken audio (need at least 20 words and 10s of active speech) to reliably measure pace, fillers, or steadiness.",
            signals={"total_words": total_words, "active_speech_sec": round(total_sec, 1)},
            evidence=[],
            one_fix="Answer aloud in full sentences during your next run so delivery signals can be captured.",
        )

    avg_wpm = (total_words / total_sec) * 60.0
    total_fillers = sum(t.speech_metrics.filler_count for t in turns)
    filler_rate = (total_fillers / max(1, total_words)) * 100.0
    total_pauses = sum(t.speech_metrics.long_pauses for t in turns)
    cvs = [t.speech_metrics.volume_cv for t in valid if t.speech_metrics.volume_cv is not None]
    avg_cv = sum(cvs) / len(cvs) if cvs else None

    # Pace score (30%)
    if 120 <= avg_wpm <= 160:
        pace_score = 100
    elif avg_wpm < 120:
        pace_score = max(25, 100 - (120 - avg_wpm) * 1.4)
    else:
        pace_score = max(25, 100 - (avg_wpm - 160) * 1.3)

    # Filler score (30%)
    filler_score = max(20, 100 - max(0, filler_rate - 1.2) * 16)

    # Pause score (20%)
    pauses_per_turn = total_pauses / max(1, len(valid))
    pause_score = max(25, 100 - max(0, pauses_per_turn - 0.8) * 22)

    # Voice steadiness score (20%)
    if avg_cv is not None:
        if 0.20 <= avg_cv <= 0.55:
            steady_score = 100
        elif avg_cv < 0.20:
            steady_score = max(55, 100 - (0.20 - avg_cv) * 180)
        else:
            steady_score = max(45, 100 - (avg_cv - 0.55) * 110)
        final = pace_score * 0.30 + filler_score * 0.30 + pause_score * 0.20 + steady_score * 0.20
    else:
        final = (pace_score * 0.30 + filler_score * 0.30 + pause_score * 0.20) / 0.80

    worst_filler_turn = max(turns, key=lambda t: t.speech_metrics.filler_count)
    evidence: list[str] = [
        f"Overall pace averaged {round(avg_wpm)} WPM across {total_words} spoken words (target: 120–160 WPM)."
    ]
    if worst_filler_turn.speech_metrics.filler_count > 0:
        words_list = ", ".join(
            f"'{k}'×{v}" for k, v in list(worst_filler_turn.speech_metrics.filler_words.items())[:3]
        )
        evidence.append(
            f"{_fmt_time(worst_filler_turn.started_at_sec)} — {worst_filler_turn.speech_metrics.filler_count} filler word(s) ({words_list}) during {worst_filler_turn.category.replace('_', ' ')}."
        )
    if total_pauses > 0:
        longest = max(t.speech_metrics.longest_pause_sec for t in turns)
        evidence.append(f"Detected {total_pauses} pause(s) longer than 2.5s (longest: {longest:.1f}s).")

    if filler_rate > 3.0:
        one_fix = "Pause silently for one breath between ideas instead of bridging transitions with filler words like 'um' or 'like'."
    elif avg_wpm > 165:
        one_fix = "Add a short pause after each headline sentence to slow your pace toward 135–155 WPM."
    elif avg_wpm < 110:
        one_fix = "Start each answer with a crisp 1-sentence summary so your opening momentum lands faster."
    elif total_pauses >= 3:
        one_fix = "Use a quick 'First… Second…' outline mentally before speaking to reduce mid-sentence freezes."
    else:
        one_fix = "Keep your steady pace, and slightly vary vocal emphasis on key outcomes and metrics."

    return DimensionScore(
        label="Confidence",
        score=_clamp(final),
        measured=True,
        signals={
            "wpm": round(avg_wpm),
            "filler_count": total_fillers,
            "filler_rate_pct": round(filler_rate, 1),
            "long_pauses": total_pauses,
            "volume_cv": round(avg_cv, 2) if avg_cv is not None else None,
        },
        evidence=evidence[:3],
        one_fix=one_fix,
    )


def _compute_body_language(turns: list[TurnRecord]) -> DimensionScore:
    measured_turns = [t for t in turns if t.vision_metrics.measured]
    if not measured_turns:
        reasons = sorted({r for t in turns for r in t.vision_metrics.unmeasured_reasons if r})
        return DimensionScore(
            label="Body Language",
            score=None,
            measured=False,
            unmeasured_reason=reasons[0] if reasons else "Camera face tracking did not gather enough valid frames (check lighting, framing, or camera permission).",
            signals={},
            evidence=[],
            one_fix="Position your face centered in good front lighting so MediaPipe can track eye contact and posture locally.",
        )

    def avg(attr: str) -> float | None:
        vals = [getattr(t.vision_metrics, attr) for t in measured_turns if getattr(t.vision_metrics, attr) is not None]
        return (sum(vals) / len(vals)) if vals else None

    face_ratio = avg("face_detected_ratio")
    eye = avg("eye_contact_ratio")
    posture = avg("posture_upright_ratio")
    stability = avg("head_stability_score")
    framing = avg("framing_ok_ratio")
    total_fidget = sum(t.vision_metrics.fidget_events for t in measured_turns)

    if face_ratio is None or face_ratio < 0.20:
        return DimensionScore(
            label="Body Language",
            score=None,
            measured=False,
            unmeasured_reason="Face was visible in less than 20% of answer frames, so body-language signals were skipped rather than guessed.",
            signals={"face_detected_ratio": round(face_ratio or 0, 2)},
            evidence=[],
            one_fix="Sit centered facing your webcam with a light source in front of you rather than behind you.",
        )

    weighted_sum = 0.0
    total_w = 0.0
    if eye is not None:
        weighted_sum += min(100, eye * 118) * 0.35
        total_w += 0.35
    if posture is not None:
        weighted_sum += (posture * 100) * 0.25
        total_w += 0.25
    if stability is not None:
        weighted_sum += (stability * 100) * 0.15
        total_w += 0.15
    if framing is not None:
        weighted_sum += (framing * 100) * 0.15
        total_w += 0.15
    fidget_score = max(35, 100 - total_fidget * 8)
    weighted_sum += fidget_score * 0.10
    total_w += 0.10

    final = weighted_sum / max(0.01, total_w)

    evidence: list[str] = []
    if eye is not None:
        evidence.append(f"Estimated camera eye contact was ~{round(eye * 100)}% of tracked frames.")
    if framing is not None:
        evidence.append(f"Head framing stayed centered inside the safe zone {round(framing * 100)}% of the time.")
    if posture is not None:
        evidence.append(f"Shoulders stayed level/upright in ~{round(posture * 100)}% of visible posture frames.")
    else:
        evidence.append("Shoulders were out of frame, so posture was excluded from the calculation.")

    if eye is not None and eye < 0.60:
        one_fix = "Raise your camera closer to eye level and glance toward the lens when delivering your key takeaway."
    elif framing is not None and framing < 0.70:
        one_fix = "Back up slightly so your head and upper shoulders stay comfortably inside the top-center guide."
    elif posture is not None and posture < 0.70:
        one_fix = "Square both shoulders toward the camera and avoid leaning heavily on one side."
    else:
        one_fix = "Solid video presence — keep a small note near the webcam lens so your gaze stays natural."

    return DimensionScore(
        label="Body Language",
        score=_clamp(final),
        measured=True,
        signals={
            "face_visible_pct": round((face_ratio or 0) * 100),
            "eye_contact_pct": round(eye * 100) if eye is not None else None,
            "posture_pct": round(posture * 100) if posture is not None else None,
            "framing_pct": round(framing * 100) if framing is not None else None,
            "fidget_events": total_fidget,
        },
        evidence=evidence[:3],
        one_fix=one_fix,
    )


def _fallback_text_scores(req: FinishInterviewRequest) -> tuple[DimensionScore, DimensionScore, list[QuestionReview], str]:
    answered = [t for t in req.turns if len(t.answer_text.strip().split()) >= 5]
    if not answered:
        empty = DimensionScore(
            label="Technical Depth",
            score=None,
            measured=False,
            unmeasured_reason="No substantive spoken or typed answers were captured.",
            evidence=[],
            one_fix="Complete at least 2–3 spoken answers so technical depth and relevance can be evaluated.",
        )
        empty_rel = empty.model_copy(update={"label": "Relevance"})
        return empty, empty_rel, [], "Not enough answer text was recorded to generate full coaching scores."

    avg_len = sum(len(t.answer_text.split()) for t in answered) / len(answered)
    depth_base = min(84, max(48, 52 + avg_len * 0.42))
    rel_base = min(86, max(54, 60 + avg_len * 0.30))

    tech_turn = next((t for t in answered if t.category in {"technical", "resume_project"}), answered[0])
    snippet = tech_turn.answer_text.strip()[:110]

    tech_dim = DimensionScore(
        label="Technical Depth",
        score=_clamp(depth_base),
        measured=True,
        signals={"answers_evaluated": len(answered), "avg_words_per_answer": round(avg_len)},
        evidence=[
            f"{_fmt_time(tech_turn.started_at_sec)} — \"{snippet}{'...' if len(tech_turn.answer_text) > 110 else ''}\"",
            "Offline heuristic estimate used because no LLM API key was configured in backend/.env.",
        ],
        one_fix="Add one concrete trade-off, metric, or debugging step to every technical answer.",
    )
    rel_dim = DimensionScore(
        label="Relevance",
        score=_clamp(rel_base),
        measured=True,
        signals={"role": req.config.role, "answers_evaluated": len(answered)},
        evidence=[f"Completed {len(answered)} answer(s) tailored toward {req.config.role}."],
        one_fix="Open every answer with a direct 1-sentence link back to what the question asked.",
    )

    reviews: list[QuestionReview] = []
    for t in req.turns:
        words = len(t.answer_text.split())
        tags = ["Answered"]
        if words >= 45:
            tags.append("Detailed")
        elif words < 15:
            tags.append("Brief")
        if t.speech_metrics.filler_count == 0 and words >= 10:
            tags.append("Clean delivery")
        elif t.speech_metrics.filler_count >= 3:
            tags.append("Watch fillers")
        reviews.append(
            QuestionReview(
                question_id=t.question_id,
                question_text=t.question_text,
                timestamp_sec=t.started_at_sec,
                answer_snippet=(t.answer_text.strip()[:180] or "(No answer captured)"),
                tags=tags,
                evidence_note=f"Captured {words} words over {t.speech_metrics.duration_sec:.0f}s.",
                one_fix="Tighten your opening line and finish with a concrete outcome or lesson learned.",
            )
        )

    summary = (
        f"You completed {len(answered)} answer(s) for the {req.config.role} ({req.config.difficulty}) practice session. "
        "Add a free GEMINI_API_KEY in backend/.env to unlock deep LLM rubric grading of technical accuracy and role relevance."
    )
    return tech_dim, rel_dim, reviews, summary


async def build_report(req: FinishInterviewRequest) -> InterviewReport:
    confidence = _compute_confidence(req.turns)
    body_language = _compute_body_language(req.turns)

    key_moments: list[KeyMoment] = []
    seen_q: set[str] = set()
    label_map = {
        "intro": "Introduction",
        "resume_project": "Resume Project",
        "technical": "Technical Depth",
        "behavioral": "Behavioral",
        "closing": "Q&A Closing",
    }
    for t in req.turns:
        if t.question_id in seen_q:
            continue
        seen_q.add(t.question_id)
        key_moments.append(
            KeyMoment(
                timestamp_sec=t.started_at_sec,
                label=label_map.get(t.category, t.category.title()),
                question_id=t.question_id,
                category=t.category,
            )
        )

    transcript_payload = [
        {
            "question_id": t.question_id,
            "time": _fmt_time(t.started_at_sec),
            "category": t.category,
            "question": t.question_text,
            "answer": t.answer_text[:1000],
            "filler_count": t.speech_metrics.filler_count,
            "wpm": t.speech_metrics.wpm,
        }
        for t in req.turns
    ]
    user_prompt = (
        f"Target Role: {req.config.role} ({req.config.difficulty})\n"
        f"Job Description: {req.config.job_description[:2000] or 'Not provided'}\n"
        f"Resume Skills: {', '.join(req.resume.skills) or 'None'}\n"
        f"Resume Projects: {[p.name for p in req.resume.projects]}\n"
        f"Transcript:\n{transcript_payload}"
    )

    parsed, provider, error = await generate_json(SCORING_SYSTEM_PROMPT, user_prompt)
    demo_mode = False
    notice: str | None = None

    if parsed and isinstance(parsed, dict) and parsed.get("technical_depth"):
        td_raw = parsed["technical_depth"]
        rl_raw = parsed.get("relevance", {})
        tech_dim = DimensionScore(
            label="Technical Depth",
            score=_clamp(td_raw["score"]) if td_raw.get("measured", True) and td_raw.get("score") is not None else None,
            measured=bool(td_raw.get("measured", True)),
            unmeasured_reason=td_raw.get("unmeasured_reason"),
            signals={"difficulty": req.config.difficulty, "turns_reviewed": len(req.turns)},
            evidence=[str(e) for e in td_raw.get("evidence", [])][:3],
            one_fix=str(td_raw.get("one_fix", "Include one specific trade-off or example.")),
        )
        rel_dim = DimensionScore(
            label="Relevance",
            score=_clamp(rl_raw["score"]) if rl_raw.get("measured", True) and rl_raw.get("score") is not None else None,
            measured=bool(rl_raw.get("measured", True)),
            unmeasured_reason=rl_raw.get("unmeasured_reason"),
            signals={"role": req.config.role},
            evidence=[str(e) for e in rl_raw.get("evidence", [])][:3],
            one_fix=str(rl_raw.get("one_fix", "Connect each example directly back to the role requirements.")),
        )
        review_by_qid = {
            str(r.get("question_id")): r for r in parsed.get("question_reviews", []) if isinstance(r, dict)
        }
        reviews: list[QuestionReview] = []
        for t in req.turns:
            r = review_by_qid.get(t.question_id, {})
            reviews.append(
                QuestionReview(
                    question_id=t.question_id,
                    question_text=t.question_text,
                    timestamp_sec=t.started_at_sec,
                    answer_snippet=(t.answer_text.strip()[:180] or "(No answer captured)"),
                    tags=[str(tag) for tag in r.get("tags", ["Reviewed"])][:3],
                    evidence_note=str(r.get("evidence_note", f"Answered in {t.speech_metrics.duration_sec:.0f}s.")),
                    one_fix=str(r.get("one_fix", "Close with a crisp takeaway or measurable result.")),
                )
            )
        summary = str(parsed.get("overall_summary", "Interview completed. Review each dimension below for concrete fixes."))
    else:
        tech_dim, rel_dim, reviews, summary = _fallback_text_scores(req)
        demo_mode = True
        notice = error

    dims = {
        "confidence": confidence,
        "technical_depth": tech_dim,
        "body_language": body_language,
        "relevance": rel_dim,
    }
    scored_vals = [d.score for d in dims.values() if d.measured and d.score is not None]
    overall = _clamp(sum(scored_vals) / len(scored_vals)) if scored_vals else None

    return InterviewReport(
        session_id=req.session_id,
        provider=provider,
        demo_mode=demo_mode,
        notice=notice,
        role=req.config.role,
        difficulty=req.config.difficulty,
        length_minutes=req.config.length_minutes,
        total_duration_sec=req.total_duration_sec,
        overall_score=overall,
        overall_summary=summary,
        dimensions=dims,
        key_moments=key_moments,
        question_reviews=reviews,
    )
