"""Applied prompts for bank-only interviews. Each exercise includes its own feedback criteria."""

from app.models import QuestionPlanItem

# Use the candidate's actual project or skill for the project drills.
PROJECT = [
    ("Think about {work}. Which decision was yours to make? What alternative did you rule out?", "decision alternative because result", "State your ownership and compare two options against one constraint."),
    ("What was the earliest sign that something in {work} needed to change?", "signal user feedback change", "Describe the signal, how you checked it and what changed."),
    ("What part of {work} would you test first after a change, and what should happen?", "test input expected error", "Give an input, the expected output and a failure case."),
    ("Walk me through a handoff of {work}. What should the next person know first?", "setup dependency risk documentation", "Explain how to start, the main dependency and a known risk."),
    ("How could you tell whether {work} actually helped its users?", "user baseline measure outcome", "Choose a user outcome and a baseline to compare against."),
    ("If you had half as much time for {work}, what would you leave out?", "scope priority value risk", "Protect the main outcome and explain a deferral."),
    ("Which assumption behind {work} would you challenge today?", "assumption evidence experiment change", "Describe the assumption and the evidence that would change your mind."),
    ("How would you demonstrate {work} to someone outside your team?", "problem example benefit user", "Start with the user's problem and show a before-and-after example."),
    ("What could go wrong with an unusual input to {work}?", "input validation error recovery", "Name one edge case and how you would recover."),
    ("What feedback would you ask for before expanding {work}?", "feedback question users decision", "Ask a question that could change your plan."),
    ("How would you investigate an intermittent problem in {work}?", "reproduce logs isolate test", "Trace a failing example and vary one condition at a time."),
    ("What would make you stop or reverse a change to {work}?", "threshold impact rollback monitor", "Name a stop condition and a safe reversal."),
    ("If someone wanted to reuse part of {work}, what would you recommend?", "reuse dependency cost interface", "Explain the boundary, the dependencies and when reuse would cost more."),
]

PEOPLE = [
    ("Tell me about a time you had to earn trust on a new team.", "team trust action result", "Name the concern and show how a specific action earned trust."),
    ("Which piece of critical feedback changed how you work?", "feedback change example result", "Explain the feedback, your first change and its effect."),
    ("How have you handled a task with unclear ownership?", "owner responsibility team result", "Describe how you clarified responsibility and checked delivery."),
    ("When did you push back on a deadline? What did you offer instead?", "deadline scope risk priority", "Show the risk and the smaller commitment you could keep."),
    ("Describe a mistake you had to disclose before you knew the fix.", "mistake impact update action", "Give the facts you knew, the impact and your next update."),
    ("When did you decide to ask for help? What had you already tried?", "tried evidence help result", "Explain your stopping rule and what made your request precise."),
    ("Tell me about a time you changed your mind after a disagreement.", "disagreement evidence decision result", "Outline both views and the evidence that decided it."),
    ("What would your last teammate ask you to do differently?", "feedback example change progress", "Give a specific example and how you are improving."),
    ("When did you put a shared goal ahead of your preferred solution?", "team goal trade-off result", "Show how the shared goal influenced the choice."),
    ("How did you learn a skill that was missing from your team?", "learn practice feedback outcome", "Explain how you practised and verified the skill."),
    ("Tell me about a promise you could not keep. How did you recover?", "delay impact communication result", "Own the miss and describe an agreed recovery plan."),
    ("When did you help another person succeed without doing the task for them?", "support question feedback result", "Show how you guided the person and checked independence."),
    ("Which part of this role will stretch you most in the first month?", "role gap learn plan", "Connect a specific gap to a first-month learning plan."),
]

SPEAKING = [
    ("Your project is one week late. Tell the client in two sentences.", "delay impact update date", "Acknowledge the delay and give a realistic next update."),
    ("A teammate says the requirements are obvious. Ask two questions that would prevent rework.", "user goal example scope", "Clarify the user and ask for a concrete acceptance example."),
    ("Tell a nontechnical customer why a failed payment might still appear as pending.", "payment pending bank update", "Separate authorization from completion and give a safe next step."),
    ("A manager asks for a yes or no when the evidence is incomplete. Give your reply.", "evidence risk decision check", "State your provisional view and what would resolve the uncertainty."),
    ("Summarize a difficult decision as a short message to a busy director.", "decision reason impact action", "Lead with the decision and finish with a specific request."),
    ("A customer is upset about a recurring error. What are your first two sentences?", "sorry impact example investigate", "Recognize the impact and ask for one useful detail."),
    ("Explain a project risk to a teammate without assigning blame.", "risk impact action owner", "Use observable facts and agree who will take the next step."),
    ("Give a verbal handover for a task that is blocked by another team.", "blocked owner next update", "Give the dependency, contact and next checkpoint."),
    ("How would you correct a wrong figure you gave in a meeting?", "correction number impact decision", "State the correction first and revisit the decision it affected."),
    ("Ask for more time to test a feature without sounding vague.", "time test risk deadline", "Give a concrete time request linked to a risk."),
    ("Explain to a new colleague how you decide which issue to handle first.", "priority impact urgency example", "Give an example where urgency and impact differ."),
    ("Invite a quiet colleague into a disagreement without putting them on the spot.", "perspective option input time", "Offer a specific opening and time to respond later."),
    ("Close a meeting where the group has agreed to run a small trial.", "owner date measure next", "Summarize the owner, result to measure and review date."),
]

