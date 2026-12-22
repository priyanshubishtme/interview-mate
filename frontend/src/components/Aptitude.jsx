import { printSheet } from '../lib/printSheet';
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
  [
    'Profit',
    'Cost ₹800, sale ₹920. Profit percent?',
    ['10%', '12%', '15%', '20%'],
    2,
    'Divide ₹120 profit by the ₹800 cost.',
  ],
  [
    'Discount',
    'What is 25% off ₹960?',
    ['₹720', '₹740', '₹760', '₹800'],
    0,
    'Pay three quarters of 960.',
  ],
  [
    'Simple interest',
    'Interest on ₹2000 at 6% per year for 3 years?',
    ['₹120', '₹360', '₹380', '₹420'],
    1,
    'Multiply 2000 by 0.06 by 3.',
  ],
  [
    'Compound interest',
    '₹1000 grows at 10% annually. Balance after two years?',
    ['1100', '1200', '1210', '1250'],
    2,
    'Multiply by 1.1 twice.',
  ],
  [
    'Time',
    'A car travels 180 km at 45 km/h. Hours taken?',
    ['3', '4', '5', '6'],
    1,
    'Time is distance divided by speed.',
  ],
  [
    'Relative speed',
    'Two trains approach at 40 and 60 km/h from 150 km apart. Minutes to meet?',
    ['60', '75', '80', '90'],
    3,
    'Closing speed is 100 km/h. Convert 1.5 hours to minutes.',
  ],
  [
    'Pipes',
    'A pipe fills in 4 h. A leak empties in 12 h. Hours to fill together?',
    ['6', '8', '10', '16'],
    0,
    'Subtract 1/12 from 1/4 to get 1/6 per hour.',
  ],
  [
    'Mixtures',
    'Milk and water are in ratio 5 to 3. How much water in 32 L?',
    ['8 L', '10 L', '12 L', '20 L'],
    2,
    'Water is three eighths of 32.',
  ],
  [
    'Ages',
    'A parent is three times as old as a child. Their ages sum to 48. Child’s age?',
    ['10', '12', '14', '16'],
    1,
    'The four equal shares sum to 48.',
  ],
  [
    'Weighted mean',
    '10 people average 60 and 20 people average 75. Combined average?',
    ['65', '67.5', '70', '72'],
    2,
    'Divide 600 plus 1500 by 30.',
  ],
  [
    'Combinations',
    'How many unordered pairs can six people form?',
    ['15', '20', '30', '36'],
    0,
    'Six choices times five, divided by two for order.',
  ],
  [
    'Arrangements',
    'How many ways can four distinct books be ordered?',
    ['4', '12', '16', '24'],
    3,
    'Multiply 4 by 3 by 2 by 1.',
  ],
  [
    'Probability',
    'Two fair coins are tossed. Probability of at least one head?',
    ['1/4', '1/2', '3/4', '1'],
    2,
    'Only two tails fails out of four equally likely results.',
  ],
  [
    'LCM',
    'Bells ring every 6 and 8 minutes. When do they next coincide after ringing together?',
    ['14', '24', '36', '48'],
    1,
    '24 is the smallest positive multiple of both intervals.',
  ],
  [
    'Remainders',
    'What is the remainder when 257 is divided by 9?',
    ['2', '4', '5', '7'],
    2,
    'Subtract 9 times 28.',
  ],
  [
    'Algebra',
    'If 3x + 7 = 28, what is x?',
    ['5', '6', '7', '8'],
    2,
    'Subtract seven then divide by three.',
  ],
  [
    'Geometry',
    'A rectangle has perimeter 34 and length 10. Area?',
    ['60', '70', '80', '90'],
    1,
    'Half the perimeter is 17. Width is seven.',
  ],
  [
    'Sets',
    'Of 50 people, 30 use Java, 28 use Python and 15 use both. How many use neither?',
    ['5', '7', '8', '13'],
    1,
    'The union has 30 plus 28 minus 15 members.',
  ],
  [
    'Directions',
    'Walk 3 km east then 4 km north. Straight line distance from start?',
    ['5 km', '6 km', '7 km', '12 km'],
    0,
    'Use the right triangle with legs 3 and 4.',
  ],
  [
    'Ranking',
    'Riya ranks 9th from the top and 14th from the bottom. Total people?',
    ['21', '22', '23', '24'],
    1,
    'Subtract one because both counts include Riya.',
  ],
  [
    'Series',
    'Complete the square numbers 4, 9, 16, 25, …',
    ['30', '32', '36', '49'],
    2,
    'The next term is six squared.',
  ],
  [
    'Grammar',
    'Choose the correct form. Neither option ___ suitable.',
    ['are', 'were', 'have been', 'is'],
    3,
    'Neither takes the singular verb here.',
  ],
  [
    'Inference',
    'Only approved requests are processed. Request A was processed. What follows?',
    ['A was approved', 'A was rejected', 'A was delayed', 'Nothing follows'],
    0,
    'Approval is a necessary condition for processing.',
  ],
  [
    'Data analysis',
    'Orders rose from 80 to 100. What is the percentage increase?',
    ['15%', '20%', '25%', '30%'],
    2,
    'Divide the change of 20 by the original 80.',
  ],
];
const formulas = [
  [
    'Percent change',
    '100 × (new − original) / original. Successive changes multiply their factors.',
  ],
  ['Distance', 'Speed × time. Convert m/s to km/h by multiplying by 3.6.'],
  ['Work', 'Add rates for helpers and subtract leaks. Time for one job = 1 / combined rate.'],
  ['Ratios', 'Share = total × selected parts / total parts.'],
  ['Averages', 'Combined mean = sum of all group totals / total count.'],
  [
    'Interest',
    'With annual rate r as a decimal, simple interest = Prt. Annual compound balance = P(1+r)ᵗ.',
  ],
  [
    'Probability',
    'At least one = 1 − probability of none. Update totals after a draw without replacement.',
  ],
  ['Counting', 'Order matters for permutations. For unordered pairs use n(n−1)/2.'],
  ['Logic', 'Draw a counterexample before accepting a conclusion. “Some” never guarantees “all”.'],
  ['Verbal', 'Find the subject before matching the verb. For inference, use only the facts given.'],
];
export default function Aptitude() {
  const [view, setView] = useState('Practice');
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
      <div className="flex flex-wrap gap-2">
        {['Practice', 'Cheat sheet', 'Question list'].map((name) => (
          <button
            key={name}
            onClick={() => setView(name)}
            className={view === name ? 'qt-btn-primary' : 'qt-btn-secondary'}
          >
            {name}
          </button>
        ))}
        <button
          className="qt-btn-secondary"
          onClick={() =>
            printSheet('Aptitude workbook', [
              ['Cheat sheet', formulas],
              ['Questions', drills.map(([, q, c]) => [q, c.join('   ·   ')])],
              ['Answer key', drills.map(([t, , c, k, w]) => [t + ' — ' + c[k], w])],
            ])
          }
        >
          Print / Save PDF
        </button>
      </div>
      {view === 'Cheat sheet' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {formulas.map(([t, w]) => (
            <article key={t} className="rounded-xl bg-white/5 p-4">
              <h3 className="text-[#cba6e8]">{t}</h3>
              <p className="mt-2">{w}</p>
            </article>
          ))}
        </div>
      )}
      {view === 'Question list' && (
        <ol>
          {drills.map(([t, q], i) => (
            <li key={q}>
              <button
                className="border-b border-white/10 py-4 text-left w-full hover:text-[#e1f534]"
                onClick={() => {
                  setIndex(i);
                  setView('Practice');
                  window.scrollTo(0, 0);
                }}
              >
                {i + 1}. {t} · {q}
              </button>
            </li>
          ))}
        </ol>
      )}
      {view === 'Practice' && (
        <>
          <p className="qt-body">
            Allow 90 seconds per question. Write the units, estimate the answer, then check the
            explanation. Retry missed topics without looking at your notes.
          </p>
          <div className="flex flex-wrap gap-2">
            {drills.map(([t, , , k], i) => (
              <button
                key={i}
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
            <button
              className="qt-btn-primary"
              onClick={() => setIndex((index + 1) % drills.length)}
            >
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
        </>
      )}{' '}
    </section>
  );
}
