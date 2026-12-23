// Adapted from priyanshubishtme/x at 08204f0 (Code Trial).
import { practiceChallenges } from './practiceChallenges.js';
export const PROBLEMS = [
  {
    id: 'merge-windows',
    title: 'Merge booking windows',
    difficulty: 'Easy',
    skill: 'Arrays and sorting',
    minutes: 25,
    fn: 'mergeWindows',
    summary: 'Collapse overlapping calendar bookings into the fewest windows.',
    statement: [
      'A room-booking service stores each booking as a pair [start, end] in minutes since midnight. Bookings arrive in any order and some overlap.',
      'Write mergeWindows(windows) that returns the merged list: overlapping or touching windows become one, and the result is sorted by start.',
    ],
    examples: [
      { input: '[[1,3],[2,6],[8,10],[15,18]]', output: '[[1,6],[8,10],[15,18]]' },
      { input: '[[1,4],[4,5]]', output: '[[1,5]]', note: 'Windows that touch are merged.' },
    ],
    constraints: [
      '0 ≤ windows.length ≤ 10⁴',
      'start ≤ end for every window',
      'Do not mutate the input if you can help it',
    ],
    starter: `/**
 * Merge overlapping booking windows.
 * @param {number[][]} windows pairs of [start, end]
 * @returns {number[][]} merged windows, sorted by start
 */
function mergeWindows(windows) {
  // Your code here
  return windows;
}
`,
    solution: `/**
 * Merge overlapping booking windows.
 * @param {number[][]} windows pairs of [start, end]
 * @returns {number[][]} merged windows, sorted by start
 */
function mergeWindows(windows) {
  const sorted = [...windows].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [start, end] of sorted) {
    const last = out[out.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      out.push([start, end]);
    }
  }
  return out;
}
`,
    tests: [
      {
        id: 't1',
        label: 'Overlapping pairs',
        args: [
          [
            [1, 3],
            [2, 6],
            [8, 10],
            [15, 18],
          ],
        ],
        expected: [
          [1, 6],
          [8, 10],
          [15, 18],
        ],
      },
      {
        id: 't2',
        label: 'Touching windows',
        args: [
          [
            [1, 4],
            [4, 5],
          ],
        ],
        expected: [[1, 5]],
      },
      { id: 't3', label: 'Empty input', args: [[]], expected: [] },
      {
        id: 't4',
        label: 'Unsorted input',
        args: [
          [
            [5, 7],
            [1, 2],
          ],
        ],
        expected: [
          [1, 2],
          [5, 7],
        ],
      },
      {
        id: 'h1',
        label: 'Window contains others',
        args: [
          [
            [1, 10],
            [2, 3],
            [4, 5],
          ],
        ],
        expected: [[1, 10]],
        hidden: true,
      },
      { id: 'h2', label: 'Zero-length window', args: [[[3, 3]]], expected: [[3, 3]], hidden: true },
    ],
    hints: [
      'Sort by start time first. After that, a window can only overlap the one you merged just before it.',
      'Keep the last merged window and extend its end with Math.max when the next start is not after it.',
      'Sorting costs O(n log n); the single pass afterwards is O(n). That is the best you can do here.',
    ],
  },
  {
    id: 'rate-limiter',
    title: 'Sliding-window rate limiter',
    difficulty: 'Medium',
    skill: 'Queues and time windows',
    minutes: 35,
    fn: 'rateLimit',
    summary: 'Decide which API requests to allow inside a rolling time window.',
    statement: [
      'An API gateway allows at most limit requests in any rolling window of windowMs milliseconds. Requests that are refused do not count toward the limit.',
      'Write rateLimit(timestamps, limit, windowMs). timestamps is sorted ascending; return an array of booleans saying whether each request is allowed. A request at time t counts the allowed requests in (t − windowMs, t].',
    ],
    examples: [
      { input: '[0, 100, 200, 300], 3, 1000', output: '[true, true, true, false]' },
      {
        input: '[0, 500, 1000, 1500], 2, 1000',
        output: '[true, true, true, true]',
        note: 'At 1500 the request at 500 has left the window.',
      },
    ],
    constraints: ['0 ≤ timestamps.length ≤ 10⁵', '1 ≤ limit ≤ 10³', 'Aim for O(n) overall'],
    starter: `/**
 * @param {number[]} timestamps sorted request times in ms
 * @param {number} limit max allowed requests per window
 * @param {number} windowMs window length in ms
 * @returns {boolean[]} whether each request is allowed
 */
function rateLimit(timestamps, limit, windowMs) {
  // Your code here
  return timestamps.map(() => true);
}
`,
    solution: `/**
 * @param {number[]} timestamps sorted request times in ms
 * @param {number} limit max allowed requests per window
 * @param {number} windowMs window length in ms
 * @returns {boolean[]} whether each request is allowed
 */
function rateLimit(timestamps, limit, windowMs) {
  const allowed = [];
  let head = 0;
  return timestamps.map((t) => {
    while (head < allowed.length && allowed[head] <= t - windowMs) head++;
    if (allowed.length - head < limit) {
      allowed.push(t);
      return true;
    }
    return false;
  });
}
`,
    tests: [
      {
        id: 't1',
        label: 'Fills the window',
        args: [[0, 100, 200, 300], 3, 1000],
        expected: [true, true, true, false],
      },
      {
        id: 't2',
        label: 'Window slides',
        args: [[0, 500, 1000, 1500], 2, 1000],
        expected: [true, true, true, true],
      },
      { id: 't3', label: 'No requests', args: [[], 5, 1000], expected: [] },
      {
        id: 't4',
        label: 'Same timestamp',
        args: [[10, 10, 10], 1, 50],
        expected: [true, false, false],
      },
      {
        id: 'h1',
        label: 'Window boundary',
        args: [[0, 999, 1000, 1001], 2, 1000],
        expected: [true, true, true, false],
        hidden: true,
      },
      {
        id: 'h2',
        label: 'Refused requests do not count',
        args: [[0, 1, 2, 1000, 1001], 2, 1000],
        expected: [true, true, false, true, true],
        hidden: true,
      },
    ],
    hints: [
      'Only allowed requests matter, so keep a list of the times you allowed.',
      'Because timestamps are sorted, the oldest allowed request is always the first to leave the window. A moving head index acts as a queue without shifting the array.',
      'Every allowed timestamp enters and leaves the queue once, so the whole pass is O(n).',
    ],
  },
  {
    id: 'top-words',
    title: 'Most frequent words',
    difficulty: 'Easy',
    skill: 'Hash maps',
    minutes: 20,
    fn: 'topWords',
    summary: 'Rank the words in a support ticket by how often they appear.',
    statement: [
      'Support tickets are tagged by their most common words. Write topWords(text, k) that returns the k most frequent words.',
      'Words are runs of letters, compared case-insensitively and returned in lower case. Break ties alphabetically.',
    ],
    examples: [
      { input: '"the cat and the hat and the bat", 2', output: '["the", "and"]' },
      { input: '"Go go GO stop", 1', output: '["go"]' },
    ],
    constraints: [
      '0 ≤ text.length ≤ 10⁵',
      '1 ≤ k ≤ 100',
      'Return fewer than k words if there are fewer',
    ],
    starter: `/**
 * @param {string} text
 * @param {number} k
 * @returns {string[]} the k most frequent words
 */
function topWords(text, k) {
  // Your code here
  return [];
}
`,
    solution: `/**
 * @param {string} text
 * @param {number} k
 * @returns {string[]} the k most frequent words
 */
function topWords(text, k) {
  const counts = new Map();
  for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, k)
    .map(([word]) => word);
}
`,
    tests: [
      {
        id: 't1',
        label: 'Basic ranking',
        args: ['the cat and the hat and the bat', 2],
        expected: ['the', 'and'],
      },
      {
        id: 't2',
        label: 'Ties sort alphabetically',
        args: ['b a c a b a', 3],
        expected: ['a', 'b', 'c'],
      },
      { id: 't3', label: 'Mixed case', args: ['Go go GO stop', 1], expected: ['go'] },
      { id: 'h1', label: 'Empty text', args: ['', 3], expected: [], hidden: true },
      {
        id: 'h2',
        label: 'Fewer words than k',
        args: ['x y z', 5],
        expected: ['x', 'y', 'z'],
        hidden: true,
      },
      {
        id: 'h3',
        label: 'Punctuation',
        args: ["Wait, wait... it's fine!", 2],
        expected: ['wait', 'fine'],
        hidden: true,
      },
    ],
    hints: [
      'Lower-case the text, then pull words out with a regular expression such as /[a-z]+/g.',
      'Count with a Map, then sort entries by count descending and by word ascending for ties.',
      'Sorting all distinct words is O(u log u). A heap of size k gets you O(u log k) if the interviewer asks.',
    ],
  },
  ...practiceChallenges,
];
