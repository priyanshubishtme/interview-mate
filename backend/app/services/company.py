"""Original drills based on candidate accounts linked in the study guide."""
import re

BANKS = {
    "TCS": [
        ("How would you find the second highest distinct salary in SQL, including ties?",
         "SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees). Test 90, 90, 80 and the case with no second value.", ["max", "salary", "distinct", "null"]),
        ("In Java, how do overriding and overloading differ? Give a small example.",
         "Overloads have different parameter lists and are resolved at compile time. A subclass override replaces instance behaviour at runtime. Show both with a print method.", ["parameter", "compile", "runtime", "subclass"]),
        ("How would you find the first character that occurs only once in a string?",
         "Count frequencies in a map, then scan in original order. Explain linear time and what you return for an empty string.", ["map", "count", "order", "linear"]),
        ("Describe a bug in a project and how you knew your change fixed it.",
         "Reproduce one failure, isolate the cause, explain your fix and name the regression test.", ["test", "failure", "fix", "cause"]),
        ("How would you preserve data consistency if a payment fails halfway through?",
         "Group updates in a transaction. Commit on success and roll back on failure. Explain how to avoid duplicate retries.", ["transaction", "commit", "rollback", "retry"]),
        ("What would you do if your first assignment used an unfamiliar framework?",
         "Give a real example of learning a tool. Describe a small task, feedback from a teammate and how you checked your work.", ["learn", "feedback", "task", "test"]),
    ],
    "Cognizant": [
        ("How would you list customers and their orders with an inner join? What about customers with no orders?",
         "SELECT c.name, o.id FROM customers c INNER JOIN orders o ON c.id = o.customer_id. Use LEFT JOIN to include customers with no match and NULL order fields.", ["join", "customer", "left", "null"]),
        ("Split an array into chunks of size k. How would you handle the last chunk?",
         "Reject nonpositive k. Step by k and slice up to min(i+k, n). Trace five elements with k equal to two. Copying takes linear time.", ["slice", "index", "linear", "size"]),
        ("When would you choose Java over Python for a service?",
         "Compare static typing, runtime characteristics and team familiarity. Name one workload and explain how you would benchmark the choice.", ["type", "runtime", "team", "benchmark"]),
        ("How would you handle duplicate customer IDs in a collection?",
         "Clarify whether to reject or merge. Track IDs in a set or map. Walk through a duplicate and discuss memory cost.", ["set", "map", "duplicate", "memory"]),
        ("Explain encapsulation using a bank account as your example.",
         "Keep the balance private and validate withdrawals through a method. Show what happens when the amount exceeds the balance.", ["private", "balance", "method", "validate"]),
        ("Tell me about a time a teammate changed the requirements late in a project.",
         "Describe the constraint, how you agreed on priorities and what you delivered. End with a lesson.", ["team", "priority", "deliver", "learn"]),
    ],
}


