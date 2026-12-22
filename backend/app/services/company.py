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


BANKS["TCS"].extend([
    ("How do you count employees in departments with no staff?",
     "Start from departments, LEFT JOIN employees and count employee IDs. COUNT(*) would incorrectly count the empty row.",
     ["join", "count", "null", "department"]),
    ("How would you rotate a list right by k positions?",
     "Handle an empty list first. Reduce k modulo the length, then move the last k elements to the front. Trace k larger than the list.",
     ["length", "modulo", "list", "rotate"]),
    ("When can an index make an application slower?",
     "Each insert must maintain the index. Compare write latency and query plans before keeping an index on a frequently updated column.",
     ["index", "insert", "query", "latency"]),
    ("Why does changing a Java object inside a method sometimes affect the caller?",
     "Java copies the reference value. Mutating the shared object is visible, but assigning a new object to the parameter leaves the caller’s variable alone.",
     ["reference", "value", "object", "parameter"]),
    ("How would you find missing invoice numbers in a sorted file?",
     "Compare adjacent distinct numbers. Emit gaps as ranges and check the expected first and last invoice separately.",
     ["sorted", "gap", "range", "duplicate"]),
    ("Tell me about a defect you discovered close to release.",
     "Explain user impact, how you reproduced it, who helped decide whether to release, and the regression check you added.",
     ["impact", "reproduce", "test", "release"]),
])

BANKS["Cognizant"].extend([
    ("How do you find customers who never placed an order?",
     "Use NOT EXISTS with orders filtered by customer ID. Test a customer with two orders and another with none.",
     ["exists", "customer", "order", "id"]),
    ("What happens when a Python function uses an empty list as a default argument?",
     "The same list is reused across calls. Use None and allocate a fresh list inside. Demonstrate with two calls.",
     ["list", "default", "none", "function"]),
    ("How would you test a password reset form?",
     "Check expired links, reuse, invalid input and the success path. Explain how you would verify account changes with test data.",
     ["expired", "test", "input", "link"]),
    ("How would you merge two sorted streams without loading all records?",
     "Keep one current value from each stream, emit the smaller and advance its stream. Drain the remainder when one ends.",
     ["stream", "sorted", "value", "memory"]),
    ("How would you explain a failed overnight batch to a client?",
     "State which reports are affected, what is safe to use, your recovery plan and the next update time.",
     ["report", "recovery", "client", "update"]),
    ("Tell me about learning a skill for a specific role.",
     "Name one requirement, a task you practiced, feedback you received and a result that demonstrates readiness.",
     ["skill", "feedback", "task", "result"]),
])

BANKS["Infosys"].extend([
    ("Find the longest substring without repeated characters.",
     "Track last indices and move the left boundary past a duplicate only if it is inside the current window. Trace abba.",
     ["window", "index", "duplicate", "length"]),
    ("How many paths cross an obstacle grid moving only down or right?",
     "Set blocked cells to zero. Each free cell sums its upper and left neighbors. Initialize the start if free.",
     ["grid", "sum", "path", "dynamic"]),
    ("Find the first position of a target in a sorted array with duplicates.",
     "Binary search for the first element at least as large as the target. Check bounds and equality before returning.",
     ["binary", "search", "index", "target"]),
    ("How can you tell if two strings are anagrams?",
     "Agree on case and spaces. Count characters in the first and decrement for the second. Reject mismatched totals.",
     ["count", "character", "string", "map"]),
    ("How would you compute the minimum coins for a target amount?",
     "Start at zero coins for zero. For each amount try every feasible last coin. Keep unreachable values marked and test an impossible total.",
     ["coin", "minimum", "amount", "dynamic"]),
    ("When does recursion become unsafe on a large tree?",
     "A skewed tree can exhaust the call stack. Show an iterative traversal with an explicit stack and discuss depth.",
     ["tree", "stack", "depth", "traversal"]),
])

BANKS["Accenture"].extend([
    ("How would you roll out a new dashboard to a hesitant client?",
     "Run a pilot with a small user group. Compare task completion times, collect feedback and agree on rollout criteria.",
     ["pilot", "user", "feedback", "time"]),
    ("How would you investigate missing records after a migration?",
     "Compare counts by partition, find missing IDs, inspect transformation logs and rerun affected batches safely.",
     ["count", "id", "migration", "log"]),
    ("What would you do when two teams give conflicting estimates?",
     "Check scope and dependencies with both teams. Present a range, assumptions and a date for revisiting uncertainty.",
     ["scope", "estimate", "team", "risk"]),
    ("How would you choose between a nightly batch and a live API?",
     "Ask how fresh the data must be, compare costs and explain failure recovery for each option.",
     ["batch", "api", "latency", "cost"]),
    ("How would you make a status report useful to a busy stakeholder?",
     "Open with the decision needed. State progress against the goal, the biggest risk and who owns the next action.",
     ["risk", "decision", "progress", "action"]),
    ("Tell me about a process you automated.",
     "Describe the repetitive task, the rule you encoded, exception handling and time saved against a baseline.",
     ["task", "time", "exception", "result"]),
])

BANKS["Amazon"].extend([
    ("Design a queue for sending order notifications.",
     "Persist events, retry transient failures with backoff and use an event ID to deduplicate deliveries. Monitor queue age.",
     ["queue", "event", "retry", "id"]),
    ("How would you handle a hot product key in a cache?",
     "Measure traffic by key, replicate reads and spread expiry times. Explain how stale stock is checked at purchase.",
     ["cache", "key", "read", "stock"]),
    ("How would you estimate storage for purchase events?",
     "Multiply daily orders by events per order and bytes per event. Include retention and replicas. State the units.",
     ["storage", "event", "bytes", "replica"]),
    ("Find a pair of product prices equal to a budget.",
     "Scan once and look up the complement in a set before inserting the current price. Test two equal prices.",
     ["set", "complement", "price", "linear"]),
    ("Tell me about a decision you reversed after seeing customer data.",
     "Name your assumption, the signal that contradicted it, what you changed and the customer outcome.",
     ["customer", "data", "decision", "result"]),
    ("How would you keep stock accurate during simultaneous checkouts?",
     "Use an atomic conditional decrement when stock is sufficient. Check affected rows and handle duplicate requests.",
     ["stock", "atomic", "request", "update"]),
])

BANKS["Microsoft"].extend([
    ("How would you build keyboard navigation for search suggestions?",
     "Keep focus on the input, expose the active option, support arrows, Enter and Escape, and test with a screen reader.",
     ["focus", "keyboard", "option", "test"]),
    ("How do you prevent stale search results replacing newer ones?",
     "Assign a sequence ID to requests and render only the latest response. Cancel unnecessary work and test reversed responses.",
     ["request", "response", "cancel", "test"]),
    ("How would you merge calendar availability across time zones?",
     "Normalize instants, sort intervals and merge overlaps. Convert back for display and test daylight saving transitions.",
     ["interval", "sort", "time", "overlap"]),
    ("How would you detect circular build dependencies?",
     "Model dependencies as a graph. Remove nodes with zero incoming edges and check whether any nodes remain.",
     ["graph", "edge", "cycle", "node"]),
    ("How would you test a file sync feature on a slow connection?",
     "Interrupt a transfer, retry it and compare file contents. Include concurrent edits, large files and low disk space.",
     ["file", "retry", "test", "transfer"]),
    ("Tell me about improving accessibility after user feedback.",
     "Explain the barrier, the change you made, how you checked it with users and one remaining limitation.",
     ["user", "feedback", "test", "accessibility"]),
])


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
