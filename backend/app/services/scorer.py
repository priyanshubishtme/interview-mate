import re
from app.models import (
    DimensionScore,
    FinishInterviewRequest,
    InterviewReport,
    KeyMoment,
    QuestionReview,
    TurnRecord,
)
from app.services.llm_client import generate_json

SCORING_SYSTEM_PROMPT = """You are a strict, fair, honest senior technical interviewer writing an evidence-backed coaching report.
CRITICAL CORRECTNESS RULES:
- Grade Technical Depth (0-100) and Relevance (0-100) strictly on WHAT the candidate actually said vs WHAT the question asked.
- If the candidate gave a wrong, nonsensical, off-topic, evasive, or "I don't know" answer, you MUST score that dimension LOW (10–35/100) and explicitly state WHY it was wrong or off-topic. NEVER award high charity marks just because they spoke long sentences.
- For every question, assign correctness_verdict: "Correct" | "Partially Correct" | "Off-topic / Incorrect".
- For every fix, write a specific, actionable rewrite ("Next time, explain X and mention Y...") — never vague generic clichés.
- Confidence & Body Language are already calculated deterministically from audio/video telemetry; do not re-score them.
Return strict JSON:
{
  "overall_summary": "2-3 crisp sentences summarizing factual accuracy, delivery, and readiness",
  "technical_depth": {
    "score": 78,
    "measured": true,
    "unmeasured_reason": null,
    "why_it_mattered": "1 crisp sentence explaining what this score reflects",
    "evidence": ["Short exact quote + factual evaluation"],
    "one_fix": "Specific technical improvement tailored to what was missing"
  },
  "relevance": {
    "score": 82,
    "measured": true,
    "unmeasured_reason": null,
    "why_it_mattered": "1 crisp sentence explaining role/question alignment",
    "evidence": ["Short exact quote + how directly it answered the prompt"],
    "one_fix": "Specific alignment rewrite tailored to their answers"
  },
  "question_reviews": [
    {
      "question_id": "q1",
      "correctness_verdict": "Correct" | "Partially Correct" | "Off-topic / Incorrect",
      "tags": ["Accurate", "Clear structure"],
      "evidence_note": "1-2 sentences analyzing what was factually right, vague, or incorrect in their answer",
      "one_fix": "Exact example of what a stronger answer would include for THIS question"
    }
  ]
}"""

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "you", "your", "are", "was", "were",
    "have", "has", "had", "what", "how", "why", "when", "where", "which", "who", "could",
    "would", "should", "walk", "tell", "about", "into", "more", "some", "there", "their",
    "they", "them", "just", "like", "then", "than", "also", "very", "here", "really",
    "actually", "basically", "thing", "things", "something", "anything", "nothing",
    "did", "does", "done", "join", "thanks", "sharing", "looking", "start", "started",
    "glad", "draws", "through", "today", "role", "second", "first", "project", "projects",
    "question", "answer", "approach", "choose", "chose", "explain", "background", "using",
    "toughest", "list", "work", "can", "will", "been",
}

REASONING_MARKERS = {
    "because", "since", "therefore", "trade-off", "tradeoff", "instead", "latency",
    "cache", "caching", "database", "query", "index", "async", "state", "component",
    "api", "endpoint", "error", "debug", "log", "test", "pytest", "jest", "scale",
    "performance", "memory", "timeout", "retry", "security", "validation", "schema",
    "user", "impact", "metric", "percent", "reduced", "improved", "built", "fixed",
    "designed", "handled", "measured", "learned", "feedback", "deadline", "team",
}

NON_ANSWER_PHRASES = (
    "i don't know", "i do not know", "no idea", "not sure", "skip", "pass",
    "blah", "random", "testing", "test one two", "hello world", "nothing",
)


def _clamp(val: float) -> int:
    return int(max(0, min(100, round(val))))


def _fmt_time(sec: float) -> str:
    s = max(0, int(round(sec)))
    return f"{s // 60:02d}:{s % 60:02d}"


def _anchor_label(score: int | None, measured: bool) -> str:
    if not measured or score is None:
        return "Not measured"
    if score >= 82:
        return "Strong"
    if score >= 65:
        return "Solid"
    if score >= 45:
        return "Developing"
    return "Needs Focus"


def _keywords(text: str) -> set[str]:
    words = re.findall(r"[a-zA-Z0-9\+\.#]{3,}", text.lower())
    return {w for w in words if w not in STOPWORDS}


