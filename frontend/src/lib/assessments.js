import { accountKey } from './account';
import { fetchJson } from './api';
import { PROBLEMS } from './challenges';
import { drills, drillGroups } from './aptitude';

export function catalog(banks) {
  const coding = PROBLEMS.map((problem) => ({
    id: 'code:' + problem.id,
    type: 'Coding',
    title: problem.title,
    skill: problem.skill,
    level: problem.difficulty,
    minutes: problem.minutes,
    problem,
  }));
  const quiz = drills.map((row, index) => ({
    id: 'quiz:' + index,
    type: Object.keys(drillGroups).find((group) => drillGroups[group].includes(row)),
    title: row[1],
    skill: row[0],
    minutes: 1,
    quiz: row,
  }));
  const written = Object.entries(banks).flatMap(([company, rows]) =>
    rows.map(([title, outline, keywords], i) => ({
      id: 'prompt:' + company + ':' + i,
      type: 'Written',
      skill: company,
      title,
      outline,
      keywords,
      minutes: 5,
    })),
  );
  return Object.fromEntries([...coding, ...quiz, ...written].map((item) => [item.id, item]));
}

export function request(path, body, owner = false) {
  const headers = {};
  if (owner) {
    const key = accountKey('assessment-workspace');
    if (!localStorage.getItem(key)) localStorage.setItem(key, crypto.randomUUID());
    headers['X-Workspace'] = localStorage.getItem(key);
  }
  if (body) headers['Content-Type'] = 'application/json';
  return fetchJson('/api/assessments' + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function readSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
export function testLink(id) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('view', 'assessments');
  url.searchParams.set('page', 'take-' + id);
  return url.href;
}
export function score(report) {
  if (!report) return 'In progress';
  const graded = report.results.filter((r) => r.tests.length);
  if (!graded.length) return 'Written review';
  const total = graded.reduce((sum, r) => sum + r.tests.filter(Boolean).length / r.tests.length, 0);
  return Math.round((total * 100) / graded.length) + '%';
}
export function elapsed(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
