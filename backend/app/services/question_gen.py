from app.models import InterviewConfig, QuestionPlanItem, ResumeProfile
from app.services.llm_client import generate_json

QUESTION_COUNT_BY_LENGTH = {5: 4, 10: 6, 20: 9}

SYSTEM_PROMPT = """You are a senior, warm, realistic human interviewer preparing a mock video interview.
STRICT GROUNDING RULES:
- Generate questions from BOTH the target job role/job description AND the candidate's actual resume text.
- NEVER invent projects, companies, metrics, tools, or experiences that are NOT explicitly present in the resume text.
- If the resume has no projects or is sparse, ask about skills explicitly listed or role fundamentals instead — never fabricate a project name.
- Include natural mix in order:
  1. intro (1 question)
  2. resume_project (1–2 questions referencing real items from the resume, if present)
  3. technical (1–4 questions scaled to interview length and difficulty)
  4. behavioral (1–2 questions)
  5. closing (1 question)
- Keep each spoken question crisp (1–2 sentences) so it sounds natural when read aloud.
Return strict JSON:
{
  "opening_message": "Short warm welcome (1 sentence)",
  "questions": [
    {
      "id": "q1",
      "order": 1,
      "category": "intro",
      "text": "Spoken question text",
      "source_evidence": "Exact resume line or role requirement",
      "max_followups": 1
    }
  ]
}"""


def _fallback_questions(config: InterviewConfig, resume: ResumeProfile) -> list[QuestionPlanItem]:
    target = QUESTION_COUNT_BY_LENGTH.get(config.length_minutes, 6)
    items: list[QuestionPlanItem] = []

    items.append(
        QuestionPlanItem(
            id="q1",
            order=1,
            category="intro",
            text=f"Thanks for joining today. To start, could you walk me through your background and what draws you to the {config.role} role?",
            source_evidence=f"Target role: {config.role}",
            max_followups=0,
        )
    )

    if resume.projects:
        for idx, proj in enumerate(resume.projects[:2]):
            q_num = len(items) + 1
            tech_str = f" (using {', '.join(proj.tech[:3])})" if proj.tech else ""
            prompt_text = (
                f"On your resume you list {proj.name}{tech_str}. What was the toughest technical problem you solved in {proj.name}, and why did you choose that approach?"
                if idx == 0
                else f"Looking at your second project, {proj.name}: how did you test, optimize, or handle edge cases in it?"
            )
            items.append(
                QuestionPlanItem(
                    id=f"q{q_num}",
                    order=q_num,
                    category="resume_project",
                    text=prompt_text,
                    source_evidence=f"Resume project: {proj.name}",
                    max_followups=1,
                )
            )
    elif resume.experience_lines:
        exp = resume.experience_lines[0]
        items.append(
            QuestionPlanItem(
                id="q2",
                order=2,
                category="resume_project",
                text=f"From your experience line: \"{exp[:90]}\" — can you walk me through what you built and the measurable impact?",
                source_evidence=f"Resume experience: {exp[:90]}",
                max_followups=1,
            )
        )
    elif resume.skills:
        skill = resume.skills[0]
        items.append(
            QuestionPlanItem(
                id="q2",
                order=2,
                category="resume_project",
                text=f"You list {skill} on your resume. Can you describe something concrete you built or debugged using {skill}?",
                source_evidence=f"Resume skill: {skill}",
                max_followups=1,
            )
        )
    else:
        items.append(
            QuestionPlanItem(
                id="q2",
                order=2,
                category="resume_project",
                text="Walk me through one piece of work or project you are most proud of, and your exact role in building it.",
                source_evidence="No projects detected in resume text",
                max_followups=1,
            )
        )

    tech_pool: list[tuple[str, str]] = []
    if len(resume.skills) >= 2:
        tech_pool.append(
            (
                f"When working with {resume.skills[0]} and {resume.skills[1]}, how do you keep code readable, testable, and easy to debug?",
                f"Resume skills: {resume.skills[0]}, {resume.skills[1]}",
            )
        )
    tech_pool.extend([
        (
            f"For a {config.difficulty}-level {config.role}, suppose a feature suddenly slows down or fails for users. How do you narrow down the root cause step by step?",
            f"Role requirement: debugging for {config.role} ({config.difficulty})",
        ),
        (
            f"What trade-off do you think matters most when designing a core feature for a {config.role} team — speed, simplicity, or scalability — and why?",
            f"Role requirement: engineering judgment ({config.difficulty})",
        ),
        (
            "How do you validate that a change actually works before sharing it with users or teammates?",
            f"Role requirement: quality assurance for {config.role}",
        ),
    ])

    behavioral_pool = [
        (
            "Tell me about a time you got stuck on a difficult task or received critical feedback. How did you handle it and what changed afterward?",
            "Behavioral: adaptability & feedback",
        ),
        (
            "Describe a situation where you disagreed with a teammate or had competing deadlines. How did you decide what to do first?",
            "Behavioral: collaboration & prioritization",
        ),
    ]

    closing_item = (
        "We're almost out of time — what questions do you have for me about the role, team, or how success is measured here?",
        "Closing: candidate questions",
    )

    reserved_for_closing = 1
    reserved_for_behavioral = 2 if target >= 8 else 1
    remaining_for_tech = max(0, target - len(items) - reserved_for_behavioral - reserved_for_closing)

    for q_text, evidence in tech_pool[:remaining_for_tech]:
        idx = len(items) + 1
        items.append(
            QuestionPlanItem(
                id=f"q{idx}",
                order=idx,
                category="technical",
                text=q_text,
                source_evidence=evidence,
                max_followups=1,
            )
        )

    for q_text, evidence in behavioral_pool[:reserved_for_behavioral]:
        idx = len(items) + 1
        items.append(
            QuestionPlanItem(
                id=f"q{idx}",
                order=idx,
                category="behavioral",
                text=q_text,
                source_evidence=evidence,
                max_followups=0,
            )
        )

    idx = len(items) + 1
    items.append(
        QuestionPlanItem(
            id=f"q{idx}",
            order=idx,
            category="closing",
            text=closing_item[0],
            source_evidence=closing_item[1],
            max_followups=0,
        )
    )
    return items[:target]


