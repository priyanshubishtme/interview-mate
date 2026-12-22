import { accountKey } from './account';
/**
 * Local Personal Coaching Profile & Adaptive AI Memory.
 * Stored 100% in browser localStorage — no cloud account or password needed.
 * Remembers your starting vs. latest scores, recurring missed keywords, and personal goals
 * so Rehearslyft adapts future mock questions and follow-ups specifically to you.
 */

const PROFILE_KEY = 'interviewmate_profile_v1';

const DEFAULT_PROFILE = {
  display_name: '',
  target_role: 'Full-Stack Engineer',
  goals: '',
  sessions: [], // [{ session_id, date, role, overall, technical, relevance, confidence, body_language }]
  missing_keyword_counts: {}, // { [keyword]: count }
  best_score: null,
  last_focus_note: '',
  updated_at: null,
};

export function loadProfile() {
  try {
    const raw = localStorage.getItem(accountKey(PROFILE_KEY));
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      missing_keyword_counts:
        parsed.missing_keyword_counts && typeof parsed.missing_keyword_counts === 'object'
          ? parsed.missing_keyword_counts
          : {},
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(partial) {
  const cur = loadProfile();
  const next = {
    ...cur,
    ...partial,
    updated_at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(accountKey(PROFILE_KEY), JSON.stringify(next));
  } catch {
    // ignore storage quota issues
  }
  return next;
}

export function recordSessionMemory(report) {
  if (!report || !report.session_id) return loadProfile();
  const cur = loadProfile();
  const dims = report.dimensions || {};

  const point = {
    session_id: report.session_id,
    date: new Date().toISOString(),
    role: report.role || cur.target_role,
    overall: typeof report.overall_score === 'number' ? report.overall_score : null,
    technical: dims.technical_depth?.measured ? dims.technical_depth.score : null,
    relevance: dims.relevance?.measured ? dims.relevance.score : null,
    confidence: dims.confidence?.measured ? dims.confidence.score : null,
    body_language: dims.body_language?.measured ? dims.body_language.score : null,
  };

  const sessions = [...cur.sessions.filter((s) => s.session_id !== report.session_id), point].slice(
    -30,
  );

  const counts = { ...cur.missing_keyword_counts };
  for (const rev of report.question_reviews || []) {
    for (const kw of rev.missing_keywords || []) {
      const k = String(kw).toLowerCase().trim();
      if (k.length >= 3) counts[k] = (counts[k] || 0) + 1;
    }
  }

  const numericScores = sessions.map((s) => s.overall).filter((n) => typeof n === 'number');
  const bestScore = numericScores.length > 0 ? Math.max(...numericScores) : null;

  const rankedDims = [
    ['Technical Depth', point.technical],
    ['Relevance', point.relevance],
    ['Speech delivery', point.confidence],
    ['Body Language', point.body_language],
  ]
    .filter(([, v]) => typeof v === 'number')
    .sort((a, b) => a[1] - b[1]);

  const topWeakKw = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k]) => k);

  const lastFocusNote = rankedDims.length
    ? `Prioritize ${rankedDims[0][0]} (${rankedDims[0][1]}/100)${
        topWeakKw.length ? ` and revisit: ${topWeakKw.join(', ')}` : ''
      }.`
    : topWeakKw.length
      ? `Revisit missing concepts: ${topWeakKw.join(', ')}.`
      : 'Keep practicing aloud for measurable pacing & content trends.';

  return saveProfile({
    target_role: report.role || cur.target_role,
    sessions,
    missing_keyword_counts: counts,
    best_score: bestScore,
    last_focus_note: lastFocusNote,
  });
}

export function getTopWeakKeywords(profile = null, limit = 6) {
  const p = profile || loadProfile();
  return Object.entries(p.missing_keyword_counts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([keyword, count]) => ({ keyword, count }));
}

export function getProgressSummary(profile = null) {
  const p = profile || loadProfile();
  const valid = (p.sessions || []).filter((s) => typeof s.overall === 'number');
  if (valid.length === 0) {
    return {
      sessionCount: (p.sessions || []).length,
      first: null,
      latest: null,
      delta: null,
      best: p.best_score,
      lowestDim: null,
    };
  }
  const first = valid[0];
  const latest = valid[valid.length - 1];
  const delta = valid.length >= 2 ? latest.overall - first.overall : 0;

  const avgOf = (key) => {
    const vals = valid.map((s) => s[key]).filter((v) => typeof v === 'number');
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const dimAvgs = [
    ['Technical Depth', avgOf('technical')],
    ['Relevance', avgOf('relevance')],
    ['Speech delivery', avgOf('confidence')],
    ['Body Language', avgOf('body_language')],
  ]
    .filter(([, v]) => v !== null)
    .sort((a, b) => a[1] - b[1]);

  return {
    sessionCount: p.sessions.length,
    first,
    latest,
    delta,
    best: p.best_score ?? latest.overall,
    lowestDim: dimAvgs[0] || null,
  };
}

export function getCoachingMemoryPayload() {
  const p = loadProfile();
  const summary = getProgressSummary(p);
  const weak = getTopWeakKeywords(p, 5).map((x) => x.keyword);
  if (!p.display_name && !p.goals && summary.sessionCount === 0 && weak.length === 0) {
    return null;
  }
  return {
    display_name: p.display_name || undefined,
    goals: p.goals || undefined,
    session_count: summary.sessionCount,
    first_overall: summary.first?.overall ?? null,
    latest_overall: summary.latest?.overall ?? null,
    lowest_dimension: summary.lowestDim ? summary.lowestDim[0] : null,
    weak_keywords: weak,
  };
}

export function clearProfileMemory() {
  try {
    localStorage.removeItem(accountKey(PROFILE_KEY));
  } catch {
    // ignore
  }
  return { ...DEFAULT_PROFILE };
}
