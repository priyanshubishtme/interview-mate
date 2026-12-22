# Scoring and interpretation

Reports marked content_v2 combine 55% depth and 45% relevance. The weighted mean is normalized across available content dimensions and rounded to an integer. Older scores use different weights. Avoid comparing across versions. The weights and practice ranges are product choices, without validation against hiring outcomes.

## Local estimates

The engine computes a mean per dimension across turns, including follow-ups. Each instant review uses the same local heuristic, even if a provider later reviews the whole session. Replacing a turn removes that attempt from the grade. Recordings and event logs continue.

- Depth awards 46 times the expected-concept match fraction, up to 24 for reasoning markers at six each, 12 for a number, up to eight for resume overlap at four per term and two, six or ten length points for fewer than 14, 14–23 or at least 24 words.
- Relevance awards 58 times the match fraction, up to 24 for role and resume overlap at six each, 12 for two matches and 14 words or six for one or more matches otherwise, plus 60% of the length points.
- Zero matches cap depth and relevance at 24 and 22. Under 28% matching caps them at 42 and 44. Blank responses score zero. Very short, repetitive or non-answers receive four points when nonempty. No concept, context or reasoning overlap yields six depth and five relevance.
- With a provider, semantic grading estimates depth and relevance from the transcript. Provider scores can differ from instant feedback. Verify factual claims independently. Neither word overlap nor answer length establishes truth.

## Coaching only

Delivery weights are 30% words per minute, 30% filler rate, 20% pauses and 20% volume variability, normalized when unavailable. The minimum measured sample is 15 words and six seconds across qualifying turns. Pace includes thinking time. Speech recognition can omit fillers or mishear accents. A typed response is excluded.

Camera estimates use facing direction (35%), shoulder alignment (25%), head stability (15%), framing (15%) and movement shifts (10%). These estimates are sensitive to lighting, camera angle and accessibility needs. Delivery and camera ranges are optional drills. The app does not infer personality or honesty. Rate your confidence and perceived clarity yourself after replay.

The approach of using consistent prompts and explicit criteria is informed by [OPM structured interviewing guidance](https://www.opm.gov/policy-data-oversight/assessment-and-selection/other-assessment-methods/structured-interviews/). Implementation details live in [scorer.py](../backend/app/services/scorer.py).
