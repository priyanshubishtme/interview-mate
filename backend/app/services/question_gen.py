import re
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
- For EVERY question, include:
  - expected_keywords: 5–8 specific technical terms, concepts, or STAR elements a strong answer should mention (lowercase, short).
  - ideal_answer_hint: 1–2 concise sentences describing what a strong, accurate answer covers.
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
      "max_followups": 1,
      "expected_keywords": ["experience", "projects", "skills", "impact", "motivation"],
      "ideal_answer_hint": "Briefly summarize your background, name 1–2 real projects/skills, and connect them to this role."
    }
  ]
}"""


def _clean_kw(items: list[str], limit: int = 8) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for raw in items:
        s = re.sub(r"[^a-zA-Z0-9\+\.#\-\s]", "", str(raw).lower()).strip()
        if len(s) >= 2 and s not in seen:
            seen.add(s)
            out.append(s)
        if len(out) >= limit:
            break
    return out


def _fallback_questions(config: InterviewConfig, resume: ResumeProfile) -> list[QuestionPlanItem]:
    target = QUESTION_COUNT_BY_LENGTH.get(config.length_minutes, 6)
    items: list[QuestionPlanItem] = []

    role_words = [w for w in re.findall(r"[a-zA-Z0-9\+\.#]{3,}", config.role.lower()) if w not in {"the", "and", "for", "senior", "junior", "mid"}]
    top_skills = [s.lower() for s in resume.skills[:4]]

    items.append(
        QuestionPlanItem(
            id="q1",
            order=1,
            category="intro",
            text=f"Thanks for joining today. To start, could you walk me through your background and what draws you to the {config.role} role?",
            source_evidence=f"Target role: {config.role}",
            max_followups=0,
            expected_keywords=_clean_kw(["background", "experience", "built", "impact", *top_skills[:2], *role_words[:2]]),
            ideal_answer_hint=f"Outline your relevant experience, highlight 1–2 real projects or skills ({', '.join(resume.skills[:3]) or config.role}), and state why this {config.role} role fits your goals.",
        )
    )

    if resume.projects:
        for idx, proj in enumerate(resume.projects[:2]):
            q_num = len(items) + 1
            tech_list = [t.lower() for t in proj.tech[:4]]
            tech_str = f" (using {', '.join(proj.tech[:3])})" if proj.tech else ""
            if idx == 0:
                prompt_text = (
                    f"On your resume you list {proj.name}{tech_str}. What was the toughest technical problem you solved in {proj.name}, and why did you choose that approach?"
                )
                expected = _clean_kw([proj.name.lower(), "problem", "solution", "trade-off", "result", "latency", *tech_list])
                hint = f"State the exact bottleneck in {proj.name}, explain why you picked your approach ({', '.join(proj.tech[:3]) or 'architecture'}) over an alternative, and share the measurable outcome."
            else:
                prompt_text = (
                    f"Looking at your second project, {proj.name}: how did you test, optimize, or handle edge cases in it?"
                )
                expected = _clean_kw([proj.name.lower(), "test", "edge", "error", "retry", "performance", "validation", *tech_list])
                hint = f"Describe concrete test cases, failure/edge-case handling (e.g., retries, invalid input, timeouts), and how you measured reliability in {proj.name}."

            items.append(
                QuestionPlanItem(
                    id=f"q{q_num}",
                    order=q_num,
                    category="resume_project",
                    text=prompt_text,
                    source_evidence=f"Resume project: {proj.name}",
                    max_followups=1,
                    expected_keywords=expected,
                    ideal_answer_hint=hint,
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
                expected_keywords=_clean_kw(["built", "problem", "action", "result", "impact", "metric", *top_skills[:2]]),
                ideal_answer_hint="Explain your exact ownership, the technical implementation steps you took, and a concrete metric or outcome proving the work mattered.",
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
                expected_keywords=_clean_kw([skill.lower(), "built", "debug", "error", "design", "result"]),
                ideal_answer_hint=f"Name a concrete feature or bug you handled with {skill}, explain the mechanism involved, and summarize what improved.",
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
                expected_keywords=_clean_kw(["project", "problem", "built", "trade-off", "result", "metric"]),
                ideal_answer_hint="Describe the problem, your exact technical contribution, one decision trade-off you navigated, and the measurable result.",
            )
        )

    tech_pool: list[tuple[str, str, list[str], str]] = []
    if len(resume.skills) >= 2:
        s0, s1 = resume.skills[0], resume.skills[1]
        tech_pool.append(
            (
                f"When working with {s0} and {s1}, how do you keep code readable, testable, and easy to debug?",
                f"Resume skills: {s0}, {s1}",
                _clean_kw([s0, s1, "test", "logging", "modular", "validation", "error", "types"]),
                f"Cover modular separation, automated tests (unit/integration), structured error logging, and strict input validation across {s0} and {s1}.",
            )
        )
    tech_pool.extend([
        (
            f"For a {config.difficulty}-level {config.role}, suppose a feature suddenly slows down or fails for users. How do you narrow down the root cause step by step?",
            f"Role requirement: debugging for {config.role} ({config.difficulty})",
            _clean_kw(["reproduce", "logs", "metrics", "latency", "isolate", "database", "fix", "verify"]),
            "Walk through: reproduce the issue, inspect error logs & latency metrics, isolate the failing layer (client/API/DB), ship a targeted fix, and add a regression test or monitor.",
        ),
        (
            f"What trade-off do you think matters most when designing a core feature for a {config.role} team — speed, simplicity, or scalability — and why?",
            f"Role requirement: engineering judgment ({config.difficulty})",
            _clean_kw(["trade-off", "simplicity", "scalability", "speed", "maintainable", "users", "measure"]),
            "Pick a clear stance based on current requirements (e.g., ship simple first with clean boundaries), explain what you defer, and name the signal that tells you when to scale.",
        ),
        (
            "How do you validate that a change actually works before sharing it with users or teammates?",
            f"Role requirement: quality assurance for {config.role}",
            _clean_kw(["unit", "integration", "edge", "staging", "review", "ci", "rollback", "monitoring"]),
            "Mention automated unit/integration tests covering edge cases, code review, CI checks, testing in staging, and watching errors or metrics after release.",
        ),
    ])

    behavioral_pool: list[tuple[str, str, list[str], str]] = [
        (
            "Tell me about a time you got stuck on a difficult task or received critical feedback. How did you handle it and what changed afterward?",
            "Behavioral: adaptability & feedback",
            _clean_kw(["situation", "feedback", "action", "learned", "changed", "result", "team"]),
            "Use STAR: describe the specific situation, how you listened without defensiveness, the concrete change you implemented, and the lasting result.",
        ),
        (
            "Describe a situation where you disagreed with a teammate or had competing deadlines. How did you decide what to do first?",
            "Behavioral: collaboration & prioritization",
            _clean_kw(["situation", "priority", "data", "trade-off", "communication", "resolved", "result"]),
            "Use STAR: frame both perspectives fairly, describe how you aligned on impact/risk using facts, and share how the deadline or decision turned out.",
        ),
    ]

    closing_item = (
        "We're almost out of time — what questions do you have for me about the role, team, or how success is measured here?",
        "Closing: candidate questions",
        _clean_kw(["team", "success", "roadmap", "metrics", "growth", "challenges", "onboarding"]),
        "Ask 1–2 thoughtful questions about how success is measured in the first 90 days, team workflows, or key technical challenges ahead.",
    )

    reserved_for_closing = 1
    reserved_for_behavioral = 2 if target >= 8 else 1
    remaining_for_tech = max(0, target - len(items) - reserved_for_behavioral - reserved_for_closing)

    for q_text, evidence, exp_kw, hint in tech_pool[:remaining_for_tech]:
        idx = len(items) + 1
        items.append(
            QuestionPlanItem(
                id=f"q{idx}",
                order=idx,
                category="technical",
                text=q_text,
                source_evidence=evidence,
                max_followups=1,
                expected_keywords=exp_kw,
                ideal_answer_hint=hint,
            )
        )

    for q_text, evidence, exp_kw, hint in behavioral_pool[:reserved_for_behavioral]:
        idx = len(items) + 1
        items.append(
            QuestionPlanItem(
                id=f"q{idx}",
                order=idx,
                category="behavioral",
                text=q_text,
                source_evidence=evidence,
                max_followups=0,
                expected_keywords=exp_kw,
                ideal_answer_hint=hint,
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
            expected_keywords=closing_item[2],
            ideal_answer_hint=closing_item[3],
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
            exp_kw = _clean_kw(q.get("expected_keywords", []))
            if not exp_kw:
                exp_kw = _clean_kw(re.findall(r"[a-zA-Z0-9\+\.#]{4,}", str(q.get("text", ""))))[:6]
            questions.append(
                QuestionPlanItem(
                    id=f"q{i}",
                    order=i,
                    category=cat,
                    text=str(q.get("text", "")).strip(),
                    source_evidence=str(q.get("source_evidence", "Role requirement"))[:200],
                    max_followups=int(q.get("max_followups", 1 if cat in {"resume_project", "technical"} else 0)),
                    expected_keywords=exp_kw,
                    ideal_answer_hint=str(q.get("ideal_answer_hint", "")).strip()[:360],
                )
            )
        opening = str(parsed.get("opening_message", f"Welcome! Let's begin your {config.role} mock interview.")).strip()
        if questions:
            return questions, opening, provider, False, None

    fallback = _fallback_questions(config, resume)
    notice = error or "Using grounded offline question plan because no live LLM responded."
    return fallback, "Hi, glad you could join.", "offline_fallback", True, notice