def _evaluate_turn_strictly(turn: TurnRecord, req: FinishInterviewRequest) -> dict:
    ans = turn.answer_text.strip()
    ans_low = ans.lower()
    ans_words = ans.split()
    word_count = len(ans_words)

    q_kw = _keywords(turn.question_text)
    role_kw = _keywords(req.config.role + " " + req.config.job_description)
    resume_kw = _keywords(" ".join(req.resume.skills) + " " + " ".join(p.name + " " + p.summary for p in req.resume.projects))
    ans_kw = _keywords(ans)

    # Check if candidate explicitly punted / gave nonsense
    is_non_answer = any(p in ans_low for p in NON_ANSWER_PHRASES) and word_count < 24
    q_overlap = len(ans_kw & q_kw)
    domain_overlap = len(ans_kw & (role_kw | resume_kw | REASONING_MARKERS))
    reasoning_hits = len(ans_kw & REASONING_MARKERS)
    has_numbers_or_metrics = bool(re.search(r"\b\d+(%|ms|s|x|k|mb)?\b", ans_low))

    if word_count < 4 or is_non_answer:
        return {
            "depth": 14,
            "relevance": 12,
            "verdict": "Off-topic / Incorrect",
            "tags": ["Incomplete / Non-answer"],
            "note": f"Answered \"{ans[:90]}\" without addressing the core concepts asked in the question.",
            "fix": f"Even if unsure, walk through how you would approach {turn.question_text[:70].rstrip('?')} step by step instead of skipping.",
        }

    # Completely off-topic rambling check (zero question overlap AND zero technical/role grounding)
    if q_overlap == 0 and domain_overlap == 0:
        return {
            "depth": 18,
            "relevance": 16,
            "verdict": "Off-topic / Incorrect",
            "tags": ["Off-topic", "No technical detail"],
            "note": f"Your answer (\"{ans[:85]}...\") did not reference concepts from the question, your resume, or the {req.config.role} role.",
            "fix": f"Directly answer what was asked ({', '.join(sorted(q_kw)[:4]) or 'core problem'}) and back it up with a concrete tool, step, or example from your work.",
        }

    # Partial / shallow answer check
    depth = (
        36
        + min(28, reasoning_hits * 7)
        + min(22, domain_overlap * 4)
        + (12 if has_numbers_or_metrics else 0)
        + (8 if word_count >= 22 else 0)
    )
    eff_q_overlap = q_overlap + (1 if (turn.category == "intro" or "background" in turn.question_text.lower()) and domain_overlap >= 3 else 0)
    relevance = (
        38
        + min(28, eff_q_overlap * 10)
        + min(26, domain_overlap * 5)
        + (10 if word_count >= 18 else 0)
    )

    depth = _clamp(depth)
    relevance = _clamp(relevance)

    if depth >= 70 and relevance >= 70:
        verdict = "Correct"
        tags = ["On-topic", "Concrete reasoning"]
        matched_terms = sorted(ans_kw & (q_kw | role_kw | resume_kw | REASONING_MARKERS))[:4]
        note = f"Grounded answer referencing relevant concepts ({', '.join(matched_terms)})."
        fix = (
            "Quantify the measurable outcome (e.g., latency %, error reduction, or test coverage) to elevate this from solid to standout."
            if not has_numbers_or_metrics
            else "Strong structure — briefly mention one alternative approach you considered and rejected."
        )
    elif depth >= 45 or relevance >= 48:
        verdict = "Partially Correct"
        tags = ["Partially on-topic", "Needs deeper detail"]
        missing = sorted(q_kw - ans_kw)[:3]
        note = (
            f"Touched on the topic with {word_count} words, but missed concrete mechanisms or trade-offs"
            + (f" around {', '.join(missing)}." if missing else ".")
        )
        fix = f"Explain HOW it works under the hood and WHY you chose that approach (mentioning failure modes or trade-offs)."
    else:
        verdict = "Off-topic / Incorrect"
        tags = ["Off-topic / Vague", "Missing evidence"]
        note = f"Response stayed too vague or disconnected from the {req.config.role} question asked."
        fix = f"Start with a 1-sentence direct answer to the question, then give one real example from your resume projects."

    return {
        "depth": depth,
        "relevance": relevance,
        "verdict": verdict,
        "tags": tags,
        "note": note,
        "fix": fix,
    }


