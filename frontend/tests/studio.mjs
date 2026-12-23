import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import assert from 'node:assert/strict';
import { createPhoneMonitor, createPresenceMonitor } from '../src/lib/vision.js';
import { makeWorkbook } from '../src/lib/workbook.js';
import { drills, formulas } from '../src/lib/aptitude.js';
assert.equal(formulas.length, 77);
const monitor = createPhoneMonitor();
const sample = (score = 0.8, categoryName = 'cell phone') =>
  monitor([{ categories: [{ categoryName, score }] }]);
assert.equal(sample(0.99, 'book'), false);
assert.equal(sample(0.5), false);
assert.deepEqual([sample(), sample(), sample(), sample()], [false, false, true, false]);
for (let i = 0; i < 3; i++) monitor([]);
assert.deepEqual([sample(), sample(), sample()], [false, false, true]);
const presence = createPresenceMonitor();
let clock = 0;
const frames = (n, faceCount, lipGap, mic = 0.5, listening = true) =>
  Array.from({ length: n }, () => presence({ faceCount, lipGap }, mic, listening, (clock += 450)));
assert(!frames(3, 2).some((x) => x.multipleFaces));
clock += 2000;
assert.deepEqual(
  frames(5, 2).map((x) => x.multipleFaces),
  [false, false, false, true, false],
);
assert(!frames(6, 1, 0.01, 0.5, false).some((x) => x.audioMismatch));
assert(!frames(6, 1, 0.09).some((x) => x.audioMismatch));
assert(!frames(6, 1, undefined).some((x) => x.checkSound));
assert.deepEqual(
  frames(6, 1, 0.01).map((x) => x.audioMismatch),
  [false, false, false, false, true, false],
);
assert(!frames(6, 0, undefined, 0).some((x) => x.audioMismatch));
const pdf = makeWorkbook(
  'test',
  drills.map(([, q, c, k, w]) => [q, w, c]),
);
assert(pdf.includes('A. Rs. 500') && pdf.includes('Answer key') && pdf.includes('D. Rs. 520'));
assert.equal(pdf.indexOf('xref'), Number(pdf.split('startxref')[1].trim().split('\n')[0]));
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
globalThis.location = new URL('http://127.0.0.1:5173/');
globalThis.window = { location, matchMedia: () => ({ matches: false }) };
globalThis.localStorage = globalThis.sessionStorage = {
  getItem: (k) => null,
  removeItem: () => {},
};
const report = {
  session_id: 'sample',
  role: 'Full-stack Engineer',
  overall_score: 60,
  question_reviews: [
    {
      question_id: 't1',
      question_text: 'How did you fix the bug?',
      answer_snippet: 'I traced the error',
      score: 60,
    },
  ],
  dimensions: { relevance: { score: 75, measured: true } },
  integrity_events: [{ type: 'possible_phone', time_sec: 15, detail: 'Possible phone' }],
};
const { PROBLEMS } = await import('../src/lib/challenges.js');
const { WORKER_SOURCE } = await import('../src/lib/trialWorker.js');
assert.equal(new Set(PROBLEMS.map((problem) => problem.id)).size, PROBLEMS.length);
for (const problem of PROBLEMS) {
  assert(problem.tests.some((test) => test.hidden));
  assert(problem.tests.some((test) => !test.hidden));
  let results;
  const worker = {
    postMessage: (response) => {
      results = response.results;
    },
  };
  new Function('self', WORKER_SOURCE)(worker);
  worker.onmessage({ data: { ...problem, code: problem.solution } });
  assert.equal(results.length, problem.tests.length);
  assert(
    results.every((test) => test.pass),
    problem.title,
  );
  worker.onmessage({ data: { ...problem, code: problem.starter } });
  assert(
    results.some((test) => !test.pass),
    problem.title + ' accepts an incomplete solution',
  );
}
console.log(PROBLEMS.length, 'coding challenges checked against solutions and starter code');
let n = 0;
try {
  const { checkResume } = await import('../src/lib/resumeCheck.js');
  const resume = [
    'Casey Example',
    'test@example.org',
    'Skills: JavaScript, NodeJS, C++',
    'Experience',
    'Built a dashboard for 400 users.',
    'Education',
  ].join('\n');
  assert.equal(checkResume('Too short', 'Node.js'), null);
  assert.equal(checkResume(resume).score, null);
  const estimate = checkResume(resume, 'Java and Node.js with C++', 'GraphQL, graphql');
  assert.deepEqual(estimate.matched, ['C++', 'Node.js']);
  assert.deepEqual(estimate.missing, ['Java', 'GraphQL']);
  assert.equal(estimate.score, 80);
  assert.equal(checkResume(resume, 'Node.js').score, 100);
  const { catalog } = await server.ssrLoadModule('/src/lib/assessments.js');
  const questions = catalog({});
  assert.equal(questions['quiz:80'].type, 'DSA');
  assert.equal(questions['quiz:100'].type, 'Language fundamentals');
  assert.equal(Object.keys(questions).length, 182);
  assert.equal(
    PROBLEMS.every((p) => p.tests.length === 6),
    true,
  );
  const { summarizeResume } = await server.ssrLoadModule('/src/components/Roadmap.jsx');
  const evidence = summarizeResume(
    { skills: ['SQL', 'C++', 'Java', 'Node.js'] },
    { job_description: 'Build services with Node.js.' },
    [{ answer_text: 'I used JavaScript, C++ and SQL.' }],
  );
  assert.deepEqual(evidence.covered, ['SQL', 'C++']);
  assert.deepEqual(evidence.required, ['Node.js']);
  for (const [name, sections] of Object.entries({
    Landing: [''],
    Resume: ['', 'roadmap'],
    Tests: ['aptitude', 'dsa', 'coding', 'languages', 'mixed'],
    Setup: ['role', 'format', 'voice', 'resume'],
    Questions: [
      '',
      'companies',
      'companies-resources',
      'companies-speaking',
      'aptitude',
      'aptitude-list',
      'aptitude-cheat',
      'trial',
      'aptitude-test',
    ],
    History: ['sessions', 'progress'],
    Research: [
      '',
      'api-keys',
      'key-security',
      'data-flow',
      'mach-2013',
      'bandura-1977',
      'roediger-2006',
      'mccarthy-2004',
      'ericsson-1993',
      'zero-base-engine',
    ],
    Report: ['overview', 'answers', 'scoring', 'delivery', 'roadmap'],
  }))
    for (const section of sections) {
      const { default: C } = await server.ssrLoadModule('/src/pages/' + name + 'Page.jsx');
      const rendered = html(
        React.createElement(C, { section, initialSection: section, activeReport: report }),
      );
      assert(rendered.includes('<main'));
      if (name === 'Landing') {
        assert.equal(rendered.match(/data-scene=/g)?.length, 3);
        assert(rendered.includes('Resources links'));
      }
      if (name === 'Setup') {
        assert(!rendered.includes('sticky bottom'));
        assert(rendered.includes('setup-shell'));
        assert(rendered.includes('Back'));
        assert(!rendered.includes('self-rating'));
      }
      if (name === 'Questions' && !section) assert(rendered.includes('prep-grid'));
      if (section === 'companies-resources') assert(rendered.includes('Sample papers'));
      if (section === 'companies-speaking') assert(rendered.includes('Speaking guide'));
      if (section === 'key-security') assert(rendered.includes('Key security'));
      if (section === 'trial') assert(rendered.includes('Merge booking windows'));
      if (section === 'aptitude-test') assert(rendered.includes('Build your timed test'));
      if (name === 'Resume')
        assert(
          rendered.includes(
            section === 'roadmap' ? 'Choose your topics' : 'ATS readiness estimate',
          ),
        );
      if (name === 'Tests') assert(rendered.includes('Prepare test'));
      if (name === 'Report' && section === 'roadmap')
        assert(rendered.includes('Your practice roadmap'));
      if (section === 'aptitude-list') assert(rendered.includes('60. Grammar'));
      if (section === 'aptitude-cheat') assert(rendered.includes('Alligation'));
      if (section === 'data-flow') assert(rendered.includes('Architecture by data type'));
      if (name === 'Report') {
        assert(rendered.includes('Dimension profile'));
        assert(rendered.includes('I traced the error'));
        assert(rendered.includes('phone-like'));
        assert(!rendered.includes('Rate yourself'));
      }
      n++;
    }
  const api = await server.ssrLoadModule('/src/lib/api.js');
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push([url, opts]);
    return new Response('{}');
  };
  const fake = 'TEST_NOT_A_KEY';
  api.saveSessionByokKeys({ groq: fake, openrouter: fake });
  await api.checkHealth();
  await api.getBanks();
  await api.parseResumeText('example');
  await api.synthesizeTTS('test', 'example');
  await api.transcribeFallbackAudio(new Blob(['sample']));
  await api.finishInterview({});
  api.setBankOnly(true);
  await api.startInterview({}, {});
  for (const [, opts] of calls.slice(0, 4)) assert(!JSON.stringify(opts).includes(fake));
  assert.equal(calls[4][1].headers['X-Groq-Api-Key'], fake);
  assert(!calls[4][1].headers['X-OpenRouter-Api-Key']);
  assert.equal(calls[5][1].headers['X-OpenRouter-Api-Key'], fake);
  assert(!JSON.stringify(calls[6]).includes(fake));
  assert.equal(calls[6][1].headers['X-Practice-Mode'], 'bank');
  assert(calls.every(([, opts]) => opts.redirect === 'error' && opts.cache === 'no-store'));
  assert.deepEqual(api.getActiveUserKeyProviders(), []);
  window.location = new URL('https://example.org/');
  assert.throws(() => api.saveSessionByokKeys({ groq: fake }));
  console.log(n, 'page renders, phone event gating, PDF and key routing checks passed');
} finally {
  await server.close();
}
