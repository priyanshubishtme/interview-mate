import React, { useState } from 'react';

const drills = [
  [
    'Percentages',
    'A price rises by 20% and then falls by 20%. Starting at ₹500, what is the final price?',
    ['₹500', '₹480', '₹460', '₹520'],
    1,
    'Use the new base each time. Multiply 500 by 1.2 to get 600, then by 0.8 to get 480.',
  ],
  [
    'Work rates',
    'A completes a job in 12 days and B in 18. How long together at constant rates?',
    ['7.2 days', '15 days', '6 days', '9 days'],
    0,
    'Add rates. In 36 days A could do 3 jobs and B could do 2. One job takes 36/5 days.',
  ],
  [
    'Ratios',
    'Two teams split ₹840 in the ratio 3 to 4. What is the larger share?',
    ['₹360', '₹420', '₹560', '₹480'],
    3,
    'Divide by seven total parts. Four parts of ₹120 each give ₹480.',
  ],
  [
    'Speed',
    'A 150 m train passes a pole in 10 seconds. Find its speed in km/h.',
    ['15', '45', '54', '60'],
    2,
    '150 divided by 10 gives 15 m/s. Multiply by 3.6 to convert to km/h.',
  ],
  [
    'Averages',
    'Five tests average 72. Four scores total 286. What is the fifth score?',
    ['74', '72', '70', '76'],
    0,
    'The total is 5 times 72, or 360. Subtract 286.',
  ],
  [
    'Probability',
    'A bag contains 3 red and 2 blue balls. Draw two without replacement. Probability both are red?',
    ['9/25', '3/10', '2/5', '1/5'],
    1,
    'Multiply 3/5 by 2/4. The first draw removes a red ball and reduces the total.',
  ],
  [
    'Data interpretation',
    'Team A fixed 42 of 60 issues. Team B fixed 54 of 90. Which resolution rate is higher and by how much?',
    ['B by 12 points', 'A by 12 points', 'A by 10 points', 'B by 10 points'],
    2,
    'Compare rates, not totals. A resolved 70% and B resolved 60%, a gap of ten percentage points.',
  ],
  [
    'Sequences',
    'Continue the simplest pattern of increasing even differences. 3, 7, 13, 21, 31, …',
    ['40', '41', '42', '43'],
    3,
    'The gaps are 4, 6, 8 and 10. Add the next even gap of 12.',
  ],
  [
    'Logical reasoning',
    'All testers are engineers. Some engineers are designers. Must any tester be a designer?',
    ['Yes, all', 'Yes, at least one', 'Cannot conclude', 'No overlap is possible'],
    2,
    'The designers could all be engineers outside the tester group. Draw overlapping sets.',
  ],
  [
    'Ordering',
    'P finishes before Q. R finishes after Q. S finishes before P. Who finishes second?',
    ['S', 'P', 'Q', 'R'],
    1,
    'Combine the constraints into a single order, S then P then Q then R.',
  ],
  [
    'Verbal ability',
    'Choose the verb. Each of the reports ___ a summary.',
    ['contains', 'contain', 'have', 'are containing'],
    0,
    'The subject is the singular “each”. The intervening plural noun does not control the verb.',
  ],
  [
    'Reading',
    'A team reduced build time after introducing caching and upgrading hardware together. What follows?',
    [
      'Caching caused the full gain',
      'Hardware had no effect',
      'Caching had no effect',
      'The individual effects are unknown',
    ],
    3,
    'Two things changed together. You would need separate comparisons to isolate the effects.',
  ],
];
export default function Aptitude() {
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);
  const [topic, question, choices, key, why] = drills[index];
  const picked = answers[index];
  const count = Object.keys(answers).length;
  const correct = drills.filter((d, i) => answers[i] === d[3]).length;
  const missed = drills.flatMap((d, i) => (answers[i] != null && answers[i] !== d[3] ? [i] : []));
  return (
    <section className="qt-panel p-6 space-y-5">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="qt-h2">Aptitude practice</h2>
        <span className="text-[#cba6e8]">
          {correct} correct · {count} of {drills.length} attempted
        </span>
      </div>
      <p className="qt-body">
        Allow 90 seconds per question. Write the units, estimate the answer, then check the
        explanation. Retry missed topics without looking at your notes.
      </p>
      <div className="flex flex-wrap gap-2">
        {drills.map(([t, , , k], i) => (
          <button
            key={t}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => setIndex(i)}
            title={t}
            className={
              'rounded-lg border border-white/20 px-3 py-2 text-sm ' +
              (i === index
                ? 'bg-white text-black'
                : answers[i] == null
                  ? ''
                  : answers[i] === k
                    ? 'text-[#5fd6a8]'
                    : 'text-amber-300')
            }
          >
            {i + 1}
            {answers[i] != null ? (answers[i] === k ? ' ✓' : ' ×') : ''}
          </button>
        ))}
      </div>
      <p className="pixel-greeting text-[#cba6e8]">{topic}</p>
      <h3 className="text-lg">{question}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {choices.map((text, i) => (
          <button
            key={text}
            disabled={picked != null}
            className={
              'rounded-xl border p-4 text-left ' +
              (picked != null && i === key
                ? 'border-[#5fd6a8] text-[#5fd6a8]'
                : picked === i
                  ? 'border-amber-300 text-amber-300'
                  : 'border-white/20 hover:border-white')
            }
            onClick={() => setAnswers({ ...answers, [index]: i })}
          >
            {text}
          </button>
        ))}
      </div>
      {picked != null && (
        <p role="status">
          <strong>{picked === key ? 'Correct. ' : 'Answer · ' + choices[key] + '. '}</strong>
          {why}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="qt-btn-primary" onClick={() => setIndex((index + 1) % drills.length)}>
          Next question
        </button>
        {!!missed.length && (
          <button
            className="qt-btn-secondary"
            onClick={() => {
              setAnswers(
                Object.fromEntries(
                  Object.entries(answers).filter(([i]) => !missed.includes(Number(i))),
                ),
              );
              setIndex(missed[0]);
            }}
          >
            Retry missed ({missed.length})
          </button>
        )}
        <button
          className="qt-btn-secondary"
          onClick={() => {
            setIndex(0);
            setAnswers({});
          }}
        >
          Reset
        </button>
      </div>
    </section>
  );
}