def _compute_confidence(turns: list[TurnRecord]) -> DimensionScore:
    valid = [t for t in turns if t.speech_metrics.word_count >= 8 and t.speech_metrics.duration_sec >= 3]
    total_words = sum(t.speech_metrics.word_count for t in turns)
    total_sec = sum(t.speech_metrics.duration_sec for t in turns)

    if total_words < 15 or total_sec < 6 or not valid:
        return DimensionScore(
            label="Confidence",
            score=None,
            measured=False,
            rubric_anchor="Not measured",
            unmeasured_reason="Not enough spoken audio captured (need at least 15 words and 6s of voiced speech) to calculate WPM, fillers, pauses, or vocal steadiness.",
            signals={"total_words": total_words, "active_speech_sec": round(total_sec, 1)},
            why_it_mattered="Audio delivery signals require sustained spoken responses before estimating pace or steadiness.",
            evidence=[],
            one_fix="Speak full multi-sentence answers aloud into your microphone so vocal delivery signals can be decoded accurately.",
        )

    avg_wpm = (total_words / total_sec) * 60.0
    total_fillers = sum(t.speech_metrics.filler_count for t in turns)
    filler_rate = (total_fillers / max(1, total_words)) * 100.0
    total_pauses = sum(t.speech_metrics.long_pauses for t in turns)
    cvs = [t.speech_metrics.volume_cv for t in valid if t.speech_metrics.volume_cv is not None]
    avg_cv = sum(cvs) / len(cvs) if cvs else None

    pace_score = 100 if 120 <= avg_wpm <= 160 else max(25, 100 - (120 - avg_wpm) * 1.4 if avg_wpm < 120 else 100 - (avg_wpm - 160) * 1.3)
    filler_score = max(20, 100 - max(0, filler_rate - 1.2) * 16)
    pauses_per_turn = total_pauses / max(1, len(valid))
    pause_score = max(25, 100 - max(0, pauses_per_turn - 0.8) * 22)

    if avg_cv is not None:
        steady_score = (
            100 if 0.20 <= avg_cv <= 0.55 else max(45, 100 - (0.20 - avg_cv) * 180 if avg_cv < 0.20 else 100 - (avg_cv - 0.55) * 110)
        )
        final = pace_score * 0.30 + filler_score * 0.30 + pause_score * 0.20 + steady_score * 0.20
    else:
        final = (pace_score * 0.30 + filler_score * 0.30 + pause_score * 0.20) / 0.80

    score_int = _clamp(final)
    worst_filler_turn = max(turns, key=lambda t: t.speech_metrics.filler_count)
    evidence: list[str] = [
        f"Measured speaking rate: {round(avg_wpm)} WPM across {total_words} words (target conversational pace: 120–160 WPM)."
    ]
    if worst_filler_turn.speech_metrics.filler_count > 0:
        words_list = ", ".join(f"'{k}'×{v}" for k, v in list(worst_filler_turn.speech_metrics.filler_words.items())[:3])
        evidence.append(
            f"At {_fmt_time(worst_filler_turn.started_at_sec)}: used {worst_filler_turn.speech_metrics.filler_count} filler(s) ({words_list})."
        )
    else:
        evidence.append("Zero detected filler words ('um', 'uh', 'like') across measured turns.")
    if total_pauses > 0:
        longest = max(t.speech_metrics.longest_pause_sec for t in turns)
        evidence.append(f"Observed {total_pauses} mid-answer hesitation pause(s) > 2.5s (longest: {longest:.1f}s).")

    if filler_rate > 3.0:
        fix = "When transitioning between thoughts, take a silent 1-second breath instead of bridging with 'um' or 'like'."
    elif avg_wpm > 165:
        fix = "Slow down slightly after key technical claims (aiming for ~140 WPM) so the interviewer absorbs each point."
    elif avg_wpm < 110:
        fix = "Lead with a brisk 1-sentence thesis before diving into backstory to raise momentum toward 125–150 WPM."
    elif total_pauses >= 2:
        fix = "Outline 'Context → Action → Result' silently for 2 seconds before starting, preventing mid-sentence freezes."
    else:
        fix = "Pacing and vocal steadiness were well controlled — use slightly stronger vocal emphasis on measurable results."

    return DimensionScore(
        label="Confidence",
        score=score_int,
        measured=True,
        rubric_anchor=_anchor_label(score_int, True),
        signals={
            "wpm": round(avg_wpm),
            "fillers": total_fillers,
            "filler_rate_pct": round(filler_rate, 1),
            "long_pauses": total_pauses,
            "voice_steadiness_cv": round(avg_cv, 2) if avg_cv is not None else None,
        },
        why_it_mattered="Calculated purely from observable vocal delivery (30% pace, 30% filler rate, 20% hesitation pauses, 20% volume steadiness).",
        evidence=evidence[:3],
        one_fix=fix,
    )


