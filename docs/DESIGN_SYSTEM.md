# Visual Design & Motion System

## 1. Reference Analysis

> **Honest note on attachments:** I studied the uploaded screenshot (`media_1797831325035_ffeeaedf.jpg`) and all four pasted design/motion reference prompts (*Main Character Mode*, *Cinematic Luxury*, *Tidewell*, and *Leon Vasari*). The attached screen-recording video (`Screen_Recording_2026-12-21_102813.mp4`) was omitted by the model as an unsupported media format, so I could not inspect its frames directly. If there are specific animations in that video you want matched, describe them or share 2–3 screenshots and I will fold them in.

### What Each Reference Contributes

| Source | Key Visual / Motion Cues | How InterviewMate Uses It |
|---|---|---|
| **Uploaded Screenshot (Primary UI Anchor)** | Crisp ice-blue canvas (`#EFF5FE`–`#F4F8FF`), white rounded cards, vivid royal/cobalt blue (`#2563EB` / `#1D5CFF`) active states & scrubber, soft emerald positive pills, dark translucent `"AI Interviewer"` badge & `"You"` rounded PiP on a large 16:9 video frame, `"Key moments"` horizontal timestamp pills, 4 soft icon cards (`Communication`, `Problem solving`, `Confidence`, `Role relevance`), right transcript rail (`Q1`, `Q2`, `Q3` + quote glyph + tags), vibrant blue gradient `"Overall AI feedback"` card. | Direct blueprint for **Setup**, **Device Check**, and **Report** screens, plus the **video-frame chrome** (role badge, PiP, scrubber, milestone dots). |
| **Cinematic Luxury** | Full-screen dark video stage (`#0B0F17`), radial + linear scrims for readability, glassmorphic pill controls (`rgba(255,255,255,0.06)`, `backdrop-filter: blur(12px)`, `1px` crisp border), smooth reveal curve `cubic-bezier(0.16, 1, 0.3, 1)`, weighted hover CTA scale. | Blueprint for the **Full-Screen Interview Room** so the AI interviewer and candidate camera command total focus with zero visual clutter. |
| **Tidewell** | Editorial restraint, warm off-white option & crisp ink contrast, cobalt/slate accents, smooth hero choreography, rounded media chips inside headlines, generous negative space, `prefers-reduced-motion` discipline. | Guides the **Landing Page** rhythm, headline-to-video-preview transition, subtle card-fan preview of sample report moments, and crisp typography scale. |
| **Leon Vasari** | Cobalt accent (`#1F3FB0`), `1px` structured bordered labels/tags, **masked slide-up text swaps** (avoiding mushy opacity fades), subtle fine paper/film grain texture, sharp transition curve `cubic-bezier(.2,.8,.2,1)`, smooth pointer-tilt card feel. | Powers **live caption transitions**, **question-number/label chips**, **report tab indicator**, and subtle surface grain (`opacity ≤ 0.05` on light, `0.08` on dark) so UI feels crafted, not flat. |
| **Main Character Mode** | Bouncy spring pop-in (`cubic-bezier(.3,1.6,.5,1)`), subtle idle breathing + cursor parallax on the character, floating pill choices, circular SVG **progress ring** around an active status badge. | Powers the **AI interviewer's idle life** (gentle breathing, subtle gaze/head parallax, blink rhythm), **device-check pass chips**, and **speaking/listening turn ring** inside the room. |

*We intentionally do **not** reuse any unrelated external artwork, URLs, or themes (coastal paintings, VHS posters, or life-sim graphics) from the pasted reference prompts.*

---

## 2. Colour Tokens

### Light Workspace (Landing, Setup, Device Check, Report)

