import { checkResume } from '../lib/resumeCheck';
import React, { useState } from 'react';
import { accountKey } from '../lib/account';

export function summarizeResume(resume, config, turns, extra) {
  const answers = turns
    .map((t) => t.answer_text)
    .join(' ')
    .toLowerCase();
  const job = config.job_description?.toLowerCase() || '';
  const mentions = (text, name) => {
    const escaped = name.trim().replace(/[.*+?^${}()[\]\\]/g, '\\$&');
    return (
      Boolean(escaped) && new RegExp('(?:^|[^\\w+#])' + escaped + '(?![\\w+#])', 'i').test(text)
    );
  };
  const skills = resume?.skills || [];
  return {
    skills,
    projects: (resume?.projects || []).map((p) => p.name),
    ats: checkResume(resume?.raw_text, job, extra),
    required: skills.filter((s) => mentions(job, s)),
    covered: skills.filter((s) => mentions(answers, s)),
    hasJob: !!job.trim(),
    categories: turns.map((t) => t.category),
  };
}
export default function Roadmap({ report }) {
  const profile = report.resume_analysis;
  const reviews = report.question_reviews || [];
  const topics = new Map();
  reviews.forEach((r, i) => {
    const name =
      profile?.categories?.[i]?.replaceAll('_', ' ') ||
      r.expected_keywords?.[0] ||
      'Question ' + (i + 1);
    const list = topics.get(name) || [];
    topics.set(name, [...list, r]);
  });
  const stats = [...topics]
    .map(([name, rows]) => ({
      name,
      score: Math.round(rows.reduce((sum, r) => sum + r.score, 0) / rows.length),
      rows,
    }))
    .sort((a, b) => a.score - b.score);
  const key = accountKey('roadmap-' + report.session_id);
  const [selected, setSelected] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || stats.slice(0, 2).map((t) => t.name);
    } catch {
      return [];
    }
  });
  const focus = stats.filter((t) => selected.includes(t.name));
  function toggle(name) {
    const next = selected.includes(name) ? selected.filter((n) => n !== name) : [...selected, name];
    setSelected(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Keep the current selection in memory. */
    }
  }
  return (
    <div className="space-y-5">
      <section className="qt-panel p-6 space-y-4">
        <h2 className="qt-h2">Choose what to practise next</h2>
        <p className="qt-body">
          Each topic shows the mean of its answer scores in this session. A score of 70 or higher
          marks a strength for this attempt.
        </p>
        {!stats.length && <p>Complete an interview with answers to build a plan.</p>}
        <div className="grid sm:grid-cols-2 gap-3">
          {stats.map((t) => (
            <button
              key={t.name}
              aria-pressed={selected.includes(t.name)}
              onClick={() => toggle(t.name)}
              className="rounded-xl p-4 text-left border border-white/15 aria-pressed:border-[#e1f534] aria-pressed:bg-white/5"
            >
              <span className="float-right">{t.score}/100</span>
              <b className="capitalize">{t.name}</b>
              <div className="h-1 bg-white/10 my-3">
                <div
                  className="h-full"
                  style={{
                    width: t.score + '%',
                    background: t.score >= 70 ? '#64e0ba' : '#cba6e8',
                  }}
                />
              </div>
              {selected.includes(t.name) ? '✓ ' : ''}
              {t.score >= 70 ? 'Strength' : 'Needs practice'} · {t.rows.length} responses
            </button>
          ))}
        </div>
      </section>
      <section className="qt-panel p-6 space-y-4">
        <h2 className="qt-h2">Resume evidence</h2>
        {profile?.ats && (
          <div className="space-y-2">
            <b>
              {profile.ats.score === null
                ? 'Resume structure · ' + profile.ats.total + '/60'
                : 'ATS estimate · ' + profile.ats.score + '/100'}
            </b>
            <p className="qt-body">
              Resume structure and evidence carry 60 points. Recognized job description terms carry
              40 when available.
            </p>
            {profile.ats.missing.length > 0 && (
              <p>Missing from resume · {profile.ats.missing.join(', ')}</p>
            )}
          </div>
        )}
        {profile?.skills.length ? (
          <>
            <p>Skills named in your answers · {profile.covered.join(', ') || 'None detected'}</p>
            {profile.hasJob && (
              <p>
                Also named in the job description ·{' '}
                {profile.required.join(', ') || 'No exact matches'}
              </p>
            )}
            <p>
              Skills still to demonstrate ·{' '}
              {profile.skills.filter((s) => !profile.covered.includes(s)).join(', ') ||
                'All mentioned'}
            </p>
            <p className="qt-body">
              These are text matches. Pick one skill and describe a decision, a trade-off and a
              measured result from {profile.projects[0] || 'a project'}.
            </p>
          </>
        ) : (
          <p>
            No saved resume skills for this session. Use a resume with a skills section on the next
            attempt.
          </p>
        )}
      </section>
      {focus.length > 0 && (
        <section className="qt-panel p-6 space-y-5">
          <h2 className="qt-h2">Your practice roadmap</h2>
          {focus.map((t, i) => {
            const row = [...t.rows].sort((a, b) => a.score - b.score)[0];
            return (
              <article key={t.name} className="border-l-2 border-[#cba6e8] pl-4 space-y-2">
                <h3 className="text-[#cba6e8]">
                  Session {i + 1} · {t.name}
                </h3>
                <p>{row.question_text}</p>
                <blockquote className="qt-body">{row.answer_snippet || 'Skipped'}</blockquote>
                <p>{row.one_fix}</p>
                {row.missing_keywords?.length > 0 && (
                  <p>Revisit {row.missing_keywords.slice(0, 3).join(', ')}.</p>
                )}
              </article>
            );
          })}
          <p>
            Next mock · Answer each selected prompt aloud without notes. Compare the new answer
            evidence with this report.
          </p>
        </section>
      )}
    </div>
  );
}
