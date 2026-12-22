import re
from app.models import NextTurnRequest, NextTurnResponse
from app.services.llm_client import generate_json

SYSTEM_PROMPT = """You are conducting a live video job interview. Speak naturally, concisely, and warmly (1–2 sentences max).
Given the candidate's latest answer and the planned questions:
- Decide whether to ask ONE brief, natural follow-up digging into something specific the candidate actually said (only if followups_used_on_current < current_question.max_followups AND the answer is worth probing or slightly vague).
- Otherwise acknowledge briefly (half a sentence) and move smoothly to the NEXT planned question.
- Never invent resume facts. Never give the answer or lecture during the interview.
- If there are no more questions left, wrap up warmly and set action to "finish".
Return strict JSON:
{
  "action": "followup" | "next_question" | "finish",
  "spoken_text": "Exact words the AI interviewer speaks aloud"
}"""


def _fallback_next_turn(req: NextTurnRequest) -> NextTurnResponse:
    idx = req.current_question_index
    current = req.plan[idx] if idx < len(req.plan) else None
    ans = req.latest_answer.strip()
    ans_low = ans.lower()
    answer_words = len(ans.split())

    stuck = bool(re.search(r"\b(skip|pass this|don.t know|not sure|no idea|move on)\b", ans_low))
    should_followup = (
        not stuck and
        current is not None
        and req.followups_used_on_current < current.max_followups
        and 6 <= answer_words <= 65
        and current.category in {"resume_project", "technical"}
    )
    if should_followup and current:
        expected = [k.lower() for k in (current.expected_keywords or [])]
        mentioned = [k for k in expected if re.search(rf"(?<![a-z0-9]){re.escape(k[:4])}", ans_low)]
        missing = [k for k in expected if k not in mentioned]
        has_metric = bool(re.search(r"\b\d+\s*(%|percent|ms|s|sec|x|users|req|k|m)\b", ans_low))

        if not missing and (has_metric or any(marker in ans_low for marker in ("because", "therefore", "trade-off", "for example"))):
            return _fallback_next_turn(req.model_copy(update={"followups_used_on_current": current.max_followups}))
        if has_metric and missing:
            spoken = (
                f"Nice — I noticed you shared a measurable result there. "
                f"How did you validate that outcome and handle {missing[0]}-related trade-offs?"
            )
        elif mentioned and missing:
            spoken = (
                f"Got it — you touched on {mentioned[0]}. "
                f"How did you think about {missing[0]}"
                + (f" or {missing[1]}" if len(missing) > 1 else "")
                + " in that situation?"
            )
        elif missing:
            spoken = f"Interesting. Could you walk me specifically through {missing[0]} and why it mattered there?"
        else:
            spoken = "Makes sense — what alternative approach did you consider, and how did you measure the result?"

        return NextTurnResponse(
            action="followup",
            question_id=current.id,
            question_index=idx,
            category=current.category,
            spoken_text=spoken,
            is_followup=True,
            provider="offline_fallback",
            demo_mode=True,
        )

    next_idx = idx + 1
    if next_idx < len(req.plan):
        nxt = req.plan[next_idx]
        has_metric = bool(re.search(r"\b\d+\s*(%|percent|ms|s|sec|x|users|req|k|m)\b", ans_low))
        if answer_words < 4:
            ack = "Okay, no problem — let's move ahead. "
        elif has_metric:
            ack = "Good concrete numbers — thank you. "
        elif answer_words >= 20:
            ack = "Thanks for walking me through that clearly. "
        else:
            ack = "Got it, thank you. "
        return NextTurnResponse(
            action="next_question",
            question_id=nxt.id,
            question_index=next_idx,
            category=nxt.category,
            spoken_text=ack + nxt.text,
            is_followup=False,
            provider="offline_fallback",
            demo_mode=True,
        )

    return NextTurnResponse(
        action="finish",
        question_id=None,
        question_index=next_idx,
        category="closing",
        spoken_text="Thank you for taking the time to talk with me today. I'm putting together your feedback report now.",
        is_followup=False,
        provider="offline_fallback",
        demo_mode=True,
    )


async def decide_next_turn(req: NextTurnRequest) -> NextTurnResponse:
    idx = req.current_question_index
    current = req.plan[idx] if idx < len(req.plan) else None
    next_q = req.plan[idx + 1] if (idx + 1) < len(req.plan) else None
    can_followup = bool(current and req.followups_used_on_current < current.max_followups)

    if re.search(r"\b(skip|pass this|don.t know|no idea|move on)\b", req.latest_answer.lower()) or len(req.latest_answer.split()) < 4:
        return _fallback_next_turn(req)
    recent_history = [
        {"q": t.question_text, "a": t.answer_text[:500]}
        for t in req.history[-4:]
    ]
    mem = req.config.coaching_memory or {}
    mem_hint = ""
    if mem.get("weak_keywords") or mem.get("lowest_dimension"):
        mem_hint = f"Personal Memory (drill gently if relevant): weak_keywords={mem.get('weak_keywords', [])}, lowest_dim={mem.get('lowest_dimension')}\n"
    user_prompt = (
        f"Role: {req.config.role} ({req.config.difficulty})\n"
        f"{mem_hint}"
        f"Current question ({current.category if current else 'done'}): {current.text if current else 'None'}\n"
        f"Expected concepts on current question: {current.expected_keywords if current else []}\n"
        f"Can ask follow-up: {can_followup}\n"
        f"Next planned question: {next_q.text if next_q else 'NONE (time to finish)'}\n"
        f"Recent turns: {recent_history}\n"
        f"Candidate's latest spoken answer: {req.latest_answer[:1500]}"
    )

    parsed, provider, _ = await generate_json(SYSTEM_PROMPT, user_prompt)
    if parsed and isinstance(parsed, dict) and parsed.get("spoken_text"):
        action = parsed.get("action", "next_question")
        if action not in ("next_question", "followup", "finish") or (action == "finish" and next_q):
            return _fallback_next_turn(req)
        if action == "followup" and not can_followup:
            action = "next_question" if next_q else "finish"
        if action == "next_question" and not next_q:
            action = "finish"

        if action == "followup" and current:
            return NextTurnResponse(
                action="followup",
                question_id=current.id,
                question_index=idx,
                category=current.category,
                spoken_text=str(parsed["spoken_text"]).strip(),
                is_followup=True,
                provider=provider,
            )
        if action == "next_question" and next_q:
            return NextTurnResponse(
                action="next_question",
                question_id=next_q.id,
                question_index=idx + 1,
                category=next_q.category,
                spoken_text=next_q.text,
                is_followup=False,
                provider=provider,
            )
        return NextTurnResponse(
            action="finish",
            question_id=None,
            question_index=idx + 1,
            category="closing",
            spoken_text=str(parsed["spoken_text"]).strip(),
            is_followup=False,
            provider=provider,
        )

    return _fallback_next_turn(req)