```css
--bg-canvas: #f2f6fc;         /* Crisp ice-blue page canvas from screenshot */
--bg-surface: #ffffff;        /* Primary cards & right transcript rail */
--bg-subtle: #e8f0fb;         /* Soft tinted tracks, muted chips */
--bg-paper-warm: #f5f3ef;     /* Optional subtle hero warmth (Tidewell nod) */

--ink-primary: #141a26;       /* Headlines & body (high contrast) */
--ink-secondary: #4e596e;     /* Descriptions & metadata */
--ink-muted: #7a8499;         /* Subtle labels & timestamps */

--brand-primary: #2563eb;     /* Royal blue (screenshot active states, scrubber) */
--brand-deep: #1f3fb0;        /* Cobalt (Leon Vasari nod, hover/focus ring) */
--brand-soft: #e6efff;        /* Active pill fill & icon backgrounds */
--brand-gradient: linear-gradient(135deg, #2563eb 0%, #1f3fb0 100%);

--signal-good: #15803d;       /* Positive tags / check pass text */
--signal-good-bg: #dcfce7;    /* Soft mint chip bg (from screenshot) */
--signal-warn: #b45309;       /* Amber caution text */
--signal-warn-bg: #fef3c7;
--signal-risk: #be123c;       /* Error / permission denied / missing signal */
--signal-risk-bg: #ffe4e6;
--signal-info: #6d28d9;       /* Secondary metric icon accent */
--signal-info-bg: #ede9fe;

--border-hairline: rgba(20, 26, 38, 0.09);
--border-strong: rgba(37, 99, 235, 0.35);
```

### Dark Studio (Full-Screen Interview Room)

```css
--studio-bg: #0b0f17;
--studio-surface: rgba(255, 255, 255, 0.06);
--studio-surface-hover: rgba(255, 255, 255, 0.12);
--studio-border: rgba(255, 255, 255, 0.14);
--studio-ink: #f8fafc;
--studio-muted: rgba(248, 250, 252, 0.68);
--studio-scrim-radial: radial-gradient(circle at center, transparent 0%, rgba(0, 0, 0, 0.38) 100%);
--studio-scrim-bottom: linear-gradient(to top, rgba(6, 9, 15, 0.85) 0%, rgba(6, 9, 15, 0.25) 45%, transparent 100%);
```

---

## 3. Typography

- **Primary Sans (UI & body):** `Plus Jakarta Sans`, fallback `Inter, system-ui, -apple-system, sans-serif`.
  - Clean, modern, matches the crisp legibility of the screenshot and *Cinematic Luxury*.
- **Editorial Display Accent (optional hero italic / pull-quote):** `Newsreader` (400 regular/italic) — sparse editorial warmth inspired by *Leon Vasari*.
- **Numbers & Timestamps:** `font-variant-numeric: tabular-nums` on timers (`02:15`), scores (`84 / 100`), dB/mic meters, and timeline dots.
- **Label Micro-System:** `11px–12px`, `600` weight, `uppercase`, `letter-spacing: 0.08em` for section kickers, status badges (`AI INTERVIEWER`, `NOT MEASURED`, `LIVE`), and Q-badges (`Q1`, `Q2`).

---

## 4. Layout Blueprint by Screen

1. **Landing Page**
   - Clean fixed top nav (`InterviewMate` logo mark, Privacy/How it Works/Rubric links, solid cobalt `Start Mock Interview` button).
   - Vertically balanced hero: glass/tinted status pill, crisp headline with a tiny rounded UI chip inline (*Tidewell* touch), short plain-English subhead, primary CTA + secondary `"How privacy works"` trigger.
   - Interactive mock preview card modeled directly on the uploaded screenshot (interviewer frame, `"You"` PiP, 4 metric pills) with subtle hover tilt (*Leon Vasari*).
   - Compact 3-step visual flow + clear free-tier & privacy callout strip.

2. **Setup Screen**
   - Centered 2-column card layout on `#F2F6FC` canvas:
     - Left: Role preset chips / custom role input, optional Job Description textarea, interview length (`5 min quick` / `10 min standard` / `20 min full`), difficulty (`Junior` / `Mid` / `Senior`).
     - Right: Drag-and-drop Resume upload (`PDF`/`DOCX`), live parsed preview pill showing extracted skills/projects so the user verifies nothing was hallucinated, and primary `Continue to Device Check` button.