# Practice themes, not leaked or employer-certified interview questions.
BANKS.update({
    "Infosys": [
        ("Find the maximum sum of a contiguous part of an array with negative entries.",
         "Track the best sum ending here and the best overall. Start with the first value. Trace an all-negative input.", ["sum", "negative", "maximum", "linear"]),
        ("How do you find a cycle in a linked list without extra memory?",
         "Advance two pointers at different speeds. If they meet there is a cycle. Stop when the fast one reaches null.", ["slow", "fast", "pointer", "null"]),
        ("How would you count distinct values in each window of size k?",
         "Keep a frequency map. Decrement the outgoing value, remove zeros and increment the incoming value.", ["map", "window", "count", "remove"]),
        ("How would you test a function that merges overlapping intervals?",
         "Sort by start time. Walk through nested, touching, disjoint and empty intervals. Clarify whether endpoints are inclusive.", ["sort", "start", "end", "empty"]),
    ],
    "Accenture": [
        ("Tell me about a project where a client changed the acceptance criteria.",
         "Clarify the new goal, assess impact and agree on a smaller first delivery with a test the client can observe.", ["client", "goal", "test", "impact"]),
        ("How would you explain a database performance issue to a nontechnical client?",
         "Describe the delay from the user perspective, the suspected cause, the mitigation and when you will update them.", ["delay", "cause", "user", "update"]),
        ("How would you move customer data to a new system safely?",
         "Map fields, test on a small sample and reconcile counts. Agree on a rollback plan before cutover.", ["test", "count", "rollback", "sample"]),
        ("Tell me about adapting to a new tool under a deadline.",
         "Name the constraint, your learning plan, a checkpoint and the result for the team.", ["learn", "team", "result", "deadline"]),
    ],
    "Amazon": [
        ("How would you prevent duplicate orders when a client retries a request?",
         "Use an idempotency key with an atomic uniqueness check. Return the previous result for a matching retry. Test concurrent submissions.", ["key", "atomic", "retry", "unique"]),
        ("How would you maintain the k most frequent products in a batch?",
         "Build a frequency map. Use a size k min-heap over distinct items. Explain tie handling and memory.", ["frequency", "heap", "map", "memory"]),
        ("Tell me about an unpopular decision you made for a customer.",
         "Describe user evidence, disagreement, your decision and the result. Explain what you would change.", ["customer", "decision", "result", "evidence"]),
        ("How would you investigate a sudden increase in checkout latency?",
         "Compare percentiles before and after release. Trace slow dependencies, mitigate and verify recovery.", ["latency", "trace", "release", "percentile"]),
    ],
    "Microsoft": [
        ("Find the shortest path in an unweighted grid with blocked cells.",
         "Use breadth-first search. Mark cells visited on enqueue and track distance. Test unreachable targets.", ["queue", "visited", "distance", "path"]),
        ("Design an LRU cache with constant-time get and put.",
         "Use a hash map for lookup and a doubly linked list for recency. Evict from the tail at capacity.", ["map", "list", "tail", "capacity"]),
        ("How would you test a shared document editor after a network outage?",
         "Simulate offline edits, reconnect in different orders and check convergence, conflicts and data loss.", ["offline", "conflict", "test", "data"]),
        ("Tell me about feedback that changed how you write code.",
         "Give a review comment, your first reaction and a change that prevented recurrence. Point to a later result.", ["feedback", "review", "change", "result"]),
    ],
})


def tailor(items, config, resume):
    # Preserve the opening and closing, even for short interviews.
    slots = list(range(1, len(items) - 1))
    jd = " ".join(config.job_description.split())
    if slots and jd:
        skill = next((s for s in resume.skills if s and s.lower() in jd.lower()), "")
        subject = skill or (resume.projects[0].name if resume.projects else "your experience")
        requirement = next((line for line in config.job_description.splitlines()
                            if skill and skill.lower() in line.lower()), jd).strip()[:140]
        item = items[slots.pop(0)]
        if not skill and not resume.projects and resume.skills:
            subject = resume.skills[0]
        item.category = "resume_project"
        item.text = f"How does {subject} prepare you for this requirement, “{requirement}”? Give one example and explain your contribution."
        item.expected_keywords = ([skill] if skill else []) + ["built", "because", "result", "test"]
        item.ideal_answer_hint = "Connect one requirement to a real task. Describe your decision, why you made it and how you checked the result."
        item.source_evidence = "Job description and resume"
    if config.company and slots:
        bank = BANKS[config.company]
        context = (jd + " " + resume.raw_text).lower()
        def rank(row):
            behavioral = row[0].startswith(("What would", "Tell me"))
            priority = int(config.focus == ("behavioral" if behavioral else "technical"))
            return -10 * priority - sum(
            word in context for word in re.findall(r"sql|java|python|array|team|project|payment", row[0].lower()))
        ranked = sorted(bank, key=rank)
        for pos, (question, hint, keywords) in zip(slots[-min(len(bank), max(1, len(slots)-1)):], ranked):
            item = items[pos]
            item.category = "behavioral" if question.startswith(("What would", "Tell me")) else "technical"
            item.text = question
            item.source_evidence = f"{config.company} practice bank • original exercise"
            item.expected_keywords = keywords
            item.ideal_answer_hint = hint
            item.max_followups = 1
    return items