async def create_question_plan(
    config: InterviewConfig,
    resume: ResumeProfile,
) -> tuple[list[QuestionPlanItem], str, str, bool, str | None]:
    target = QUESTION_COUNT_BY_LENGTH.get(config.length_minutes, 6)
    user_prompt = (
        f"Target Role: {config.role}\n"
        f"Difficulty: {config.difficulty}\n"
        f"Interview Focus: {config.focus}\n"
        f"Resume-Only Grounding Required: {config.resume_only}\n"
        f"Target Length: {config.length_minutes} minutes (generate EXACTLY {target} questions)\n"
        f"Job Description: {config.job_description[:3000] or 'Not provided'}\n\n"
        f"Resume Filename: {resume.filename or 'Pasted text / none'}\n"
        f"Extracted Skills: {', '.join(resume.skills) or 'None detected'}\n"
        f"Extracted Projects: {[p.model_dump() for p in resume.projects]}\n"
        f"Full Resume Text:\n{resume.raw_text[:8000] or 'NO RESUME PROVIDED — ask only role-based questions without inventing any resume details.'}"
    )

    parsed, provider, error = await generate_json(SYSTEM_PROMPT, user_prompt)
    if parsed and isinstance(parsed, dict) and parsed.get("questions"):
        questions: list[QuestionPlanItem] = []
        valid_cats = {"intro", "resume_project", "technical", "behavioral", "closing"}
        for i, q in enumerate(parsed["questions"][:target], start=1):
            cat = q.get("category", "technical")
            if cat not in valid_cats:
                cat = "technical"
            questions.append(
                QuestionPlanItem(
                    id=f"q{i}",
                    order=i,
                    category=cat,
                    text=str(q.get("text", "")).strip(),
                    source_evidence=str(q.get("source_evidence", "Role requirement"))[:200],
                    max_followups=int(q.get("max_followups", 1 if cat in {"resume_project", "technical"} else 0)),
                )
            )
        opening = str(parsed.get("opening_message", f"Welcome! Let's begin your {config.role} mock interview.")).strip()
        if questions:
            return questions, opening, provider, False, None

    fallback = _fallback_questions(config, resume)
    notice = error or "Using grounded offline question plan because no live LLM responded."
    return fallback, f"Welcome! Let's jump into your {config.role} mock interview.", "offline_fallback", True, notice
