# Scoring Rubric (Zero-Base, 0–100)

> **Core Principles:**
> 1. **Zero-Base Earned Content Marks:** Every question starts at **`0/100`**, never a charity baseline like `36` or `50`. Empty, `"nothing"`, `"i don't know"`, or nonsensical answers earn **`0–18/100`**.
> 2. **Honest Signal Boundaries:** Confidence and Body Language reflect **observable audio/video signals** strictly as practice feedback — never judgments of emotion or personality. If audio or camera visibility is insufficient, the dimension reports **`Unmeasured`** instead of guessing a number.
> 3. **Anti-Inflation Overall Cap:** Strong camera posture or speaking pace alone **cannot** give a passing score (`55+`) when technical/relevance answers fail (`content_avg < 25` caps `overall <= content_avg + 8`; `content_avg < 40` caps `overall <= content_avg + 14`).

---

## Overall Score Formula

| Dimension | Overall Weight | Source |
|---|---|---|
| **Technical Depth** | `35%` | Expected-keyword coverage, technical mechanism, reasoning & proof (+ LLM semantic check when configured) |
| **Relevance to Role** | `25%` | Prompt alignment, matched expected concepts, role/resume grounding |
| **Confidence (Delivery)** | `20%` | Deterministic browser audio timing & word counts |
| **Body Language (Presence)** | `20%` | Deterministic on-device MediaPipe landmarks (never uploaded) |

*(If a delivery or vision dimension is `Unmeasured`, weights re-normalize across measured dimensions — still subject to the anti-inflation cap.)*

---

## 1. Per-Question Keyword Match & Correctness Verdicts

Every planned question generated in `backend/app/services/question_gen.py` carries:
- **`expected_keywords`**: 5–8 specific concepts, tools, or STAR elements a strong answer should cover.
- **`ideal_answer_hint`**: 1–2 sentence strong reference answer outline displayed inside the report.

| Verdict | Score Band | Criteria |
|---|---|---|
| **`Unanswered / No Substance`** | `0–5` | Blank, `< 4` words, `"nothing"` / `"idk"` / `"skip"`, or repetitive gibberish |
| **`Off-topic / Incorrect`** | `6–21` | Zero expected concepts matched or disconnected from the prompt/role |
| **`Weak / Incomplete`** | `22–44` | Shallow 1-liner or missing core mechanisms/trade-offs |
| **`Partially Correct`** | `45–69` | Covers ~40–60% of expected concepts, missing depth or proof |
| **`Correct`** | `70–95` | Matches `≥ 42%` of expected concepts with concrete reasoning/metrics |

Deterministic earned points per turn (before optional LLM semantic grading):
- **Expected Concept Match:** up to `46 pts` (stem-aware matching: e.g. `caching` matches `cache`, `tests` matches `test`)
- **Reasoning & Mechanisms:** up to `24 pts` (causal logic, trade-offs, debugging steps, edge cases)
- **Concrete Proof & Metrics:** up to `20 pts` (resume project/skill grounding + measurable numbers)
- **Structure / Substance:** up to `10 pts`

---

## 2. Confidence — Audio Delivery Signals (0–100)

| Factor | Weight | Target Range | What Reduces Score |
|---|---|---|---|
| **Speaking pace (WPM)** | `30%` | `120–160 WPM` | `< 110` (slow) or `> 165` (rushing) |
| **Filler word rate** | `30%` | `≤ 1.2%` of words | Frequent `um`, `uh`, `like`, `basically`, `actually` |
| **Long pauses (`> 2.5 s`)** | `20%` | `0–1` per answer | Multiple extended mid-answer freezes |
| **Vocal steadiness (CV)** | `20%` | `0.20–0.55` | Flat/inaudible or erratic volume drops |

**Threshold:** At least **`15` spoken words** and **`6 s`** of voiced audio (`word_count >= 8` and `duration >= 3s` in a measured turn). Otherwise marked **`Unmeasured`**.

---

## 3. Body Language — On-Device Camera Signals (0–100)

| Factor | Weight | Observable Proxy | Target |
|---|---|---|---|
| **Camera eye contact** | `35%` | Iris offset ratio + head yaw/pitch within ±15° | `≥ 75%` |
| **Posture alignment** | `25%` | Level shoulders (`< 11°` tilt) | `≥ 80%` |
| **Head stability** | `15%` | Frame-to-frame nose variance | `≥ 75%` |
| **Safe framing** | `15%` | Head centered horizontally with proper headroom | `≥ 80%` |
| **Calmness (fidgets)** | `10%` | Abrupt large upper-body shifts | `0–2` shifts |

**Threshold:** Valid face detected in **`≥ 20%`** of answer frames. Otherwise marked **`Unmeasured`**.

---

## 4. Proctoring & Session Integrity Events

Tracked continuously inside `InterviewRoomPage.jsx` and surfaced in both **ReportPage** and **HistoryPage**:
- **`F11` pressed:** Immediately exits fullscreen, stops audio/recording inputs, locks the session from edits, and logs `f11_violation`.
- **Fullscreen exit (`Esc` / browser exit):** Immediately pauses interview and logs `fullscreen_exit`; 2nd exit locks the session.
- **Tab switch / Minimize (`visibilitychange`):** Logged as `tab_hidden`.
- **Window focus loss (`blur`):** Logged as `window_blur`.
- **Copy / Paste / DevTools shortcuts (`F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`):** Blocked and logged as `copy_blocked` / `paste_blocked` / `shortcut_blocked`.
