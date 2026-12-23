// The first two cases double as examples. Keep expected results independent of the solution.
function challenge({
  id,
  title,
  skill,
  difficulty,
  minutes,
  signature,
  summary,
  task,
  limits,
  hints,
  body,
  cases,
}) {
  const fn = signature.split('(')[0];
  const tests = cases.map(([label, args, expected], i) => ({
    id: 'case-' + i,
    label,
    args,
    expected,
    hidden: i >= 3,
  }));
  return {
    id,
    title,
    skill,
    difficulty,
    minutes,
    fn,
    summary,
    statement: [summary, 'Implement ' + signature + '. ' + task],
    constraints: [limits],
    hints,
    starter: 'function ' + signature + ' {\n  // Write your solution here\n}\n',
    solution: 'function ' + signature + ' {\n' + body + '\n}',
    tests,
    examples: tests.slice(0, 2).map(({ args, expected }) => ({
      input: fn + '(' + args.map((x) => JSON.stringify(x)).join(', ') + ')',
      output: JSON.stringify(expected),
    })),
  };
}

export const practiceChallenges = [
  challenge({
    id: 'pair-sum',
    title: 'Find a matching pair',
    skill: 'Hash maps',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'pairSum(values, target)',
    summary: 'Find two distinct entries that add up to a target.',
    task: 'Return zero-based indices [i, j] with i < j. Prefer the smallest j, then the smallest i. Return [] if no pair exists.',
    limits: 'Up to 100,000 integers between -1 million and 1 million. Aim for a single pass.',
    hints: [
      'Before storing a value, look for its complement.',
      'Keep the first index for each distinct value.',
    ],
    body: `  const seen = new Map();
  for (let j = 0; j < values.length; j++) {
    const need = target - values[j];
    if (seen.has(need)) return [seen.get(need), j];
    if (!seen.has(values[j])) seen.set(values[j], j);
  }
  return [];`,
    cases: [
      ['Two prices', [[2, 7, 11], 9], [0, 1]],
      ['No match', [[4, 2], 8], []],
      ['Repeated entry', [[5, 5], 10], [0, 1]],
      ['Negative values', [[2, -3, 9, 1], -2], [1, 3]],
      ['First index', [[1, 1, 4], 5], [0, 2]],
      ['Earliest end', [[1, 4, 6, 9], 10], [1, 2]],
    ],
  }),
  challenge({
    id: 'first-position',
    title: 'First available slot',
    skill: 'Binary search',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'firstSlot(times, target)',
    summary: 'Locate the earliest appointment at or after a requested time.',
    task: 'Given sorted times in nondecreasing order, return the first zero-based index with time >= target. Return times.length when all slots are earlier.',
    limits: '0 to 100,000 integer times. Use logarithmic time.',
    hints: [
      'Maintain a half-open search interval.',
      'When the middle value equals the target, keep searching to its left.',
    ],
    body: `  let lo = 0,
    hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;`,
    cases: [
      ['Exact', [[1, 3, 6], 3], 1],
      ['Between slots', [[1, 3, 6], 4], 2],
      ['After closing', [[2, 4], 6], 2],
      ['Duplicates', [[3, 3, 3, 5], 3], 0],
      ['Empty calendar', [[], 3], 0],
      ['Before opening', [[9], 1], 0],
    ],
  }),
  challenge({
    id: 'balance',
    title: 'Validate brackets',
    skill: 'Stacks',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'balanced(text)',
    summary: 'Check whether every bracket closes in the right order.',
    task: 'Return a boolean. The empty string is valid. A closing bracket must match the most recent unclosed opening bracket.',
    limits: 'Up to 100,000 characters drawn from ()[]{}.',
    hints: [
      'Push expected closing brackets.',
      'Reject an unexpected closer immediately. Check the stack at the end.',
    ],
    body: `  const stack = [],
    close = { '(': ')', '[': ']', '{': '}' };
  for (const c of text) {
    if (close[c]) stack.push(close[c]);
    else if (stack.pop() !== c) return false;
  }
  return !stack.length;`,
    cases: [
      ['Nested', ['{[()]}'], true],
      ['Crossed', ['([)]'], false],
      ['Unfinished', ['(('], false],
      ['Empty', [''], true],
      ['Extra closer', ['[]]'], false],
      ['Adjacent groups', ['(){}[]'], true],
    ],
  }),
  challenge({
    id: 'move-zeros',
    title: 'Compact the sensor log',
    skill: 'Two pointers',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'compact(values)',
    summary: 'Move every zero to the end while keeping the order of all other readings.',
    task: 'Return an array of the same length. Try writing into the input array using a single write position.',
    limits: 'Up to 100,000 signed integers.',
    hints: [
      'Keep a pointer to the next nonzero destination.',
      'Fill the leftover positions with zeros.',
    ],
    body: `  let j = 0;
  for (const value of values) if (value !== 0) values[j++] = value;
  return values.fill(0, j);`,
    cases: [
      ['Mixed', [[0, 3, 0, 1]], [3, 1, 0, 0]],
      ['All nonzero', [[4, -3]], [4, -3]],
      ['No readings', [[]], []],
      ['Repeated readings', [[0, 2, 2, 0, 2]], [2, 2, 2, 0, 0]],
      ['All zero', [[0, 0]], [0, 0]],
      ['Negative first', [[-1, 0, -2]], [-1, -2, 0]],
    ],
  }),
  challenge({
    id: 'unique-run',
    title: 'Longest unique substring',
    skill: 'Sliding window',
    difficulty: 'Medium',
    minutes: 25,
    signature: 'uniqueRun(text)',
    summary: 'Measure the longest contiguous substring with no repeated characters.',
    task: 'Return its length as an integer. Treat uppercase and lowercase letters as distinct.',
    limits: 'Up to 100,000 ASCII characters, including spaces.',
    hints: [
      'Store the most recent position of each character.',
      'Move the left edge forward only if the repeat is inside the current window.',
    ],
    body: `  let left = 0,
    best = 0;
  const seen = new Map();
  for (let i = 0; i < text.length; i++) {
    if (seen.has(text[i])) left = Math.max(left, seen.get(text[i]) + 1);
    seen.set(text[i], i);
    best = Math.max(best, i - left + 1);
  }
  return best;`,
    cases: [
      ['Repeated pattern', ['abcabcbb'], 3],
      ['One letter', ['aaaa'], 1],
      ['Empty', [''], 0],
      ['Old repeat', ['abba'], 2],
      ['Case and spaces', ['a A'], 3],
      ['Middle window', ['pwwkew'], 3],
    ],
  }),
  challenge({
    id: 'sum-ranges',
    title: 'Daily totals',
    skill: 'Prefix sums',
    difficulty: 'Medium',
    minutes: 20,
    signature: 'rangeTotals(values, ranges)',
    summary: 'Answer multiple total-sales queries on a fixed daily ledger.',
    task: 'For each inclusive, zero-based range [left, right], return the sum of those days in query order. Negative entries represent refunds.',
    limits:
      'Up to 100,000 values and 100,000 valid ranges. Each amount is an integer within ±10,000.',
    hints: [
      'Build one prefix array with an initial zero.',
      'Subtract the prefix at left from the prefix at right + 1.',
    ],
    body: `  const prefix = [0];
  for (const x of values) prefix.push(prefix.at(-1) + x);
  return ranges.map(([l, r]) => prefix[r + 1] - prefix[l]);`,
    cases: [
      [
        'Overlapping',
        [
          [2, -1, 5],
          [
            [0, 1],
            [1, 2],
          ],
        ],
        [1, 4],
      ],
      ['One day', [[7], [[0, 0]]], [7]],
      ['No queries', [[4], []], []],
      [
        'Refunds',
        [
          [-5, -4, 1],
          [
            [0, 2],
            [1, 1],
          ],
        ],
        [-8, -4],
      ],
      [
        'Repeated',
        [
          [1, 2],
          [
            [0, 1],
            [0, 1],
          ],
        ],
        [3, 3],
      ],
      ['Zero total', [[2, -2], [[0, 1]]], [0]],
    ],
  }),
  challenge({
    id: 'max-sum',
    title: 'Best consecutive run',
    skill: 'Dynamic programming',
    difficulty: 'Medium',
    minutes: 20,
    signature: 'bestRun(values)',
    summary: 'Find the highest total over a nonempty block of consecutive days.',
    task: 'Return the sum. You must include at least one day, even when every value is negative.',
    limits: '1 to 100,000 integers between -10,000 and 10,000. Aim for constant extra space.',
    hints: [
      'Track the best run ending at the current index.',
      'At each step, extend the old run or start over with the current value.',
    ],
    body: `  let end = values[0],
    best = end;
  for (let i = 1; i < values.length; i++) {
    end = Math.max(values[i], end + values[i]);
    best = Math.max(best, end);
  }
  return best;`,
    cases: [
      ['Mixed', [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], 6],
      ['Losses', [[-4, -1, -2]], -1],
      ['Single day', [[8]], 8],
      ['Zeros', [[0, -3, 0]], 0],
      ['Whole run', [[2, 3, 4]], 9],
      ['Late recovery', [[7, -10, 4, 5]], 9],
    ],
  }),
  challenge({
    id: 'min-coins',
    title: 'Fewest tokens',
    skill: 'Dynamic programming',
    difficulty: 'Medium',
    minutes: 30,
    signature: 'minTokens(coins, amount)',
    summary: 'Pay an exact amount using as few tokens as possible.',
    task: 'Each denomination is available in unlimited quantity. Return the minimum count or -1 if payment is impossible.',
    limits: '0 to 30 distinct positive denominations. Integer amount from 0 to 10,000.',
    hints: [
      'Zero costs zero tokens. Mark other totals as unreachable initially.',
      'For each total, try removing one token of each valid denomination.',
    ],
    body: `  const dp = Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let i = 1; i <= amount; i++)
    for (const c of coins) if (c <= i) dp[i] = Math.min(dp[i], dp[i - c] + 1);
  return Number.isFinite(dp[amount]) ? dp[amount] : -1;`,
    cases: [
      ['Non-greedy', [[1, 3, 4], 6], 2],
      ['Impossible', [[2], 3], -1],
      ['Zero', [[2, 5], 0], 0],
      ['Empty', [[], 4], -1],
      ['Reuse', [[7, 3], 21], 3],
      ['Mixed', [[5, 2, 1], 11], 3],
    ],
  }),
  challenge({
    id: 'islands',
    title: 'Count island groups',
    skill: 'Grid traversal',
    difficulty: 'Medium',
    minutes: 30,
    signature: 'islands(grid)',
    summary: 'Count connected land regions in a rectangular map.',
    task: 'Each row is a string of 0s and 1s. Land is 1. Cells connect horizontally and vertically only. Return the number of regions.',
    limits: '0 to 200 rows and columns. Prefer an iterative traversal for large regions.',
    hints: [
      'Start a flood fill whenever you encounter unvisited land.',
      'Mark each cell before adding it to your stack to prevent duplicates.',
    ],
    body: `  const cells = grid.map((row) => row.split(''));
  let count = 0;
  for (let r = 0; r < cells.length; r++)
    for (let c = 0; c < cells[r].length; c++) {
      if (cells[r][c] !== '1') continue;
      count++;
      const stack = [[r, c]];
      cells[r][c] = '0';
      while (stack.length) {
        const [x, y] = stack.pop();
        for (const [i, j] of [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ]) {
          if (cells[i]?.[j] === '1') {
            cells[i][j] = '0';
            stack.push([i, j]);
          }
        }
      }
    }
  return count;`,
    cases: [
      ['Coastline', [['110', '010', '001']], 2],
      ['Diagonal', [['10', '01']], 2],
      ['Water', [['00']], 0],
      ['Empty', [[]], 0],
      ['Ring', [['111', '101', '111']], 1],
      ['Single row', [['10101']], 3],
    ],
  }),
  challenge({
    id: 'hops',
    title: 'Shortest transfer route',
    skill: 'Graphs',
    difficulty: 'Medium',
    minutes: 30,
    signature: 'hops(n, edges, start, end)',
    summary: 'Find the minimum number of links between two routers.',
    task: 'Routers are numbered from 0 to n - 1. Each pair in edges is a bidirectional link. Return -1 if the destination is unreachable.',
    limits: '1 to 10,000 routers and up to 30,000 links. Every link has equal cost.',
    hints: [
      'Build adjacency lists for both directions.',
      'Breadth-first search visits routers in increasing distance. Use a queue index.',
    ],
    body: `  const adj = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const q = [start],
    dist = Array(n).fill(-1);
  dist[start] = 0;
  for (let i = 0; i < q.length; i++)
    for (const v of adj[q[i]])
      if (dist[v] === -1) {
        dist[v] = dist[q[i]] + 1;
        q.push(v);
      }
  return dist[end];`,
    cases: [
      [
        'Chain',
        [
          3,
          [
            [0, 1],
            [1, 2],
          ],
          0,
          2,
        ],
        2,
      ],
      ['Disconnected', [3, [[0, 1]], 0, 2], -1],
      ['Same router', [1, [], 0, 0], 0],
      ['Reverse', [2, [[0, 1]], 1, 0], 1],
      [
        'Shortcut',
        [
          4,
          [
            [0, 1],
            [1, 2],
            [2, 3],
            [0, 3],
          ],
          0,
          3,
        ],
        1,
      ],
      [
        'Cycle',
        [
          4,
          [
            [0, 1],
            [1, 2],
            [2, 0],
            [2, 3],
          ],
          1,
          3,
        ],
        2,
      ],
    ],
  }),
  challenge({
    id: 'dependency-order',
    title: 'Can the build finish?',
    skill: 'Graphs',
    difficulty: 'Hard',
    minutes: 35,
    signature: 'canBuild(n, dependencies)',
    summary: 'Decide whether all build tasks can finish without a dependency cycle.',
    task: 'Tasks are numbered 0 through n - 1. Each pair [a, b] requires task a before b. Return true if some valid ordering exists, otherwise false.',
    limits: '0 to 20,000 tasks and up to 50,000 dependencies. Self-dependencies are possible.',
    hints: [
      'Count incoming edges per task.',
      'Remove tasks with no prerequisite and release their successors. Check how many tasks were removed.',
    ],
    body: `  const next = Array.from({ length: n }, () => []),
    degree = Array(n).fill(0);
  for (const [a, b] of dependencies) {
    next[a].push(b);
    degree[b]++;
  }
  const ready = [];
  for (let i = 0; i < n; i++) if (!degree[i]) ready.push(i);
  for (let i = 0; i < ready.length; i++)
    for (const v of next[ready[i]]) if (--degree[v] === 0) ready.push(v);
  return ready.length === n;`,
    cases: [
      [
        'Chain',
        [
          3,
          [
            [0, 1],
            [1, 2],
          ],
        ],
        true,
      ],
      [
        'Cycle',
        [
          2,
          [
            [1, 0],
            [0, 1],
          ],
        ],
        false,
      ],
      ['No tasks', [0, []], true],
      ['Self edge', [1, [[0, 0]]], false],
      [
        'Separate cycle',
        [
          5,
          [
            [0, 1],
            [2, 3],
            [3, 4],
            [4, 2],
          ],
        ],
        false,
      ],
      [
        'Diamond',
        [
          4,
          [
            [0, 1],
            [0, 2],
            [2, 3],
            [1, 3],
          ],
        ],
        true,
      ],
    ],
  }),
  challenge({
    id: 'window-highs',
    title: 'Rolling peak load',
    skill: 'Monotonic queue',
    difficulty: 'Hard',
    minutes: 35,
    signature: 'peaks(values, k)',
    summary: 'Report the maximum load in each consecutive window of k samples.',
    task: 'Return an array in window order. Each step removes one sample from the left and adds one on the right.',
    limits: '1 <= k <= values.length <= 100,000. Values are signed integers. Aim for linear time.',
    hints: [
      'Store candidate indices in decreasing order of value.',
      'Expire stale indices from the front. Remove smaller candidates from the back.',
    ],
    body: `  const queue = [],
    result = [];
  let head = 0;
  for (let i = 0; i < values.length; i++) {
    if (queue[head] <= i - k) head++;
    while (queue.length > head && values[queue.at(-1)] <= values[i])
      queue.pop();
    queue.push(i);
    if (i >= k - 1) result.push(values[queue[head]]);
  }
  return result;`,
    cases: [
      ['Moving peak', [[1, 3, -1, -3, 5, 3, 6, 7], 3], [3, 3, 5, 5, 6, 7]],
      ['Full window', [[4, 1, 2], 3], [4]],
      ['One sample', [[2, 1], 1], [2, 1]],
      ['Ties', [[3, 3, 1, 1], 2], [3, 3, 1]],
      ['Negative', [[-3, -2, -5], 2], [-2, -2]],
      ['Descending', [[5, 4, 3, 2], 2], [5, 4, 3]],
    ],
  }),
  challenge({
    id: 'traversal',
    title: 'Tree level totals',
    skill: 'Binary trees',
    difficulty: 'Medium',
    minutes: 25,
    signature: 'levelTotals(tree)',
    summary: 'Calculate the sum of node values at each depth of a binary tree.',
    task: 'Use zero-based array positions. Children of index i are at 2i+1 and 2i+2. A null denotes a missing node with no descendants. Return totals from root to deepest occupied level.',
    limits: 'Up to 100,000 positions with integer or null values. An empty tree has no levels.',
    hints: [
      'Level widths double at each step.',
      'Skip null nodes. Keep a level with total zero if it has real nodes.',
    ],
    body: `  const totals = [];
  tree.forEach((v, i) => {
    if (v === null) return;
    const depth = Math.floor(Math.log2(i + 1));
    totals[depth] = (totals[depth] ?? 0) + v;
  });
  return totals;`,
    cases: [
      ['Full tree', [[2, 3, 4, 1, 2, 3, 4]], [2, 7, 10]],
      ['Sparse', [[1, null, 2, null, null, 5]], [1, 2, 5]],
      ['Empty', [[]], []],
      ['Zero sum', [[0, -1, 1]], [0, 0]],
      ['Trailing nulls', [[2, null, null]], [2]],
      ['Negative', [[-5, -3, -4]], [-5, -7]],
    ],
  }),
  challenge({
    id: 'stable-groups',
    title: 'Group related words',
    skill: 'Hash maps',
    difficulty: 'Medium',
    minutes: 25,
    signature: 'groupWords(words)',
    summary: 'Group anagrams while preserving the order in which groups first appear.',
    task: 'Return an array of arrays. Words in each group must retain their input order, including duplicates. Two anagrams have identical letter counts.',
    limits:
      'Up to 5,000 lowercase English words, each up to 100 characters. Empty words are allowed.',
    hints: [
      'Sort the letters of each word to form a key.',
      'A Map preserves insertion order for distinct keys.',
    ],
    body: `  const groups = new Map();
  for (const word of words) {
    const key = [...word].sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  return [...groups.values()];`,
    cases: [
      ['Mixed groups', [['tea', 'bat', 'ate']], [['tea', 'ate'], ['bat']]],
      ['Duplicates', [['a', 'a']], [['a', 'a']]],
      ['No words', [[]], []],
      ['Empty words', [['', 'x', '']], [['', ''], ['x']]],
      ['Counts matter', [['aa', 'a', 'aaa']], [['aa'], ['a'], ['aaa']]],
      ['Order', [['zy', 'b', 'yz', 'c', 'b']], [['zy', 'yz'], ['b', 'b'], ['c']]],
    ],
  }),
  challenge({
    id: 'default-values',
    title: 'Resolve configuration',
    skill: 'JavaScript fundamentals',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'resolveOptions(values, fallback)',
    summary: 'Replace missing settings while preserving deliberate falsy values.',
    task: 'Return a new array replacing only null entries with fallback. Preserve zero, false and the empty string. Inputs contain JSON primitives only.',
    limits: '0 to 10,000 entries. The fallback may itself be null.',
    hints: ['Compare the behavior of || and ??.', 'Use map to return one output per entry.'],
    body: `  return values.map((value) => value ?? fallback);`,
    cases: [
      ['Zero is valid', [[null, 0, 1], 5], [5, 0, 1]],
      ['Boolean', [[false, null], true], [false, true]],
      ['Empty', [[], 0], []],
      ['Empty text', [['', null], 'x'], ['', 'x']],
      ['Null fallback', [[1, null], null], [1, null]],
      ['Mixed', [[null, '0', false, null], 0], [0, '0', false, 0]],
    ],
  }),

  challenge({
    id: 'range-block',
    title: 'Find the duplicate range',
    skill: 'Binary search',
    difficulty: 'Medium',
    minutes: 20,
    signature: 'findRange(values, target)',
    summary: 'Locate a contiguous block of equal readings in a sorted log.',
    task: 'Return the first and last zero-based positions of target in nondecreasing values. Return [-1,-1] when absent. Use O(log n) time.',
    limits: '0 to 100,000 integers in the range -1 million to 1 million, including the target.',
    hints: [
      'Search separately for the two boundaries.',
      'Find the first value greater than the target to locate the exclusive end.',
    ],
    body: `function bound(strict){
 let l=0,r=values.length;
 while(l<r){const m=Math.floor((l+r)/2);if(values[m]<target||(strict&&values[m]===target))l=m+1;else r=m;}
 return l;
 }
 const first=bound(false);
 return values[first]===target?[first,bound(true)-1]:[-1,-1];`,
    cases: [
      ['Block', [[1, 2, 2, 4], 2], [1, 2]],
      ['Missing', [[1, 4], 2], [-1, -1]],
      ['Empty', [[], 9], [-1, -1]],
      ['Entire log', [[4, 4, 4], 4], [0, 2]],
      ['Below zero', [[-4, -2, 0], -4], [0, 0]],
      ['End', [[2, 3], 3], [1, 1]],
    ],
  }),
  challenge({
    id: 'distinct-k',
    title: 'Distinct visitors per window',
    skill: 'Sliding window',
    difficulty: 'Medium',
    minutes: 25,
    signature: 'visitors(ids, k)',
    summary: 'Track how many different visitors appear in each consecutive group of k page views.',
    task: 'Return the count for each full window in order. If k exceeds the number of views return []. Aim for O(n) time.',
    limits: '0 to 100,000 integer IDs. 1 ≤ k ≤ 100,000.',
    hints: [
      'Track frequencies in a map.',
      'Remove a key when its last instance leaves the window.',
    ],
    body: `const counts=new Map(),result=[];
 ids.forEach((v,i)=>{
 counts.set(v,(counts.get(v)||0)+1);
 if(i>=k){const old=ids[i-k],n=counts.get(old)-1;if(n)counts.set(old,n);else counts.delete(old);}
 if(i>=k-1)result.push(counts.size);
 });
 return result;`,
    cases: [
      ['Overlaps', [[1, 1, 2, 3, 2], 3], [2, 3, 2]],
      ['Single view', [[8, 8], 1], [1, 1]],
      ['Empty', [[], 3], []],
      ['Identical', [[0, 0, 0], 2], [1, 1]],
      ['Long window', [[7], 2], []],
      ['Distinct', [[8, 2, 9, 7], 4], [4]],
    ],
  }),
  challenge({
    id: 'skip-adjacent',
    title: 'Non-adjacent shifts',
    skill: 'Dynamic programming',
    difficulty: 'Medium',
    minutes: 25,
    signature: 'bestPay(pay)',
    summary: 'Choose shifts to maximize total pay without taking two consecutive shifts.',
    task: 'Return the highest possible sum from non-adjacent entries. You may skip every shift.',
    limits: '0 to 100,000 nonnegative integers no larger than 10,000.',
    hints: [
      'Compare skipping the current shift with taking it.',
      'Only the previous two best totals are needed.',
    ],
    body: `let prev=0,best=0;
 for(const v of pay)[prev,best]=[best,Math.max(best,prev+v)];
 return best;`,
    cases: [
      ['Alternating', [[2, 7, 9, 3, 1]], 12],
      ['Middle', [[2, 10, 3]], 10],
      ['None', [[]], 0],
      ['Solo', [[5]], 5],
      ['Mixed', [[9, 1, 1, 9]], 18],
      ['Zeros', [[0, 0]], 0],
    ],
  }),
  challenge({
    id: 'schedule-check',
    title: 'Check two work queues',
    skill: 'Two pointers',
    difficulty: 'Easy',
    minutes: 15,
    signature: 'commonJobs(a, b)',
    summary: 'Two sorted queues may contain duplicate job IDs.',
    task: 'Return all common IDs in ascending order. For each ID keep as many copies as appear in both queues, using the smaller frequency. Use O(a.length + b.length) time.',
    limits: 'Each queue contains 0 to 100,000 nondecreasing integer IDs.',
    hints: [
      'Compare only the two current entries.',
      'Advance both positions on equality and otherwise advance the smaller ID.',
    ],
    body: `let i=0,j=0;const out=[];
 while(i<a.length&&j<b.length){
 if(a[i]===b[j]){out.push(a[i++]);j++;}
 else if(a[i]<b[j])i++;else j++;
 }
 return out;`,
    cases: [
      [
        'Repeated',
        [
          [1, 2, 2, 4],
          [2, 2, 2, 3],
        ],
        [2, 2],
      ],
      ['Disjoint', [[1], [2]], []],
      ['Empty', [[], [5]], []],
      [
        'All',
        [
          [1, 4],
          [1, 4],
        ],
        [1, 4],
      ],
      ['One match', [[3, 3], [3]], [3]],
      [
        'Signed',
        [
          [-5, 0, 4],
          [-5, 2, 4],
        ],
        [-5, 4],
      ],
    ],
  }),
];
