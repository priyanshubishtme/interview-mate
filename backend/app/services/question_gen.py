import re
from app.models import InterviewConfig, QuestionPlanItem, ResumeProfile
from app.services.llm_client import generate_json

from app.services.company import tailor
from app.services.live_bank import applied_questions

QUESTION_COUNT_BY_LENGTH = {5: 4, 10: 6, 20: 9, 30: 12, 40: 15}

SYSTEM_PROMPT = """You are a senior, warm, realistic human interviewer preparing a mock video interview.
STRICT GROUNDING RULES:
- Generate questions from BOTH the target job role/job description AND the candidate's actual resume text.
- NEVER invent projects, companies, metrics, tools, or experiences that are NOT explicitly present in the resume text.
- Respect Interview Focus tightly:
  - "balanced": intro + resume projects + role technical + behavioral + closing
  - "project_deep_dive": heavily probe real resume projects, architecture trade-offs, debugging & metrics
  - "technical": emphasize core domain technical depth, design trade-offs, debugging & testing
  - "hr": motivation, collaboration, learning, conflict and career goals
  - "communication": simulate live updates, clarifications and audience changes
  - "behavioral": emphasize STAR scenarios (conflict, ownership, feedback, prioritization, failure recovery)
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


ROLE_TECH_BANKS: dict[str, list[tuple[str, str, list[str], str]]] = {
    "frontend": [
        (
            "How do you prevent unnecessary re-renders and keep a complex React interface smooth at 60fps?",
            "Frontend core: rendering performance",
            ["memo", "state", "re-render", "usememo", "virtual", "bundle", "profiler", "layout"],
            "Mention keeping state local, React.memo/useMemo/useCallback selectively, list virtualization, code-splitting, and verifying bottlenecks with React DevTools Profiler.",
        ),
        (
            "When building a form or data view that calls an API, how do you handle loading states, errors, accessibility, and race conditions?",
            "Frontend core: async UI & accessibility",
            ["loading", "error", "aria", "abort", "keyboard", "validation", "retry", "focus"],
            "Cover skeleton/loading indicators, actionable error recovery, AbortController for stale requests, inline validation, keyboard navigation, and ARIA labels.",
        ),
        (
            "What makes CSS layouts responsive and maintainable across mobile and desktop without fragile magic numbers?",
            "Frontend core: layout architecture",
            ["flexbox", "grid", "responsive", "media", "tokens", "overflow", "clamp", "accessibility"],
            "Discuss CSS Grid/Flexbox, fluid sizing (`clamp`/relative units), design tokens, clean breakpoints, and testing overflow/contrast on narrow viewports.",
        ),
        (
            "How do you test critical frontend user flows before shipping a release?",
            "Frontend core: testing strategy",
            ["unit", "integration", "playwright", "jest", "edge", "regression", "ci", "accessibility"],
            "Balance fast component/integration tests (React Testing Library) with a small set of Playwright/Cypress end-to-end tests covering key user journeys in CI.",
        ),
    ],
    "backend": [
        (
            "Suppose a FastAPI or REST endpoint suddenly becomes slow under concurrent load. How do you diagnose and fix it step by step?",
            "Backend core: latency & profiling",
            ["logs", "metrics", "latency", "database", "index", "async", "cache", "explain"],
            "Reproduce and measure p95 latency, inspect logs/APM traces, check N+1 queries with EXPLAIN ANALYZE, add proper indexes or Redis caching, and verify async I/O doesn't block the event loop.",
        ),
        (
            "How do you design idempotent, reliable API endpoints that stay safe when clients retry failed requests?",
            "Backend core: API reliability",
            ["idempotency", "retry", "timeout", "status", "validation", "transaction", "rollback", "rate"],
            "Discuss Pydantic schema validation, database transactions, idempotency keys, proper HTTP status codes, timeouts with exponential backoff, and rate limiting.",
        ),
        (
            "What trade-offs do you weigh when choosing SQL indexes, normalization, and caching strategies?",
            "Backend core: data modeling & caching",
            ["index", "write", "read", "cache", "ttl", "invalidation", "normalization", "consistency"],
            "Note that indexes speed reads but slow writes and take storage; caches (e.g., Redis) need TTL/invalidation rules and graceful fallback to DB on miss or outage.",
        ),
        (
            "How do you structure logging, error handling, and automated tests so backend bugs are fast to isolate?",
            "Backend core: observability & testing",
            ["pytest", "structured", "logging", "exception", "trace", "unit", "integration", "ci"],
            "Use structured logs with request IDs, centralized exception handlers returning safe messages, Pytest unit/integration tests with fixtures, and CI gating.",
        ),
    ],
    "fullstack": [
        (
            "Walk through what happens end-to-end when a user submits a form in a web app — from browser click to database write and UI update.",
            "Full-stack core: end-to-end request flow",
            ["validation", "http", "auth", "api", "transaction", "database", "response", "error"],
            "Trace client validation, HTTPS JSON request + auth header/cookie, server schema validation, DB transaction, status code response, optimistic/state UI update, and error recovery.",
        ),
        (
            "Suppose a feature suddenly slows down for users. How do you narrow down whether the bottleneck is frontend, API, or database?",
            "Full-stack core: cross-layer debugging",
            ["devtools", "network", "logs", "metrics", "latency", "isolate", "query", "verify"],
            "Measure network timing in DevTools first, inspect API logs/traces next, run EXPLAIN ANALYZE on slow DB queries, fix the isolated root cause, and confirm with regression metrics.",
        ),
        (
            "How do you keep API contracts and validation in sync between frontend and backend as features evolve?",
            "Full-stack core: contract safety",
            ["schema", "openapi", "typescript", "validation", "versioning", "backward", "tests", "error"],
            "Use OpenAPI/Pydantic or shared TypeScript schemas, backward-compatible field changes, integration tests on contract payloads, and consistent error formats.",
        ),
        (
            "What trade-off matters most when building a core full-stack feature — delivery speed, simplicity, or scalability — and why?",
            "Full-stack core: architecture judgment",
            ["trade-off", "simplicity", "scalability", "speed", "maintainable", "measure", "users", "refactor"],
            "Start simple with clear modular boundaries so you deliver value quickly, avoid premature distributed complexity, and scale the proven bottleneck once metrics demand it.",
        ),
    ],
    "data": [
        (
            "How do you clean, validate, and verify a messy dataset before building dashboards or making recommendations?",
            "Data core: data quality & hygiene",
            ["missing", "duplicates", "outliers", "schema", "validation", "sql", "distribution", "bias"],
            "Check nulls, duplicate keys, data types, extreme outliers, and unexpected shifts in row counts or distributions before aggregating metrics.",
        ),
        (
            "Suppose a core business metric suddenly drops 20% week-over-week. How do you investigate the root cause?",
            "Data core: metric debugging",
            ["segment", "pipeline", "tracking", "cohort", "seasonality", "funnel", "hypothesis", "verify"],
            "Rule out instrumentation/ETL bugs first, segment by region/device/cohort/channel, check seasonality or recent releases, and isolate the funnel step driving the drop.",
        ),
        (
            "How do you write SQL queries that remain both accurate and fast on large tables?",
            "Data core: SQL optimization",
            ["join", "index", "cte", "window", "partition", "filter", "duplicates", "explain"],
            "Filter early before joins, watch join cardinality to avoid row fan-out, use window functions cleanly, partition/index filter columns, and inspect query plans.",
        ),
        (
            "How do you communicate an ambiguous or uncertain analytical finding to non-technical stakeholders?",
            "Data core: storytelling & impact",
            ["recommendation", "uncertainty", "visual", "metric", "impact", "trade-off", "audience", "action"],
            "Lead with the plain-English takeaway and recommended decision, support with one clean chart, clearly state confidence/caveats, and propose a measurable next step.",
        ),
    ],
    "ml": [
        (
            "How do you detect and prevent overfitting and data leakage when training a machine learning model?",
            "ML core: generalization & hygiene",
            ["split", "leakage", "validation", "regularization", "cross-validation", "baseline", "metric", "test"],
            "Keep strict train/val/test splits (respecting time/group boundaries), fit preprocessing only on training folds, compare against a simple baseline, and apply regularization.",
        ),
        (
            "Why would you choose precision, recall, F1, or PR-AUC over plain accuracy on an imbalanced classification problem?",
            "ML core: evaluation metrics",
            ["imbalanced", "precision", "recall", "f1", "false", "positive", "negative", "threshold"],
            "Accuracy hides minority-class failures; map false-positive vs false-negative business cost directly to precision/recall and tune the decision threshold.",
        ),
        (
            "How do you take a trained model from a notebook into a reliable production API or batch pipeline?",
            "ML core: deployment & monitoring",
            ["latency", "versioning", "drift", "monitoring", "fallback", "validation", "batch", "retrain"],
            "Pin data/model versions, validate input schemas, measure inference latency and p95 cost, monitor prediction/data drift, and provide a safe deterministic fallback.",
        ),
        (
            "When would a simple heuristic or linear model beat a large deep learning or LLM solution?",
            "ML core: pragmatism & cost",
            ["baseline", "cost", "latency", "interpretability", "data", "trade-off", "accuracy", "simple"],
            "When labeled data is small, interpretability is mandated, or strict latency/cost budgets apply — establish a strong simple baseline first before escalating complexity.",
        ),
    ],
    "devops": [
        (
            "How do you design a CI/CD pipeline that catches broken builds early and allows safe, fast rollbacks?",
            "DevOps core: delivery safety",
            ["ci", "tests", "lint", "staging", "canary", "rollback", "artifact", "health"],
            "Build immutable artifacts once, run lint/tests/security scans in CI, deploy to staging with smoke checks, roll out gradually (blue-green/canary), and automate rollback on health failures.",
        ),
        (
            "A production service starts returning 5xx errors right after a deployment. Walk through your incident response steps.",
            "DevOps core: incident triage",
            ["rollback", "logs", "metrics", "alerts", "mitigate", "root", "postmortem", "health"],
            "Mitigate user impact first (roll back or shift traffic), inspect logs/metrics/recent diffs to isolate root cause, verify recovery, then write a blameless postmortem with prevention actions.",
        ),
        (
            "How do you manage secrets, least-privilege permissions, and container security across environments?",
            "DevOps core: security hygiene",
            ["secrets", "env", "iam", "least", "privilege", "docker", "scan", "rotation"],
            "Never hardcode or commit secrets, use secret managers/env injection, run containers as non-root with slim images, scan dependencies, and enforce least-privilege IAM with key rotation.",
        ),
        (
            "Which core metrics and alerts tell you a service is degrading *before* users report an outage?",
            "DevOps core: observability",
            ["latency", "error", "traffic", "saturation", "cpu", "memory", "slo", "alert"],
            "Track the four golden signals (latency, traffic, errors, saturation), tie alerts to user-impacting SLO burn rates rather than noisy raw CPU spikes.",
        ),
    ],
    "pm": [
        (
            "How do you prioritize competing feature requests when engineering capacity can only ship one this sprint?",
            "PM core: prioritization",
            ["impact", "effort", "users", "data", "trade-off", "goal", "metric", "stakeholders"],
            "Tie options to a clear product goal, evaluate user impact vs engineering effort/risk with data, make explicit trade-offs, and document why deferred items wait.",
        ),
        (
            "Walk me through how you would define success metrics and guardrails for a new product feature launch.",
            "PM core: metrics & experimentation",
            ["north", "star", "adoption", "retention", "guardrail", "baseline", "experiment", "metric"],
            "Define a primary outcome metric (adoption/retention/conversion), compare against baseline/control, and add guardrail metrics (latency, error rate, churn/support tickets).",
        ),
        (
            "Tell me how you turn vague user complaints into a crisp problem statement and scoped MVP.",
            "PM core: discovery & scoping",
            ["interviews", "problem", "hypothesis", "mvp", "scope", "validation", "metric", "iterate"],
            "Run quick user interviews to separate symptoms from root needs, state a testable hypothesis, trim scope to the smallest experiment proving value, and iterate from real usage.",
        ),
        (
            "How do you handle a disagreement between engineering and design/sales over release scope or timing?",
            "PM core: alignment & communication",
            ["align", "data", "trade-off", "risk", "user", "decision", "timeline", "communicate"],
            "Clarify shared constraints and user impact objectively, explore phased options, make a transparent decision with owner/date, and align stakeholders around success criteria.",
        ),
    ],
}

BEHAVIORAL_BANK: list[tuple[str, str, list[str], str]] = [
    (
        "Tell me about a time you got stuck on a difficult task or received critical feedback. How did you handle it and what changed afterward?",
        "Behavioral: adaptability & feedback",
        ["situation", "feedback", "action", "learned", "changed", "result", "team"],
        "Use STAR: describe the specific situation, how you listened without defensiveness, the concrete change you implemented, and the measurable result.",
    ),
    (
        "Describe a situation where you disagreed with a teammate or had competing deadlines. How did you decide what to do first?",
        "Behavioral: collaboration & prioritization",
        ["situation", "priority", "data", "trade-off", "communication", "resolved", "result"],
        "Use STAR: frame both perspectives fairly, align on impact/risk using facts, and explain how the outcome turned out.",
    ),
    (
        "Tell me about a mistake or bug you owned that impacted others. How did you catch it, fix it, and prevent it from happening again?",
        "Behavioral: ownership & accountability",
        ["situation", "owned", "fix", "communicated", "prevent", "test", "result"],
        "Use STAR: own the mistake honestly, detail immediate communication and recovery, and explain the guardrail/test you added so it couldn't recur.",
    ),
    (
        "Share an example of when you had to learn a brand-new tool or concept quickly to ship something important.",
        "Behavioral: learning agility",
        ["situation", "learned", "built", "challenge", "milestone", "result", "applied"],
        "Use STAR: explain the deadline/constraint, how you broke learning down practically (docs, small prototype), and what you delivered.",
    ),
]


def _detect_role_bank(role: str) -> str:
    r = role.lower()
    if any(k in r for k in ("frontend", "front-end", "react", "ui ", "web developer", "vue", "angular")):
        return "frontend"
    if any(k in r for k in ("full-stack", "fullstack", "full stack", "software engineer", "sde", "swe")):
        return "fullstack"
    if any(k in r for k in ("backend", "back-end", "python", "django", "fastapi", "node", "api ", "java ", "golang")):
        return "backend"
    if any(k in r for k in ("data analyst", "analytics", "business analyst", "bi ", "sql")):
        return "data"
    if any(k in r for k in ("ml", "machine learning", "ai ", "data scientist", "deep learning", "nlp")):
        return "ml"
    if any(k in r for k in ("devops", "sre", "cloud", "infrastructure", "platform", "kubernetes", "aws")):
        return "devops"
    if any(k in r for k in ("product manager", "pm", "product owner")):
        return "pm"
    return "fullstack"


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


def _fallback_questions(config: InterviewConfig, resume: ResumeProfile, live: bool = False) -> tuple[list[QuestionPlanItem], str]:
    target = QUESTION_COUNT_BY_LENGTH.get(config.length_minutes, 6)
    bank_key = _detect_role_bank(config.role)
    role_tech = ROLE_TECH_BANKS.get(bank_key, ROLE_TECH_BANKS["fullstack"])
    role_words = [
        w
        for w in re.findall(r"[a-zA-Z0-9\+\.#]{3,}", config.role.lower())
        if w not in {"the", "and", "for", "senior", "junior", "mid", "intern"}
    ]
    top_skills = [s.lower() for s in resume.skills[:4]]
    items: list[QuestionPlanItem] = []

    # Q1: Warm Intro
    items.append(
        QuestionPlanItem(
            id="q1",
            order=1,
            category="intro",
            text=f"Which experience best prepared you for this {config.role} role?",
            source_evidence=f"Target role: {config.role} ({config.difficulty})",
            max_followups=0,
            expected_keywords=_clean_kw(["background", "experience", "built", "impact", *top_skills[:2], *role_words[:2]]),
            ideal_answer_hint=f"Outline your relevant experience, highlight 1–2 real projects or skills ({', '.join(resume.skills[:3]) or config.role}), and state why this {config.role} role fits your goals.",
        )
    )

    closing_item = (
        "We're almost out of time — what questions do you have for me about the role, team, or how success is measured here?",
        "Closing: candidate questions",
        _clean_kw(["team", "success", "roadmap", "metrics", "growth", "challenges", "onboarding"]),
        "Ask 1–2 thoughtful questions about how success is measured in the first 90 days, team workflows, or key technical challenges ahead.",
    )

    if live:
        items.extend(applied_questions(config, resume, bank_key, target - 2))
    else:
        _add_study_body(config, resume, role_tech, top_skills, target, items)

    # Final closing question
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
    return items[:target], bank_key


def _add_study_body(config, resume, role_tech, top_skills, target, items):
    # Resume project / experience questions
    resume_items: list[tuple[str, str, list[str], str]] = []
    if resume.projects:
        for idx, proj in enumerate(resume.projects[:3]):
            tech_list = [t.lower() for t in proj.tech[:4]]
            tech_str = f" (using {', '.join(proj.tech[:3])})" if proj.tech else ""
            if idx == 0:
                resume_items.append((
                    f"On your resume you list {proj.name}{tech_str}. What was the toughest technical problem you solved in {proj.name}, and why did you choose that approach?",
                    f"Resume project: {proj.name}",
                    _clean_kw([proj.name.lower(), "problem", "solution", "trade-off", "result", "latency", *tech_list]),
                    f"State the exact bottleneck in {proj.name}, explain why you picked your approach ({', '.join(proj.tech[:3]) or 'architecture'}) over an alternative, and share the measurable outcome.",
                ))
            elif idx == 1:
                resume_items.append((
                    f"Looking at {proj.name}: how did you test, optimize, or handle edge cases and errors in it?",
                    f"Resume project: {proj.name}",
                    _clean_kw([proj.name.lower(), "test", "edge", "error", "retry", "performance", "validation", *tech_list]),
                    f"Describe concrete test cases, failure/edge-case handling (retries, invalid input, timeouts), and how you measured reliability in {proj.name}.",
                ))
            else:
                resume_items.append((
                    f"If you rebuilt {proj.name} today with twice the users, what architectural change would you make first and why?",
                    f"Resume project: {proj.name}",
                    _clean_kw([proj.name.lower(), "scale", "bottleneck", "architecture", "trade-off", "cache", *tech_list]),
                    f"Identify the first scaling bottleneck in {proj.name}, propose one concrete improvement, and mention the trade-off involved.",
                ))
    elif resume.experience_lines:
        exp = resume.experience_lines[0]
        resume_items.append((
            f"From your experience line: \"{exp[:90]}\" — can you walk me through what you built and the measurable impact?",
            f"Resume experience: {exp[:90]}",
            _clean_kw(["built", "problem", "action", "result", "impact", "metric", *top_skills[:2]]),
            "Explain your exact ownership, the technical implementation steps you took, and a concrete metric or outcome proving the work mattered.",
        ))
    elif resume.skills:
        skill = resume.skills[0]
        resume_items.append((
            f"You list {skill} on your resume. Can you describe something concrete you built or debugged using {skill}?",
            f"Resume skill: {skill}",
            _clean_kw([skill.lower(), "built", "debug", "error", "design", "result"]),
            f"Name a concrete feature or bug you handled with {skill}, explain the mechanism involved, and summarize what improved.",
        ))
    else:
        resume_items.append((
            "Walk me through one piece of work or project you are most proud of, and your exact role in building it.",
            "No specific projects parsed from resume",
            _clean_kw(["project", "problem", "built", "trade-off", "result", "metric"]),
            "Describe the problem, your exact technical contribution, one decision trade-off you navigated, and the measurable result.",
        ))

    # Build role-aware technical pool (skills + bank)
    tech_pool: list[tuple[str, str, list[str], str]] = []
    if len(resume.skills) >= 2:
        s0, s1 = resume.skills[0], resume.skills[1]
        tech_pool.append((
            f"When working with {s0} and {s1}, how do you keep code readable, testable, and easy to debug?",
            f"Resume skills: {s0}, {s1}",
            _clean_kw([s0, s1, "test", "logging", "modular", "validation", "error", "types"]),
            f"Cover modular separation, automated tests, structured error logging, and strict input validation across {s0} and {s1}.",
        ))
    tech_pool.extend(role_tech)
    behavioral_pool = BEHAVIORAL_BANK
    body_slots = max(1, target - 2)  # reserve intro + closing
    if config.focus == "project_deep_dive":
        n_proj = min(len(resume_items), max(2, body_slots - 1))
        n_beh = 1 if body_slots - n_proj >= 2 else 0
        n_tech = max(0, body_slots - n_proj - n_beh)
    elif config.focus == "technical":
        n_proj = min(1, len(resume_items)) if body_slots >= 3 else 0
        n_beh = 0 if body_slots <= 3 else 1
        n_tech = max(1, body_slots - n_proj - n_beh)
    elif config.focus == "behavioral":
        n_proj = min(1, len(resume_items)) if body_slots >= 4 else 0
        n_beh = min(len(BEHAVIORAL_BANK), max(2, body_slots - n_proj))
        n_tech = max(0, body_slots - n_proj - n_beh)
    else:  # balanced
        n_proj = min(len(resume_items), 2 if target >= 6 else 1)
        n_beh = 2 if target >= 8 else 1
        n_tech = max(0, body_slots - n_proj - n_beh)

    def append_q(cat: str, q_tuple: tuple[str, str, list[str], str], max_fu: int) -> None:
        if len(items) >= target - 1:
            return
        idx = len(items) + 1
        items.append(
            QuestionPlanItem(
                id=f"q{idx}",
                order=idx,
                category=cat,  # type: ignore[arg-type]
                text=q_tuple[0],
                source_evidence=q_tuple[1],
                max_followups=max_fu,
                expected_keywords=q_tuple[2],
                ideal_answer_hint=q_tuple[3],
            )
        )

    for qt in resume_items[:n_proj]:
        append_q("resume_project", qt, 1)
    for qt in tech_pool[:n_tech]:
        append_q("technical", qt, 1)
    for qt in behavioral_pool[:n_beh]:
        append_q("behavioral", qt, 0)

    # Top up if pool had fewer items than target - 1
    extra_idx = n_tech
    while len(items) < target - 1 and extra_idx < len(tech_pool):
        append_q("technical", tech_pool[extra_idx], 1)
        extra_idx += 1
    beh_idx = n_beh
    while len(items) < target - 1 and beh_idx < len(BEHAVIORAL_BANK):
        append_q("behavioral", behavioral_pool[beh_idx], 0)
        beh_idx += 1

    # Additional role-neutral scenarios keep longer sessions varied without inventing resume facts.
    additional = [
        ("A requirement changes just before delivery. How would you decide what to do first?",
         "Work prioritization", ["requirement", "priority", "impact", "stakeholder"],
         "Clarify the change, assess impact, agree priorities and communicate the decision."),
        ("How would you investigate a problem that you cannot reproduce consistently?",
         "Problem investigation", ["reproduce", "logs", "hypothesis", "test"],
         "Gather evidence, form hypotheses, isolate variables and validate the fix."),
        ("Describe how you would explain a technical trade-off to a non-technical teammate.",
         "Communication", ["audience", "trade-off", "impact", "example"],
         "Use a concrete example, explain consequences and check understanding."),
        ("What steps would you take to learn an unfamiliar tool needed for this role?",
         "Learning", ["documentation", "practice", "feedback", "validation"],
         "Consult documentation, try a small task and check the result with feedback."),
    ]
    for qt in additional:
        append_q("behavioral", qt, 0)

    # Sparse resumes still need a complete plan.
    for question in ROLE_TECH_BANKS["fullstack"]:
        if not any(item.text == question[0] for item in items):
            append_q("technical", question, 1)


async def create_question_plan(
    config: InterviewConfig,
    resume: ResumeProfile,
    live: bool = False,
) -> tuple[list[QuestionPlanItem], str, str, bool, str | None]:
    target = QUESTION_COUNT_BY_LENGTH.get(config.length_minutes, 6)
    mem = config.coaching_memory or {}
    mem_line = ""
    if mem:
        parts = []
        if mem.get("display_name"):
            parts.append(f"Candidate Name: {mem['display_name']}")
        if mem.get("session_count"):
            parts.append(f"Past Sessions: {mem['session_count']} (first={mem.get('first_overall')}, latest={mem.get('latest_overall')})")
        if mem.get("lowest_dimension"):
            parts.append(f"Weakest Dimension to Coach: {mem['lowest_dimension']}")
        if mem.get("weak_keywords"):
            parts.append(f"Recurring Missed Concepts: {', '.join(str(k) for k in mem['weak_keywords'][:6])}")
        if mem.get("goals"):
            parts.append(f"Personal Goal: {mem['goals']}")
        if parts:
            mem_line = "\nPersonal AI Training Memory (adapt gently to drill weak spots):\n" + "\n".join(parts) + "\n"

    user_prompt = (
        f"Target Role: {config.role}\n"
        f"Difficulty: {config.difficulty}\n"
        f"Session: {'live interview with applied scenarios' if live else 'study sheet with core questions'}\n"
        f"Interview Focus: {config.focus}. Skill: {config.skill or 'general'}\n"
        f"Resume-Only Grounding Required: {config.resume_only}\n"
        f"Target Length: {config.length_minutes} minutes (generate EXACTLY {target} questions)\n"
        f"Job Description: {config.job_description[:3000] or 'Not provided'}\n"
        f"{mem_line}\n"
        f"Resume Filename: {resume.filename or 'Pasted text / none'}\n"
        f"Extracted Skills: {', '.join(resume.skills) or 'None detected'}\n"
        f"Extracted Projects: {[p.model_dump() for p in resume.projects]}\n"
        f"Full Resume Text:\n{resume.raw_text[:8000] or 'NO RESUME PROVIDED — ask only role-based questions without inventing any resume details.'}"
    )

    parsed, provider, error = await generate_json(SYSTEM_PROMPT, user_prompt)
    if parsed and isinstance(parsed, dict) and isinstance(parsed.get("questions"), list):
        questions: list[QuestionPlanItem] = []
        valid_cats = {"intro", "resume_project", "technical", "behavioral", "closing"}
        for i, q in enumerate(parsed["questions"][:target], start=1):
            if not isinstance(q, dict) or not isinstance(q.get("text"), str) or not q["text"].strip():
                continue
            cat = str(q.get("category", "technical"))
            if cat not in valid_cats:
                cat = "technical"
            exp_kw = _clean_kw(q["expected_keywords"]) if isinstance(q.get("expected_keywords"), list) else []
            if not exp_kw:
                exp_kw = _clean_kw(re.findall(r"[a-zA-Z0-9\+\.#]{4,}", str(q.get("text", ""))))[:6]
            questions.append(
                QuestionPlanItem(
                    id=f"q{i}",
                    order=i,
                    category=cat,
                    text=str(q.get("text", "")).strip(),
                    source_evidence=str(q.get("source_evidence", "Role requirement"))[:200],
                    max_followups=int(cat in {"resume_project", "technical"} and q.get("max_followups", 1) != 0),
                    expected_keywords=exp_kw,
                    ideal_answer_hint=str(q.get("ideal_answer_hint", "")).strip()[:360],
                )
            )
        opening = str(parsed.get("opening_message", f"Welcome! Let's begin your {config.role} mock interview.")).strip()
        if len({q.text.lower() for q in questions}) == target and questions[0].category == "intro" and questions[-1].category == "closing":
            return tailor(questions, config, resume, live, generated=True), opening, provider, False, None

    fallback, bank_key = _fallback_questions(config, resume, live)
    mem = config.coaching_memory or {}
    name = str(mem.get("display_name") or "").strip()
    weak = [str(k) for k in (mem.get("weak_keywords") or [])[:2]]
    if name and weak:
        opening = f"Welcome back, {name}. Today we'll focus especially on sharpening {', '.join(weak)}."
    elif name:
        opening = f"Welcome back, {name} — ready for your {config.role} practice session?"
    else:
        opening = f"Hi, glad you could join your {config.role} interview."
    notice = error or f"Using role-specific ({bank_key}) offline question plan because no live LLM responded."
    return tailor(fallback, config, resume, live), opening, "offline_fallback", True, notice