def _compute_body_language(turns: list[TurnRecord]) -> DimensionScore:
    measured_turns = [t for t in turns if t.vision_metrics.measured]
    if not measured_turns:
        reasons = sorted({r for t in turns for r in t.vision_metrics.unmeasured_reasons if r})
        return DimensionScore(
            label="Body Language",
            score=None,
            measured=False,
            rubric_anchor="Not measured",
            unmeasured_reason=reasons[0] if reasons else "Local MediaPipe face/pose tracker did not gather enough valid frames.",
            signals={},
            why_it_mattered="Eye contact, posture, framing, and head movement are tracked strictly locally and omitted whenever face visibility is below 20%.",
            evidence=[],
            one_fix="Face your webcam directly with front lighting so iris gaze, framing, and shoulder posture can be tracked locally.",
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
            rubric_anchor="Not measured",
            unmeasured_reason="Face was visible in under 20% of video frames, so body-language scores were withheld instead of guessed.",
            signals={"face_visible_pct": round((face_ratio or 0) * 100)},
            why_it_mattered="Insufficient facial landmarks to score gaze or head stability reliably.",
            evidence=[],
            one_fix="Sit centered inside the framing oval with light facing you rather than behind you.",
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

    score_int = _clamp(weighted_sum / max(0.01, total_w))
    evidence: list[str] = []
    if eye is not None:
        evidence.append(f"Camera eye-contact alignment (iris + head angle) measured at {round(eye * 100)}% of tracked frames.")
    if framing is not None:
        evidence.append(f"Head stayed centered inside the safe framing window {round(framing * 100)}% of the time.")
    if posture is not None:
        evidence.append(f"Shoulders remained upright & level (<11° tilt) across {round(posture * 100)}% of posture frames.")
    else:
        evidence.append("Shoulders were outside camera frame, so posture weight was redistributed cleanly.")

    if eye is not None and eye < 0.60:
        fix = "Look near the webcam lens when delivering your main point rather than reading downward across the screen."
    elif framing is not None and framing < 0.70:
        fix = "Step back slightly and raise your laptop so your head and upper shoulders stay centered cleanly."
    elif posture is not None and posture < 0.72:
        fix = "Keep both shoulders relaxed and square toward the camera to avoid leaning heavily on one elbow."
    else:
        fix = "Strong video presence — maintain your natural eye level and calm head posture on longer answers."

    return DimensionScore(
        label="Body Language",
        score=score_int,
        measured=True,
        rubric_anchor=_anchor_label(score_int, True),
        signals={
            "face_visible_pct": round((face_ratio or 0) * 100),
            "eye_contact_pct": round(eye * 100) if eye is not None else None,
            "posture_pct": round(posture * 100) if posture is not None else None,
            "framing_pct": round(framing * 100) if framing is not None else None,
            "head_stability_pct": round(stability * 100) if stability is not None else None,
            "fidget_shifts": total_fidget,
        },
        why_it_mattered="Decoded locally in your browser from MediaPipe landmarks (35% eye contact, 25% posture, 15% head stability, 15% framing, 10% fidgets).",
        evidence=evidence[:3],
        one_fix=fix,
    )


def _fallback_text_scores(req: FinishInterviewRequest) -> tuple[DimensionScore, DimensionScore, list[QuestionReview], str]:
    answered = [t for t in req.turns if len(t.answer_text.strip()) > 0]
    if not answered:
        empty = DimensionScore(
            label="Technical Depth",
            score=None,
            measured=False,
            rubric_anchor="Not measured",
            unmeasured_reason="No spoken or typed answer text was captured for evaluation.",
            why_it_mattered="Technical correctness requires at least one answered question.",
            evidence=[],
            one_fix="Answer at least 2 questions aloud so correctness and relevance can be verified.",
        )
        empty_rel = empty.model_copy(update={"label": "Relevance", "why_it_mattered": "Relevance requires answered turns to match against the role."})
        return empty, empty_rel, [], "No spoken answers were captured during this session."

    evals = [_evaluate_turn_strictly(t, req) for t in req.turns]
    avg_depth = _clamp(sum(e["depth"] for e in evals) / len(evals))
    avg_rel = _clamp(sum(e["relevance"] for e in evals) / len(evals))

    reviews: list[QuestionReview] = []
    for t, ev in zip(req.turns, evals):
        reviews.append(
            QuestionReview(
                question_id=t.question_id,
                question_text=t.question_text,
                timestamp_sec=t.started_at_sec,
                answer_snippet=(t.answer_text.strip()[:220] or "(No answer captured)"),
                correctness_verdict=ev["verdict"],
                tags=ev["tags"],
                evidence_note=ev["note"],
                one_fix=ev["fix"],
            )
        )

    weak_turn = min(zip(req.turns, evals), key=lambda pair: pair[1]["depth"])
    strong_turn = max(zip(req.turns, evals), key=lambda pair: pair[1]["depth"])

    tech_evidence = [
        f"Strongest moment ({_fmt_time(strong_turn[0].started_at_sec)} — {strong_turn[1]['verdict']}): {strong_turn[1]['note']}"
    ]
    if weak_turn[0].turn_id != strong_turn[0].turn_id or weak_turn[1]["verdict"] != "Correct":
        tech_evidence.append(
            f"Weakest moment ({_fmt_time(weak_turn[0].started_at_sec)} — {weak_turn[1]['verdict']}): {weak_turn[1]['note']}"
        )

    off_topic_count = sum(1 for e in evals if e["verdict"] == "Off-topic / Incorrect")
    correct_count = sum(1 for e in evals if e["verdict"] == "Correct")

    tech_dim = DimensionScore(
        label="Technical Depth",
        score=avg_depth,
        measured=True,
        rubric_anchor=_anchor_label(avg_depth, True),
        signals={
            "answers_checked": len(answered),
            "correct_answers": correct_count,
            "off_topic_or_wrong": off_topic_count,
        },
        why_it_mattered="Evaluated against technical vocabulary, causal reasoning, resume projects, and direct question concepts (offline strict heuristic; add GEMINI_API_KEY for full semantic grading).",
        evidence=tech_evidence[:3],
        one_fix=weak_turn[1]["fix"],
    )

    rel_dim = DimensionScore(
        label="Relevance",
        score=avg_rel,
        measured=True,
        rubric_anchor=_anchor_label(avg_rel, True),
        signals={
            "target_role": req.config.role,
            "question_match_count": correct_count,
            "off_topic_count": off_topic_count,
        },
        why_it_mattered=f"Measures whether your answers directly answered the prompt and connected to {req.config.role} expectations.",
        evidence=[
            f"{correct_count} of {len(req.turns)} answer(s) directly matched the question & role; {off_topic_count} were off-topic or missing key substance."
        ],
        one_fix=weak_turn[1]["fix"],
    )

    summary = (
        f"Evaluated {len(answered)} answer(s) for {req.config.role} ({req.config.difficulty}): "
        f"{correct_count} matched cleanly and {off_topic_count} missed core question details. "
        "Add a free GEMINI_API_KEY in backend/.env for deeper semantic grading of edge cases."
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
        td_score = _clamp(td_raw["score"]) if td_raw.get("measured", True) and td_raw.get("score") is not None else None
        rl_score = _clamp(rl_raw["score"]) if rl_raw.get("measured", True) and rl_raw.get("score") is not None else None

        tech_dim = DimensionScore(
            label="Technical Depth",
            score=td_score,
            measured=bool(td_raw.get("measured", True)),
            rubric_anchor=_anchor_label(td_score, bool(td_raw.get("measured", True))),
            unmeasured_reason=td_raw.get("unmeasured_reason"),
            signals={"difficulty": req.config.difficulty, "turns_reviewed": len(req.turns)},
            why_it_mattered=str(td_raw.get("why_it_mattered", "Evaluates factual correctness, technical mechanisms, and trade-offs.")),
            evidence=[str(e) for e in td_raw.get("evidence", [])][:3],
            one_fix=str(td_raw.get("one_fix", "Include the concrete mechanism and one trade-off.")),
        )
        rel_dim = DimensionScore(
            label="Relevance",
            score=rl_score,
            measured=bool(rl_raw.get("measured", True)),
            rubric_anchor=_anchor_label(rl_score, bool(rl_raw.get("measured", True))),
            unmeasured_reason=rl_raw.get("unmeasured_reason"),
            signals={"role": req.config.role},
            why_it_mattered=str(rl_raw.get("why_it_mattered", "Evaluates direct alignment with the prompt and target role.")),
            evidence=[str(e) for e in rl_raw.get("evidence", [])][:3],
            one_fix=str(rl_raw.get("one_fix", "Connect each answer directly back to what the role asks for.")),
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
                    answer_snippet=(t.answer_text.strip()[:220] or "(No answer captured)"),
                    correctness_verdict=str(r.get("correctness_verdict", "Reviewed")),
                    tags=[str(tag) for tag in r.get("tags", ["Reviewed"])][:3],
                    evidence_note=str(r.get("evidence_note", f"Answered in {t.speech_metrics.duration_sec:.0f}s.")),
                    one_fix=str(r.get("one_fix", "Add concrete implementation detail and measurable impact.")),
                )
            )
        summary = str(parsed.get("overall_summary", "Interview completed. Review each dimension and answer verdict below."))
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