CASES = {
    "frontend": "a form loses typed text when the user moves between steps",
    "backend": "a retry sometimes creates two orders",
    "fullstack": "a saved edit disappears when the user refreshes the page",
    "ml": "offline accuracy improves while more customers report bad predictions",
    "data": "two dashboards disagree about the same month's revenue",
    "devops": "a release works in staging but times out in production",
    "pm": "more visitors start onboarding but fewer finish it",
    "SQL": "the order totals are too high after a new table is joined",
    "Python": "a Python importer runs out of memory on the largest file",
    "JavaScript": "a JavaScript search box shows results for an earlier query",
    "Testing": "a checkout test fails only on the build server",
    "System design": "a flash sale leaves some buyers with orders for sold-out items",
}

CASE_STEPS = [
    ("What would you ask the person reporting it before trying a fix?", "example expected actual steps", "Get a reproducible case and compare the expected and actual outcomes."),
    ("What two explanations would you test first, and how would you distinguish them?", "hypothesis compare test evidence", "Describe a check whose result separates two plausible causes."),
    ("Which evidence would you collect without recording personal information?", "logs metric id privacy", "Use a non-sensitive identifier and a measurement tied to the symptom."),
    ("How would you limit the impact while you investigate?", "impact disable rollback risk", "Choose a reversible mitigation and explain the remaining risk."),
    ("Describe the smallest useful test that would fail before the fix.", "input expected test failure", "Specify a minimal setup and a precise assertion."),
    ("What change would you propose, and what does it cost?", "solution alternative cost trade-off", "Compare the change with another approach using a concrete constraint."),
    ("How would the investigation change if only one customer were affected?", "compare data configuration reproduce", "Compare the affected environment with a working one."),
    ("What could break if the load grew tenfold?", "load limit latency measure", "Name a likely bottleneck and a test that would expose it."),
    ("What would you monitor during the first hour after releasing the fix?", "metric baseline alert threshold", "Choose a user-facing measure and an alert relative to baseline."),
    ("What would trigger a rollback, and how would you verify recovery?", "rollback threshold verify recovery", "Set a trigger, reverse the change and check the original symptom."),
    ("Which unusual input or condition deserves a regression test?", "edge input test result", "Give a boundary case and the correct result."),
    ("What would you put in a runbook for the next person on call?", "symptom check action escalation", "List the first check, safe action and escalation condition."),
    ("How would you know the fix solved the original problem a week later?", "baseline user feedback compare", "Compare outcomes over similar periods and confirm with users."),
]

def applied_questions(config, resume, role_bank, count):
    """Build a standalone live round. Each scenario is understandable after a skip."""
    focus = config.focus
    projects = [p.name for p in resume.projects if p.name]
    work = projects or ([f"your work with {resume.skills[0]}"] if resume.skills else ["your most recent project"])
    mix = {
        "balanced": ("project", "technical", "people", "technical", "project", "speaking"),
        "behavioral": ("people",),
        "hr": ("people",),
        "communication": ("speaking",),
        "project_deep_dive": ("project",),
        "technical": ("technical",),
    }[focus]
    positions = dict.fromkeys(mix, 0)
    for slot in range(count):
        kind = mix[slot % len(mix)]
        index = positions[kind]
        positions[kind] += 1
        if kind == "project":
            prompt, terms, hint = PROJECT[index]
            subject = work[index % len(work)]
            prompt = prompt.format(work=subject)
            label = subject
            category = "resume_project"
        elif kind == "technical":
            prompt, terms, hint = CASE_STEPS[index]
            label = config.skill or config.role
            case = CASES[config.skill or role_bank]
            # Establish the case again after a topic change or a tailored opening.
            if focus != "technical" or index <= int(bool(config.job_description)) + int(bool(config.skill)):
                prompt = f"Imagine {case}. {prompt}"
            category = "technical"
        else:
            pool = PEOPLE if kind == "people" else SPEAKING
            prompt, terms, hint = pool[index]
            label = "communication" if kind == "speaking" else ("hr" if focus == "hr" else "Teamwork")
            category = "behavioral"
        yield QuestionPlanItem(
            id=f"q{slot+2}", order=slot+2, category=category, text=prompt,
            source_evidence=label, max_followups=int(category != "behavioral"),
            expected_keywords=terms.split(), ideal_answer_hint=hint,
        )
