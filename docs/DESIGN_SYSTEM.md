# Design System: Dark Cinematic Particle-Bust Aesthetic

*Updated to incorporate the user's video screen-recording design spec (2026-12-21).*

## 1. Visual Language

Dark, cinematic, and quiet. One glowing **3D particle human bust** is the centre of attention, surrounded by small, precise, high-contrast UI panels. No heavy borders or drop shadows.

## 2. Colour Tokens

| Token | Value | Use |
|---|---|---|
| `--bg-black` | `#000000` | Main canvas (Hero, Feature A/B, Interview Room, Report) |
| `--bg-card` | `#161618` | Data cards, chart cards, report cards |
| `--bg-card-elevated` | `#1e1e22` | Nested chips, active surfaces inside cards |
| `--bg-glass` | `rgba(58, 56, 63, 0.85)` | Fixed nav pill, floating panels, action chips |
| `--bg-offwhite` | `#E8E4EE` | Light Showcase section canvas (Section 2) |
| `--accent-lavender` | `#CBA6E8` | Bust head particles, chart bars, subtle highlights |
| `--accent-lime` | `#E1F534` | Primary CTA button (with `#0b0b0c` ink), current chart bar, bust shoulder glow |
| `--status-mint` | `#5FD6A8` | `"Listening"` / ready status dot |
| `--status-amber` | `#F5B942` | `"Thinking"` / caution state |
| `--status-rose` | `#FB7185` | Permission denied / error / not measured alert |
| `--ink-white` | `#FFFFFF` | Primary headline line 1, active text |
| `--ink-grey` | `#A19DAA` | Secondary headline line 2 & small muted copy (**contrast ≥ 4.5:1 on `#000` and `#161618`**) |
| `--ink-dark` | `#111114` | Text on lime button & `#E8E4EE` off-white surface |

- **Font:** `Inter` (loaded via Google Fonts with clean grotesk fallback `system-ui, -apple-system, sans-serif`). Headlines use **regular weight (`400`)**, crisp negative tracking (`-0.03em`). Numbers use `tabular-nums`.
- **Two-tone text pattern:** first line crisp `#FFFFFF`, second line `#A19DAA`.
- **Corner radius:** data cards `16px`, pills & buttons `8px`, large Showcase black panel `24px`.

## 3. Navigation (Fixed Pill, All Screens)

Compact dark glass pill centered at the top (`~45–58%` width on desktop, responsive wrap/drawer on mobile):
- Dot-grid icon button (home / quick navigation)
- Live clock (`HH:MM:SS`, seconds dimmer)
- Vertical divider
- Mint status dot + live state (`Ready` / `Listening` / `Thinking` / `Speaking`)
- Three text links (`Showcase`, `Features`, `Report`)
- Subtle grey link (`Setup`)
- Lime primary button (`Start Interview` with dark text)

## 4. Signature Element: 3D Particle Bust

- Built with **Three.js** `Points` sampling a custom high-contrast monochrome studio bust portrait (`/models/interviewer-bust.jpg`) onto a **208 × 208 square-pixel lattice** extruded into 3D anatomical depth (head/shoulder wrap + luminance relief) — so up close, points literally form a crisp grid of tiny glowing squares.
- **Calm, non-chaotic motion:** subtle normal Z shimmer (`0.028` max) & quiet cursor gaze-follow (`±0.12 rad`), natural eye blinks, breathing, and lip-sync jaw articulation, framed on a dark `#12101A` studio surround during Showcase (no jarring pale background).
- **Colour ramp:** Lavender `#CBA6E8` → warm white on face/head, fading smoothly into lime `#E1F534` along the collar and shoulders, backed by a subtle radial halo.
- **Landing & Showcase:** Slow idle yaw, gentle breathing, cursor-proximity scatter + spring settle.
- **Scroll Choreography:**
  - *Hero → Showcase:* Giant stair-stepped greeting blurs & fades; black viewport shrinks into a rounded `24px` panel (`~57%` wide × `55%` tall on desktop) over `#E8E4EE`. Five floating glass panels reveal sequentially around the edges (resume/role image cards + `"Add resume"` pill, quick-action shortcut row, animated bar chart, self-typing command input, confirmation toast).
  - *Showcase → Feature A (Resume-Based Questions):* Floating panels drift outward & blur; black panel expands full-screen; camera zooms in until the particle face fills the left half. Right column shows two-tone copy, chips, `Day/Week/Month` bar chart card, and progress bar card.
  - *Dissolve → Feature B (Scores & Progress, Mirrored):* Face particles break into loose drifting/falling particles, then reassemble on the right side. Left column shows time-based bar chart and large percentage card with thin tick marks.
- **Interview Room Mode:** Full-screen `#000000`, bust centered, **no scroll effects & no mouse scatter**. Mouth/lip region animates from TTS `WordBoundary` + Web Audio energy; settles calmly while listening; subtle wave pulse while thinking.

## 5. Accessibility & Performance

- `prefers-reduced-motion: reduce`: disables scatter, scroll morphs, and dissolve; keeps crisp static bust with minimal mouth animation and readable stacked sections.
- Responsive mobile layout: floating panels stack neatly below the Showcase black panel; fewer particles (`~10k`) on narrow/low-core devices to keep frame budget free for MediaPipe face tracking.
- Small grey copy maintains ≥ 4.5:1 contrast against `#000000` and `#161618`.
