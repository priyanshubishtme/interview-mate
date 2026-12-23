"""Original drills based on candidate accounts linked in the study guide."""
import re

from app.services.live_bank import CASES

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
        ("Given an array and a positive integer k, split the array into consecutive chunks of at most k elements. Keep any partial final chunk. Example: [1,2,3] and k=2 returns [[1,2],[3]].",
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
        ("Given a nonempty integer array, return the maximum sum of a nonempty contiguous subarray in linear time. Example: [-3, 4, -1, 2] returns 5. For [-5, -2], return -2.",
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
        ("Given a rectangular grid of open (0) and blocked (1) cells, return the fewest orthogonal moves from the top left to the bottom right, or -1 if unreachable. Example: [[0,1],[0,0]] returns 2.",
         "Use breadth-first search. Mark cells visited on enqueue and track distance. Test unreachable targets.", ["queue", "visited", "distance", "path"]),
        ("Implement an LRU cache of positive capacity with average constant-time get and put. Return -1 on a miss. Reads and updates refresh recency. Example: at capacity 2, put A=1, put B=2, get A, put C=3. Now get B returns -1.",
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
    ("Given a string, return its longest substring without repeated characters. Break ties by earliest start and return an empty string for empty input. Example: abba returns ab.",
     "Track last indices and move the left boundary past a duplicate only if it is inside the current window. Trace abba.",
     ["window", "index", "duplicate", "length"]),
    ("How many paths cross an obstacle grid moving only down or right?",
     "Set blocked cells to zero. Each free cell sums its upper and left neighbors. Initialize the start if free.",
     ["grid", "sum", "path", "dynamic"]),
    ("Given a nondecreasing integer array and a target, return its first zero-based index in logarithmic time or -1 if absent. Example: [1,2,2,4] and 2 returns 1.",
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
    ("Given integer prices and a budget, return any two distinct zero-based indices whose prices sum to the budget, or an empty list. Example: [4,2,4] and 8 returns [0,2].",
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



# The example and solution stay together in the UI, workbook and live bank.
_EXTRA = {
    "TCS": [
        ("Given a list of integers, move zeros to the end in place without changing the order of other items. Example: [0,4,0,2] becomes [4,2,0,0].", "Write nonzero values at a moving index, then fill the remaining slots with zeros. Use linear time and constant extra space.", ["index", "linear", "zero", "space"]),
        ("Given a positive decimal integer, return the sum of its digits without converting it to a string. Example: 208 returns 10.", "Add the remainder modulo ten and divide by ten using integer division. Repeat until zero.", ["remainder","modulo","divide","zero"]),
        ("Given two strings, return their longest common prefix, or an empty string if there is none. Example: flight and flip return fli.", "Compare corresponding characters until the first mismatch or the end of the shorter string. Return the prefix ending before that index.", ["compare","index","prefix","length"]),
        ("How would you distinguish a primary key from a unique constraint in SQL?", "A primary key identifies each row and disallows nulls. A table can have several unique constraints. Check how your database handles nulls.", ["unique","primary","null","row"]),
        ("Why might a Java program throw a null pointer exception only in production?", "Compare input data and configuration, reproduce the failing path with a missing value and enforce an explicit contract at the boundary.", ["input","null","test","configuration"]),
        ("Tell me about handing a project over to a new teammate.", "Describe a setup obstacle, a reproducible example, and how you confirmed the teammate could run a test independently.", ["setup","example","test","team"]),
    ],
    "Cognizant": [
        ("Given two unsorted integer arrays, return their distinct intersection in the order of the first array. Example: [3,2,3,1] and [2,3] return [3,2].", "Build a set from the second array. Scan the first and remove each match after emitting it. Expected linear time.", ["set","match","remove","linear"]),
        ("Given an ASCII string, return its run-length encoding as character-count pairs. Example: aaabbca returns a3b2c1a1. Empty input returns an empty string.", "Track the current character and count. Emit on change and flush the last run after the loop.", ["character","count","last","loop"]),
        ("Given a list of integer readings, return the first zero-based index where the sum to the left equals the sum to the right. Return -1 if none exists. Example: [2,4,2] returns 1.", "Compute the total once. At each index compare the left sum with total minus left minus current. Then update left.", ["sum","total","index","linear"]),
        ("How would you diagnose an API returning valid JSON with the wrong values?", "Check a known input against the stored row, inspect field mapping and caching, then add a contract test for the response.", ["mapping","cache","test","input"]),
        ("How does a shallow copy differ from a deep copy in Python?", "Show a nested list. A shallow copy shares inner objects, while a deep copy recursively copies them. Mutate an inner list to demonstrate.", ["nested","list","copy","object"]),
        ("Tell me about explaining a technical constraint to a client who needed a quick fix.", "Name the deadline and risk. Present two options, explain what the client chose and how you verified the outcome.", ["client","risk","option","result"]),
    ],
    "Infosys": [
        ("Given positive integers and a positive target, return the minimum length of a contiguous subarray whose sum reaches the target, or 0 if none exists. Example: [2,3,1,2,4,3] and 7 return 2.", "Extend the right edge and shrink the left while the sum qualifies. Positive values make this sliding window linear.", ["window","sum","positive","linear"]),
        ("Given a string of round and square brackets, return whether every bracket closes in the correct order. Example: ([]) is valid and ([)] is invalid. Empty input is valid.", "Push opening brackets onto a stack. Reject a mismatched close or an empty pop. Require an empty stack at the end.", ["stack","empty","push","match"]),
        ("Given an array of daily prices, return the largest profit from one buy followed by one sale. Return zero if no profitable sale exists. Example: [8,2,6,1] returns 4.", "Track the minimum price seen so far and the best difference at each step. A descending list returns zero.", ["minimum","difference","profit","linear"]),
        ("When does memoization help a recursive solution?", "Show repeated states in a recurrence. Identify a complete cache key and compare the number of unique states with the recursion tree.", ["state","cache","key","recursion"]),
        ("How would you test a solution that times out only on large inputs?", "Construct a worst-case input, count dominant operations, profile the hot loop and compare scaling after the change.", ["input","loop","profile","time"]),
        ("Tell me about a time your first algorithm was wrong.", "Give a failing example, identify the broken assumption, explain the revised invariant and add a regression test.", ["example","assumption","test","algorithm"]),
    ],
    "Accenture": [
        ("Given a list of invoice amounts in paise, return the running totals in order. Refunds are negative. Example: [500,-100,50] returns [500,400,450].", "Accumulate an integer sum and append it after each amount. Check empty input and refunds larger than the balance.", ["sum","integer","refund","append"]),
        ("Given a sequence of ticket IDs, return each duplicated ID once in order of its second occurrence. Example: [A,B,B,A,B] returns [B,A].", "Count IDs in a map. Emit only when the count reaches two, ignoring later repeats.", ["count","map","order","duplicate"]),
        ("Given a list of integer task durations and a positive limit, return the number of tasks strictly exceeding the limit. Example: [2,5,8,5] with limit 5 returns 1.", "Scan once and increment a counter for values greater than the limit. Test equality and empty input.", ["count","limit","greater","test"]),
        ("How would you define success for a customer-support automation pilot?", "Pick a baseline, a target such as resolution time and a guardrail such as reopened tickets. Agree on a review date.", ["baseline","time","ticket","target"]),
        ("How would you plan a rollback for a schema migration?", "Keep old readers compatible, back up existing data and rehearse restoration. Define a failure threshold before switching traffic.", ["backup","restore","schema","test"]),
        ("Tell me about a request you declined to protect a deadline.", "Explain the consequence, what you offered instead, who agreed and whether the reduced scope met the goal.", ["deadline","scope","goal","team"]),
    ],
    "Amazon": [
        ("Given an array of order values and an integer k between 1 and its length, return the largest sum of any k consecutive values. Example: [2,1,7,3] and 2 return 10.", "Sum the first window, then add the incoming value and subtract the outgoing value. Track the maximum in linear time.", ["window","sum","maximum","linear"]),
        ("Given nonnegative package weights in dispatch order and a positive truck capacity, return the minimum trips without reordering or splitting packages. Return -1 if a package is too heavy. Example: [3,4,2] and 6 return 2.", "Fill each truck with the longest prefix that fits. Start a new trip when the next package exceeds capacity. Empty input needs zero trips.", ["greedy","capacity","prefix","order"]),
        ("Given a list of timestamps sorted in whole seconds, return the most arrivals in any half-open 60-second interval. Example: [0,30,59,60] returns 3.", "Move a left pointer while the gap is at least 60. Take the maximum window length ending at each arrival.", ["window","pointer","maximum","time"]),
        ("How would you protect checkout when a recommendation service slows down?", "Set a timeout, isolate resources and show a fallback. Monitor checkout errors and test the degraded path.", ["timeout","fallback","error","test"]),
        ("How would you measure whether faster delivery estimates helped customers?", "Compare promise accuracy, late deliveries and cancellations against a baseline. Segment by region to catch uneven effects.", ["customer","baseline","accuracy","region"]),
        ("Tell me about a time you took responsibility for an incident outside your assignment.", "State the customer impact, how you coordinated with the owner, what you fixed and what changed afterwards.", ["customer","impact","owner","fix"]),
    ],
    "Microsoft": [
        ("Given inclusive meeting intervals, merge all overlapping intervals and return them in ascending order. Example: [[5,7],[1,3],[3,4]] returns [[1,4],[5,7]].", "Sort by start and extend the previous end when the next start is at most that end. Sorting costs O(n log n).", ["sort","start","end","merge"]),
        ("Given a binary tree, return node values by level from left to right. An empty tree returns an empty list. Example: root 4 with children 2 and 7 returns [[4],[2,7]].", "Use a queue. Process the current queue length as one level while adding children for the next.", ["queue","level","child","length"]),
        ("Given a sorted array of unique integers, return the first index where a target could be inserted while preserving order. Example: [1,3,7] and 5 return 2. Use logarithmic time.", "Use binary search over a half-open range. If the midpoint is smaller, move the lower bound past it. Otherwise lower the upper bound.", ["binary","search","index","bound"]),
        ("How would you design undo and redo for a text editor?", "Store reversible operations on two stacks. Undo moves an operation to redo. A new edit clears the redo stack. Discuss memory limits.", ["stack","undo","redo","memory"]),
        ("How would you investigate an intermittent crash after a software update?", "Group crash signatures by version, compare affected environments, isolate the change and roll back if impact warrants it.", ["version","crash","change","impact"]),
        ("Tell me about incorporating a different perspective into a design review.", "Name the initial assumption, what a reviewer challenged, how you tested both designs and what the team chose.", ["review","test","design","team"]),
    ],
}
for _company, _questions in _EXTRA.items():
    BANKS[_company].extend(_questions)


BANKS.update({
    "Google": [
        ("Given a sorted list of distinct integers, group consecutive runs into inclusive pairs. Example: [1,2,4] returns [[1,2],[4,4]].",
         "Keep the run start. Emit a pair at each gap and flush the last run. Empty input gives no pairs.", ["gap", "start", "end", "linear"]),
        ("Return the shortest prefix of a word that no other word in a list starts with, or null if none exists. Example: for dog in [dog,dot,cat], return dog.",
         "Count prefix visits in a trie. Read until the first count of one. Test a word that is a prefix of another.", ["prefix", "count", "trie", "visit"]),
        ("Return the number of distinct islands of land in a binary grid using edge adjacency. Example: [[1,0],[0,1]] returns 2.",
         "Start a flood fill at each unseen land cell. Mark cells as visited and count starts. Diagonals stay separate.", ["queue", "visited", "neighbor", "grid"]),
        ("Search suggestions lag only for popular prefixes. What would you measure first?",
         "Break latency down by prefix and region. Check cache misses and fan-out before proposing a precomputed top list.", ["latency", "cache", "prefix", "region"]),
        ("How would you estimate the storage needed for a week of map updates?",
         "State the daily update count, average bytes and replication factor. Multiply by seven and allow for indexes.", ["bytes", "replication", "index", "estimate"]),
        ("How would you verify a ranking change before expanding a rollout?",
         "Define a success metric and a latency guardrail. Compare a small cohort with a control and set a rollback threshold.", ["control", "latency", "metric", "rollback"]),
        ("Tell me about a time you abandoned an elegant design after seeing user feedback.",
         "Explain the friction, the simpler approach you tried and how you validated it.", ["feedback", "user", "change", "test"]),
        ("Describe a time you had to defend an estimate with incomplete data.",
         "Name the unknown, explain your bounds and show how a measurement changed your recommendation.", ["estimate", "risk", "data", "result"]),
    ],
    "Atlassian": [
        ("Given a map of issue IDs to prerequisite IDs, return whether all issues can be completed. All prerequisites are keys. Example: A needs B and B needs A returns false.",
         "Track remaining dependency counts and process zero-count nodes. A short processed count implies a cycle.", ["cycle", "queue", "dependency", "count"]),
        ("Given an ordered stream of issue IDs, keep only the last occurrence of each in chronological order. Example: [A,B,A,C] returns [B,A,C].",
         "Scan backwards with a set and reverse the collected list. Check an empty stream.", ["reverse", "set", "order", "linear"]),
        ("Given sorted edit times in minutes, split sessions at gaps greater than 5. Return the session count. Example: [1,6,12] returns 2.",
         "Return zero for empty input. Count the first edit plus adjacent gaps over five. Test the boundary.", ["gap", "adjacent", "empty", "boundary"]),
        ("How would you prevent two teammates from silently overwriting an issue description?",
         "Submit the version with edits and reject stale writes. Offer a diff and retry after reconciliation.", ["version", "conflict", "retry", "merge"]),
        ("A board with thousands of cards loads slowly. How would you isolate the bottleneck?",
         "Time the query, network and render phases separately. Test pagination and virtual rendering with a large board.", ["render", "query", "network", "pagination"]),
        ("How would you design notification delivery for a busy team across time zones?",
         "Queue events per recipient, respect local quiet hours, batch low-priority messages and deduplicate retries.", ["queue", "batch", "time", "retry"]),
        ("Tell me about a decision you documented for remote colleagues.",
         "Identify the context they lacked. Compare alternatives, record the decision and describe the response.", ["context", "decision", "team", "feedback"]),
        ("Describe a disagreement about what to include in a sprint.",
         "Explain the goal, how you compared risks and what you agreed to postpone.", ["goal", "risk", "priority", "result"]),
    ],
    "Adobe": [
        ("Run-length encode a string as pairs of character and count. Example: aabbba returns [[a,2],[b,3],[a,1]].",
         "Track the current character and count. Flush on a change and after the final character. Handle empty input.", ["count", "character", "change", "linear"]),
        ("Rotate a nonempty square pixel matrix clockwise by 90 degrees in place. Example: [[1,2],[3,4]] returns [[3,1],[4,2]].",
         "Transpose across the diagonal, then reverse each row. Show the corner mapping and constant extra space.", ["transpose", "reverse", "row", "space"]),
        ("Given a nonempty binary mask, return the smallest inclusive rectangle around all ones as top, left, bottom, right or null if empty of ones. Example: [[0,1],[1,0]] returns [0,0,1,1].",
         "Scan each cell and update the four extrema for ones. Return null if no cell matched.", ["minimum", "maximum", "row", "column"]),
        ("How would you implement undo and redo in a drawing tool with a memory budget?",
         "Keep reversible commands and periodic snapshots. Invalidate redo after a new operation and cap the retained history.", ["command", "history", "snapshot", "memory"]),
        ("Which tests would catch a font substitution bug in a document exporter?",
         "Use fixtures for missing fonts, multiple scripts and line wrapping. Compare rendered pages and extracted text.", ["font", "test", "render", "text"]),
        ("How would you keep a large preview responsive while a user drags a slider?",
         "Render a smaller preview, cancel obsolete tasks and schedule full quality when the user releases the control.", ["preview", "cancel", "render", "quality"]),
        ("Tell me about a time accessibility changed a design you shipped.",
         "Describe a barrier, a keyboard or screen reader check and how you verified the change.", ["keyboard", "user", "test", "change"]),
        ("Describe a trade-off you made between visual fidelity and speed.",
         "Give the performance constraint, the visible cost and the benchmark that supported your choice.", ["speed", "quality", "benchmark", "result"]),
    ],
})


# Each scenario pairs the spoken prompt with observable answer evidence.
SCENARIOS = {
    "hr": [
        ("Which part of this role matches the work you want to do next?", "Connect a responsibility to a specific example and a learning goal.", "role example goal"),
        ("How did you respond when feedback changed your priorities?", "Give the original priority, the feedback and one concrete change.", "feedback priority change"),
        ("Tell me about a commitment you had to renegotiate.", "Explain the risk, who you told and the revised agreement.", "risk deadline team"),
        ("When did you ask for help instead of continuing alone?", "Name the blocker, what you tried and what you learned.", "help tried learned"),
        ("What would you aim to accomplish in your first month?", "Identify a user, an early task and a way to check progress.", "user task feedback"),
        ("Which working habit are you actively improving?", "State a habit, a recent example and your measure of progress.", "example practice progress"),
        ("Describe a time you gave someone difficult feedback.", "Describe the behavior, impact and next action you agreed on.", "feedback impact action"),
    ],
    "communication": [
        ("A customer asks why a release is delayed. Give your actual reply.", "Acknowledge the delay, explain the impact and commit to the next update.", "delay impact update"),
        ("Explain a cache to a colleague who has never written code.", "Give an analogy and show how an old copy can go stale.", "copy faster stale"),
        ("Your manager asks you to make an app faster. What would you ask first?", "Identify a user journey, a baseline and an agreed target.", "user time target"),
        ("Hand over an unresolved bug to the next shift in three sentences.", "Describe the failure, evidence gathered and next test.", "error logs test"),
        ("A teammate interrupts your proposal with an objection. How do you respond?", "Restate the concern and propose an experiment both sides can accept.", "concern test agree"),
        ("Explain a change in scope to a client without using technical terms.", "Name the goal, what will change and what decision you need.", "goal change decision"),
        ("Give a short status update after a service recovers.", "Cover impact, current status and what you will monitor.", "impact restored monitor"),
    ],
    "SQL": [
        ("Why might a LEFT JOIN drop customers after you add a filter?", "Explain how a WHERE condition rejects NULLs and move the filter into ON.", "where null join"),
        ("How would you return the latest order per customer when timestamps tie?", "Partition by customer and order by timestamp then a unique ID. Filter row number one.", "partition order id"),
        ("An aggregate doubles after a join. How would you debug it?", "Check the grain and count matches per key. Aggregate child rows before joining.", "count key aggregate"),
    ],
    "Python": [
        ("Why can a Python function remember items from a previous call?", "Show a mutable default list and replace it with None and a fresh list.", "default list none"),
        ("How would you process a log larger than memory in Python?", "Stream lines with a file iterator and aggregate incrementally.", "file iterator memory"),
        ("When would you use a context manager around a file?", "Explain with, closing the file and behavior on exceptions.", "with close exception"),
    ],
    "JavaScript": [
        ("Why can an older search response replace a newer result?", "Trace asynchronous requests and guard by request ID or abort stale requests.", "request abort response"),
        ("What runs first after synchronous code, a resolved promise callback or a zero-delay timer?", "Explain the microtask queue and the next timer task.", "promise microtask timer"),
        ("Why might editing a nested property change two copies of an object?", "Explain shared references after a shallow copy and copy the changed path.", "reference shallow copy"),
    ],
    "Testing": [
        ("How would you test a discount that starts at exactly midnight?", "Control the clock and time zone and check values either side of the boundary.", "clock zone boundary"),
        ("A test only fails in the full suite. How would you isolate it?", "Shuffle the order, narrow the failing pair and reset shared state.", "order state reset"),
        ("Which checks belong in a checkout integration test?", "Use realistic data and verify order persistence on success and rollback on failure.", "order failure rollback"),
    ],
    "System design": [
        ("A queue grows faster than workers drain it. What would you change?", "Compare arrival rate and throughput, identify bottlenecks and bound retries.", "rate queue retry"),
        ("How would you keep inventory correct during a flash sale?", "Use conditional updates or reservations, expire holds and deduplicate retries.", "update reservation retry"),
        ("How would you roll out a new schema without downtime?", "Expand first, backfill, switch reads and remove old fields after verification.", "backfill read rollback"),
    ],
}


def tailor(items, config, resume, live=False, generated=False):
    def place(index, row, label, category):
        prompt, hint, terms = row
        item = items[index]
        item.text = prompt
        item.source_evidence = label
        item.category = category
        item.expected_keywords = terms.split()
        item.ideal_answer_hint = hint
        item.max_followups = int(category == "technical")

    def sequence(name):
        pool = SCENARIOS[name]
        offset = (int(live) + ["junior", "mid", "senior"].index(config.difficulty)) % len(pool)
        return pool[offset:] + pool[:offset]

    # Reserve different exercises for the study sheet and the live session.
    people_focus = config.focus in ("hr", "communication")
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
        item.text = f"The job asks for “{requirement}”. Give an example from {subject} and explain your contribution."
        item.expected_keywords = ([skill] if skill else []) + ["built", "because", "result", "test"]
        item.ideal_answer_hint = "Connect one requirement to a real task. Describe your decision, why you made it and how you checked the result."
        item.source_evidence = "Job description and resume"
        item.max_followups = 1
        if live:
            item.text = f"The role asks for “{requirement}”. How would you use {subject} to deliver a first result, and what would you check?"
            item.expected_keywords = ([skill] if skill else []) + ["plan", "test", "result", "feedback"]
            item.ideal_answer_hint = "Use a specific prior example to propose a first step and a measurable check."
        # A four-question round may leave only a single slot for both skill and company.
        if people_focus:
            item.source_evidence = config.focus
            if config.focus == "hr":
                item.text = (f"The role asks for “{requirement}”. What feedback about {subject} helped you grow?" if live
                             else f"Which part of “{requirement}” motivates you, and how does {subject} relate?")
                item.expected_keywords = ["feedback", "change", "result"] if live else ["motivation", "experience", "role"]
                item.ideal_answer_hint = ("Give the feedback, the change you made and the result." if live
                                          else "Link one requirement to a real example and your motivation.")
            else:
                audience = "a customer who is concerned about delivery" if live else "a new teammate"
                item.text = f"Explain “{requirement}” to {audience}. Use {subject} as an example."
                item.expected_keywords = ["goal", "example", "impact", "next"]
                item.ideal_answer_hint = "Use plain language, explain the impact and propose one next step."
    combine_skill_with_job = config.skill and config.company and len(slots) == 1
    if live and config.skill and slots and not combine_skill_with_job:
        # Keep one concrete skill exercise alongside the case study.
        place(slots.pop(0), (f"Suppose {CASES[config.skill]}. Which {config.skill} tools would you use to reproduce the problem?",
              "Name one relevant tool, the input you would use and the evidence you would collect.",
              f"{config.skill.lower()} reproduce input test"), config.skill, "technical")
    if not live and config.skill and slots and not combine_skill_with_job:
        for row in sequence(config.skill)[:max(1, len(slots) // 3)]:
            place(slots.pop(0), row, config.skill, "technical")
    if people_focus and not combine_skill_with_job and not live:
        for row in sequence(config.focus)[:max(1, len(slots) - int(bool(config.company)))]:
            if slots:
                place(slots.pop(0), row, config.focus, "behavioral")
    if config.company and slots:
        bank = BANKS[config.company]
        context = (jd + " " + resume.raw_text).lower()
        def rank(row):
            behavioral = row[0].startswith(("What would", "Tell me", "Describe"))
            priority = int((behavioral and people_focus) or config.focus == ("behavioral" if behavioral else "technical"))
            return -10 * priority - sum(
            word in context for word in re.findall(r"sql|java|python|array|team|project|payment", row[0].lower()))
        ranked = sorted(bank, key=rank)[int(live)::2]
        take = min(len(ranked), 1 if people_focus else max(1, len(slots) // 2))
        for pos, (question, hint, keywords) in zip(slots[-take:], ranked):
            item = items[pos]
            item.category = "behavioral" if question.startswith(("What would", "Tell me", "Describe")) else "technical"
            item.text = question
            item.source_evidence = f"{config.company} practice bank • original exercise"
            item.expected_keywords = keywords
            item.ideal_answer_hint = hint
            item.max_followups = 1
    if combine_skill_with_job:
        # The job question is a better fit for the skill than an unrelated company problem.
        job_question = items[1]
        if config.skill.lower() not in job_question.text.lower():
            job_question.text += f" Use an example involving {config.skill}."
        if config.skill.lower() not in [word.lower() for word in job_question.expected_keywords]:
            job_question.expected_keywords.append(config.skill.lower())
        job_question.ideal_answer_hint += f" Explain where {config.skill} fits."
    if live and not generated:
        items[0].text = f"What made you apply for this {config.role} position, and which project shows your fit?"
        items[0].expected_keywords = ["project", "built", "role", "because", *resume.skills[:2]]
        items[0].ideal_answer_hint = "Connect a responsibility in the role to a project. Explain your contribution and the outcome."
        items[-1].text = "Before we wrap up, what would you like to know about the team or its goals?"
    if people_focus and not any(q.source_evidence == config.focus for q in items[1:-1]):
        intro = items[0]
        intro.source_evidence = config.focus
        if config.focus == "hr":
            intro.text = (f"What would make your first month as a {config.role} successful?" if live
                          else f"What draws you to this {config.role} position?")
            intro.expected_keywords = ["goal", "team", "learn", "role"]
            intro.ideal_answer_hint = "Name a concrete goal and connect it to the team's needs."
        else:
            audience = "a customer" if live else "a new teammate"
            intro.text = f"Introduce yourself as a {config.role} to {audience} in two sentences."
            intro.expected_keywords = ["role", "help", "example", "team"]
            intro.ideal_answer_hint = "Say what you do and give one example suited to the listener."
    for item in items:
        if not config.followups:
            item.max_followups = 0
        if item.category == "technical" and not generated:
            if config.difficulty == "senior" and item.order % 3 == 0:
                item.text += " What failure mode would change your approach?"
                item.ideal_answer_hint += " Name a realistic failure and a mitigation."
            elif config.difficulty == "junior" and item.order % 3 == 0:
                item.text += " Walk through one small example."
                item.ideal_answer_hint += " Trace a small input or describe a specific case."
    return items
