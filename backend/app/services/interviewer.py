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
    answer_words = len(req.latest_answer.split())

    should_followup = (
        current is not None
        and req.followups_used_on_current < current.max_followups
        and 8 <= answer_words <= 55
        and current.category in {"resume_project", "technical"}
    )
    if should_followup and current:
        return NextTurnResponse(
            action="followup",
            question_id=current.id,
            question_index=idx,
            category=current.category,
            spoken_text="Got it — could you go one level deeper on a specific trade-off or challenge you faced there?",
            is_followup=True,
            provider="offline_fallback",
            demo_mode=True,
        )

    next_idx = idx + 1
    if next_idx < len(req.plan):
        nxt = req.plan[next_idx]
        ack = "Thanks for sharing that. " if answer_words >= 5 else "Okay, let's keep moving. "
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

    recent_history = [
        {"q": t.question_text, "a": t.answer_text[:500]}
        for t in req.history[-4:]
    ]
    user_prompt = (
        f"Role: {req.config.role} ({req.config.difficulty})\n"
        f"Current question ({current.category if current else 'done'}): {current.text if current else 'None'}\n"
        f"Can ask follow-up: {can_followup}\n"
        f"Next planned question: {next_q.text if next_q else 'NONE (time to finish)'}\n"
        f"Recent turns: {recent_history}\n"
        f"Candidate's latest spoken answer: {req.latest_answer[:1500]}"
    )

    parsed, provider, _ = await generate_json(SYSTEM_PROMPT, user_prompt)
    if parsed and isinstance(parsed, dict) and parsed.get("spoken_text"):
        action = parsed.get("action", "next_question")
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
                spoken_text=str(parsed["spoken_text"]).strip(),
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
