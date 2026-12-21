# Scoring Rubric (0–100, Observable Signals Only)

> **Core Principle:** Confidence and Body Language are presented strictly as **practice feedback based on observable audio/video signals** — never as judgments of emotion, honesty, intelligence, or personality. If a signal could not be reliably measured (e.g. mic blocked, face out of frame, poor lighting, too little speech), the app displays **`Not measured`** with the exact reason rather than guessing a number.

---

## 1. Confidence — Delivery Signals (0–100)

*Computed deterministically in the browser from audio & transcript timing — no LLM guessing needed for the numbers.*

| Signal | Weight | Target Range (Full Points) | What Reduces Score |
|---|---|---|---|
| **Speaking pace (WPM)** | 30% | `120–160 WPM` | `< 90` (very slow) or `> 195` (rushing) |
| **Filler words** (`um`, `uh`, `like`, `you know`, `basically`, `actually`) | 30% | `≤ 1.5%` of words | `> 4%` of spoken words |
| **Long pauses** (`> 2.5 s` silence mid-answer) | 20% | `0–1` per answer | Frequent `> 3.5 s` freezes |
| **Voice steadiness** (RMS volume coefficient of variation during voiced speech) | 20% | Balanced dynamic range (`CV 0.20–0.55`) | Extremely flat/quiet or erratic shouting/drop-offs |

**Minimum data threshold:** At least `20` spoken words and `10 s` of active audio. Otherwise mark **`Not measured`** (*"Not enough spoken audio to estimate delivery signals."*).

**Evidence format:** Exact timestamp, e.g. *"03:18 — 4 filler words ('um', 'like') in one 18-second explanation"* + **one concrete fix** (e.g., *"Pause silently for 1 beat instead of filling transitions with 'um'"*).

---

## 2. Technical Depth (0–100)

*Evaluated by the LLM against the specific question, job role, and difficulty level (`junior` / `mid` / `senior`).*

| Criterion | Weight | 85–100 (Strong) | 60–84 (Solid) | 0–59 (Needs Work) |
|---|---|---|---|---|
| **Correctness** | 35% | Technically accurate with zero major misconceptions | Mostly accurate with minor gaps | Incorrect core concepts or hand-waving |
| **Specificity & Detail** | 30% | Concrete examples, APIs, metrics, or project steps | Names concepts with partial detail | Vague buzzwords with no concrete mechanism |
| **Reasoning & Trade-offs** | 25% | Explains *why*, compares alternatives, notes edge cases | Gives one reasonable justification | States answer without reasoning |
| **Clarity of Structure** | 10% | Logical flow (e.g., problem → approach → result) | Understandable with slight rambling | Hard to follow |

**Minimum data threshold:** At least 1 technical or resume-project question answered.

**Strict Correctness Verdicts & Evidence:**
Every question is graded against both the exact prompt and target domain/resume terminology (`correctness_verdict`: `Correct`, `Partially Correct`, `Off-topic / Incorrect`, or `Unanswered / Too Short`). Non-answers, off-topic remarks, or factual errors are strictly bounded to `10–35 / 100` rather than receiving inflated floor scores. Each competency card displays raw decoded metrics, a `why_it_mattered` impact summary, timestamped evidence quotes, and tailored coaching guidance.

---

## 3. Body Language — Framing & Posture Signals (0–100)

*Computed 100% locally in the browser using `@mediapipe/tasks-vision` (`FaceLandmarker` + `PoseLandmarker` Lite). Never uploaded.*

| Signal | Weight | Observable Proxy | Target |
|---|---|---|---|
| **Camera eye contact** | 35% | Iris offset ratio relative to eye corners + head yaw/pitch within ±15° | `≥ 70%` of answered time |
| **Posture** | 25% | Shoulder tilt angle + vertical head-to-shoulder ratio vs baseline | Upright, level shoulders (`< 8°` tilt) |
| **Head movement** | 15% | Frame-to-frame nose landmark variance (gentle nodding ok, excessive swaying penalized) | Smooth & steady |
| **Fidgeting** | 10% | Sudden large shoulder/upper-body displacement spikes per minute | Minimal abrupt shifts |
| **Framing** | 15% | Face centered in horizontal middle 60% and height 18–55% of frame | Well-framed, head not cropped |

**Minimum data threshold:** Valid face detected in **≥ 20%** of answer frames and average frame brightness above low-light threshold. If pose landmarks are cut off (shoulders out of frame), redistribute Posture/Fidgeting cleanly or note `"Posture not measured — shoulders out of frame"`.

**Framing disclaimer shown in UI:** *"These metrics reflect observable camera signals (lighting, framing, head angle) to help your video setup — they do not judge your personality or emotions."*

---

## 4. Relevance to the Job (0–100)

*Evaluated by the LLM comparing answers against the exact question asked, target job role, optional job description, and verified resume items.*

| Criterion | Weight | Strong | Needs Work |
|---|---|---|---|
| **Directness** | 40% | Directly answers what was asked first | Dodges question or goes off-topic |
| **Role/JD Alignment** | 35% | Connects skills & examples to target role needs | Generic answers unrelated to role |
| **Resume Integrity** | 15% | Accurately explains projects/skills listed on resume | Contradicts or cannot explain listed claims |
| **STAR Fit (Behavioral)** | 10% | Clear Situation, Task, Action, Result | Missing outcome or personal action |

**Evidence & Verdicts:** Each answer shows a `correctness_verdict` badge paired with `evidence_note` explaining what aligned with the role/resume vs. what concrete proof or metric was missing.