3. **Device Check Screen**
   - Large rounded 16:9 live camera mirror with subtle face-framing oval guide + lighting indicator overlay.
   - Right checklist card with 5 live gates (each animates with a spring checkmark when passing):
     1. **Camera** (required to start) — preview + resolution check
     2. **Microphone** (required to start) — live animated level bar + peak test
     3. **Speaker** (recommended) — one-click pleasant chime test
     4. **Lighting & Face Position** (advisory) — browser brightness check + MediaPipe face centering
     5. **Internet Check** (advisory) — latency ping to local backend + simple online check
   - `Enter Full-Screen Interview` CTA stays disabled until **Camera** and **Microphone** both pass.

4. **Interview Room (Full Screen)**
   - `#0B0F17` full-viewport studio canvas.
   - Large centered AI Interviewer stage (soft studio room backdrop, subtle lighting glow, animated lip-synced 2D character rig reacting to **Speaking / Thinking / Listening** states).
   - Top-left glass pill: animated status ring + `AI Interviewer · Speaking/Listening`.
   - Top-right rounded PiP: candidate camera (`"You"` pill bottom-left, subtle border glow turning green when framing/eye-contact ok, amber if no face detected).
   - Top-center subtle warning banner (only shown when needed): fullscreen exited, no face detected, long silence, mic lost, or API retry.
   - Bottom-center live captions with masked slide-up transitions (*Leon Vasari*).
   - Bottom dark translucent control bar (mirroring screenshot scrubber): play/pause audio replay, elapsed timer + question progress dots (`Q1..Qn`), mute mic, captions toggle, exit fullscreen / end interview early.

5. **Report Screen** (Directly mirroring the uploaded screenshot!)
   - Left ~68% column:
     - **Session Replay / Timeline Card** (no uploaded video — uses interactive moment scrubber synced to saved transcript, avatar state notes, and timestamps; if the user optionally keeps a local session blob in memory during the tab session, it never leaves the browser).
     - **Key Moments** row: clickable rounded pills (`02:15 Introduction`, `06:42 Project Deep Dive`, etc.) with active cobalt outline.
     - **Performance Overview**: 4 clean white cards (`Confidence`, `Technical Depth`, `Body Language`, `Relevance`) with pastel rounded icon tiles, score out of `100` (or `Not measured` badge), one-line signal summary, and clickable drill-down.
   - Right ~32% column:
     - Scrollable **Q&A Transcript Cards** (`Q1`, `Q2`, `Q3`…) with quote glyph, exact candidate quote snippet, green/amber observation tags (`Clear structure`, `High filler rate`, etc.), and one concrete fix per question.
     - Pinned bottom **Overall AI Feedback** royal-blue gradient card with summary takeaways + `Download Report (JSON / Print PDF)` & `Practice Again` actions.

---

## 5. Motion Tokens & Reduced Motion

```css
--ease-crisp: cubic-bezier(0.2, 0.8, 0.2, 1);     /* Masked text slides, tab indicator, panel shifts */
--ease-reveal: cubic-bezier(0.16, 1, 0.3, 1);     /* Hero & card reveals */
--ease-spring: cubic-bezier(0.3, 1.6, 0.5, 1);    /* Checkmark pops, chips, turn badges */
```

- **Signature motion rules:**
  - Prefer `transform` and `clip-path` mask slides over pure opacity fades where text swaps (captions, question title, tab underline).
  - Animate `transform`/`opacity` only (60fps GPU-friendly).
  - Avatar breathing: slow ~4s sine cycle; blinking: natural randomized 3–6s intervals; mouth visemes driven by `edge-tts` `WordBoundary` + Web Audio RMS envelope.
  - **`prefers-reduced-motion: reduce`**: disables parallax, spring overshoot, bouncing animations, and background grain movement; swaps text cleanly in place.
