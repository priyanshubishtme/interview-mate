import { quantitative, dsa, languages } from './extraDrills.js';

import { aptitudeSet, dsaSet, languageSet } from './testBank.js';
const general = [
  [
    'Percentages',
    'A price rises by 20% and then falls by 20%. Starting at ₹500, what is the final price?',
    ['₹500', '₹480', '₹460', '₹520'],
    1,
    'Use the new base each time. Multiply 500 by 1.2 to get 600, then by 0.8 to get 480.',
  ],
  [
    'Work rates',
    'A takes 12 days to complete a job and B takes 18 days. How long will they take together at constant rates?',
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
    'The mean score on five tests is 72. Four scores total 286. What is the fifth score?',
    ['74', '72', '70', '76'],
    0,
    'The total is 5 times 72, or 360. Subtract 286.',
  ],
  [
    'Probability',
    'A bag contains 3 red and 2 blue balls. If you draw two balls at random without replacement, what is the probability that both are red?',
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
    'All testers are engineers. Some engineers are designers. Which conclusion about overlap between testers and designers is justified?',
    [
      'All testers are designers',
      'At least one tester must be a designer',
      'The overlap cannot be determined',
      'No overlap is possible',
    ],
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
    'An item costs ₹800 and sells for ₹920. What is the profit as a percentage of cost?',
    ['10%', '12%', '15%', '20%'],
    2,
    'Divide ₹120 profit by the ₹800 cost.',
  ],
  [
    'Discount',
    'What is the final price after a 25% discount on ₹960?',
    ['₹720', '₹740', '₹760', '₹800'],
    0,
    'Pay three quarters of 960.',
  ],
  [
    'Simple interest',
    'How much simple interest does ₹2,000 earn at 6% per year over three years?',
    ['₹120', '₹360', '₹380', '₹420'],
    1,
    'Multiply 2000 by 0.06 by 3.',
  ],
  [
    'Compound interest',
    'If ₹1,000 earns 10% interest compounded annually, what is the balance in rupees after two years?',
    ['1100', '1200', '1210', '1250'],
    2,
    'Multiply by 1.1 twice.',
  ],
  [
    'Time',
    'A car travels 180 km at 45 km/h. How many hours does the journey take?',
    ['3', '4', '5', '6'],
    1,
    'Time is distance divided by speed.',
  ],
  [
    'Relative speed',
    'Two trains start 150 km apart and travel towards each other at 40 km/h and 60 km/h. In how many minutes will they meet?',
    ['60', '75', '80', '90'],
    3,
    'Closing speed is 100 km/h. Convert 1.5 hours to minutes.',
  ],
  [
    'Pipes',
    'A pipe fills an empty tank in four hours. A leak drains a full tank in twelve hours. At constant rates, how many hours will the tank take to fill with the leak open?',
    ['6', '8', '10', '16'],
    0,
    'Subtract 1/12 from 1/4 to get 1/6 per hour.',
  ],
  [
    'Mixtures',
    'Milk and water are mixed in a 5:3 ratio. How much water is in 32 litres of the mixture?',
    ['8 L', '10 L', '12 L', '20 L'],
    2,
    'Water is three eighths of 32.',
  ],
  [
    'Ages',
    'A parent is three times as old as a child. Their ages sum to 48. How old is the child in years?',
    ['10', '12', '14', '16'],
    1,
    'The four equal shares sum to 48.',
  ],
  [
    'Weighted mean',
    'Ten students average 60 marks and another twenty average 75. What is the combined mean?',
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
    'Two fair coins are tossed independently. What is the probability of getting at least one head?',
    ['1/4', '1/2', '3/4', '1'],
    2,
    'Only the two-tails outcome fails out of four equally likely results.',
  ],
  [
    'LCM',
    'Bells ring every 6 and 8 minutes. How many minutes after ringing together will they next coincide?',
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
    'A rectangle has a perimeter of 34 cm and a length of 10 cm. What is its area in square centimetres?',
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
    'You walk 3 km east and then 4 km north. How far are you from your starting point in a straight line?',
    ['5 km', '6 km', '7 km', '12 km'],
    0,
    'Use the right triangle with legs 3 and 4.',
  ],
  [
    'Ranking',
    'Riya ranks 9th from the top and 14th from the bottom. If there are no ties, how many people are ranked?',
    ['21', '22', '23', '24'],
    1,
    'Subtract one because both counts include Riya.',
  ],
  [
    'Series',
    'Which consecutive square comes next in the sequence 4, 9, 16, 25, …?',
    ['30', '32', '36', '49'],
    2,
    'The next term is six squared.',
  ],
  [
    'Grammar',
    'Which verb completes this sentence in standard written English? “Neither option ___ suitable.”',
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

  [
    'HCF',
    'What is the largest square tile side, in centimetres, that exactly covers a 72 cm by 48 cm floor without cutting tiles?',
    ['6', '12', '24', '36'],
    2,
    'The greatest common divisor of 72 and 48 is 24.',
  ],
  [
    'Clocks',
    'What is the smaller angle between the hands of an analogue clock at 3:30?',
    ['75°', '90°', '105°', '60°'],
    0,
    'The hour hand is at 105° and the minute hand at 180°. Subtract to get 75°.',
  ],
  [
    'Calendars',
    'Today is Tuesday. What day will it be 45 days from today?',
    ['Thursday', 'Saturday', 'Sunday', 'Friday'],
    3,
    'Six full weeks leave three days. Count Wednesday, Thursday, Friday.',
  ],
  [
    'Boats',
    'A boat moves at 15 km/h downstream and 9 km/h upstream. What is the speed of the current in km/h?',
    ['6', '3', '12', '4'],
    1,
    'The difference is twice the current. Divide 6 by 2.',
  ],
  [
    'Partnership',
    'A invests ₹6,000 for 8 months and B invests ₹4,000 for 6 months. They divide ₹9,000 in proportion to capital multiplied by time. What does A receive?',
    ['₹3,000', '₹4,500', '₹6,000', '₹7,500'],
    2,
    '48,000 to 24,000 is 2 to 1. A receives two thirds.',
  ],
  [
    'Alligation',
    'How many litres of a 40% solution must be mixed with 6 litres of a 10% solution to get a 20% solution? Assume volumes add.',
    ['3', '4', '6', '9'],
    0,
    '0.4x + 0.6 = 0.2(x + 6). Therefore 0.2x = 0.6.',
  ],
  [
    'Median',
    'What is the median of 18, 7, 11, 3, 14 and 9?',
    ['9', '11', '12', '10'],
    3,
    'Sort to get 3, 7, 9, 11, 14, 18. Average 9 and 11.',
  ],
  [
    'Arithmetic progression',
    'An arithmetic progression starts at 7 and increases by 4 each term. What is its 15th term?',
    ['59', '63', '67', '71'],
    1,
    'There are 14 increments. Add 56 to 7.',
  ],
  [
    'Geometric progression',
    'A culture doubles every hour. Starting with 12 cells, how many cells are there after 5 hours?',
    ['60', '192', '384', '768'],
    2,
    'Multiply 12 by 2 raised to the fifth power.',
  ],
  [
    'Volume',
    'A tank measures 50 cm by 40 cm by 30 cm internally. How many litres can it hold?',
    ['6', '60', '600', '120'],
    1,
    'The volume is 60,000 cubic centimetres. Divide by 1,000.',
  ],
  [
    'Circles',
    'Using π = 22/7, what is the area in square centimetres of a circle with radius 7 cm?',
    ['44', '77', '308', '154'],
    3,
    'Multiply 22/7 by 7 squared.',
  ],
  [
    'Average speed',
    'A driver travels 60 km at 30 km/h and returns along the same route at 60 km/h. What is the average speed in km/h for the entire trip?',
    ['40', '45', '50', '36'],
    0,
    'Divide the total distance of 120 km by the total time of 3 hours.',
  ],
  [
    'Ratios',
    'If A:B = 2:3 and B:C = 4:5, what is A:C?',
    ['2:5', '3:5', '8:15', '5:8'],
    2,
    'Scale both ratios so B equals 12. A equals 8 and C equals 15.',
  ],
  [
    'Probability',
    'A fair six-sided die is rolled once. What is the probability of rolling a prime number?',
    ['1/3', '1/2', '2/3', '5/6'],
    1,
    'The primes are 2, 3 and 5. Three outcomes out of six qualify.',
  ],
  [
    'Work rates',
    'Eight equally productive workers finish a task in 15 days. How many days would 12 such workers need?',
    ['10', '12', '18', '20'],
    0,
    'The work requires 120 worker-days. Divide by 12.',
  ],
  [
    'Profit',
    'A seller marks an item 50% above cost and gives a 20% discount on the marked price. What is the profit percentage?',
    ['10%', '15%', '30%', '20%'],
    3,
    'For a cost of 100, the marked price is 150 and the sale price is 120.',
  ],
  [
    'Data interpretation',
    'A service receives 200 requests in the morning and 300 in the afternoon. If 10 and 15 requests fail respectively, what percentage fail overall?',
    ['4%', '5%', '10%', '12%'],
    1,
    '25 of 500 requests fail. Multiply the fraction by 100.',
  ],
  [
    'Ages',
    'Five years ago, Mira was twice as old as Arun. Arun is now 13. How old is Mira today?',
    ['16', '18', '21', '26'],
    2,
    'Arun was 8 and Mira was 16. Add five years.',
  ],
  [
    'Directions',
    'Facing north, you turn 90° clockwise, then 180° anticlockwise. Which way are you facing?',
    ['West', 'East', 'North', 'South'],
    0,
    'The first turn points east. A half-turn points west.',
  ],
  [
    'Divisibility',
    'Which number is divisible by both 3 and 5?',
    ['124', '125', '132', '135'],
    3,
    '135 ends in 5 and its digits add to 9.',
  ],
  [
    'Inequalities',
    'If 2x − 3 < 9, which is the greatest possible integer value of x?',
    ['4', '5', '6', '7'],
    1,
    'Adding 3 and dividing by 2 gives x < 6.',
  ],
  [
    'Conditional reasoning',
    'If a build fails, deployment stops. Deployment did not stop. What must be true under this rule?',
    [
      'The tests were skipped',
      'Deployment succeeded',
      'The build did not fail',
      'The build failed',
    ],
    2,
    'Apply the contrapositive. Nothing else about the deployment outcome follows.',
  ],
  [
    'Vocabulary',
    'Which word is closest in meaning to “concise” in the phrase “a concise summary”?',
    ['Brief', 'Incomplete', 'Uncertain', 'Detailed'],
    0,
    'Concise means using few words while conveying the intended point.',
  ],
  [
    'Grammar',
    'Which sentence uses the correct verb form?',
    [
      'The files was saved.',
      'The files has been saved.',
      'The files is saved.',
      'The files were saved.',
    ],
    3,
    'The plural subject “files” takes “were”.',
  ],
  ...quantitative,
];

export const drillGroups = {
  'General aptitude': [...general, ...aptitudeSet],
  DSA: [...dsa, ...dsaSet],
  'Language fundamentals': [...languages, ...languageSet],
};
// Saved tests use numeric indices. Preserve the original bank order when adding topics.
export const drills = [...general, ...dsa, ...languages, ...aptitudeSet, ...dsaSet, ...languageSet];
export const formulas = [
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

formulas.push(
  [
    'Profit and discount',
    'Profit % = 100 × (sale − cost) / cost. Apply a discount to the marked price, not the cost.',
  ],
  [
    'Alligation',
    'Low-to-high quantity ratio = (high − target) : (target − low). Keep concentration units consistent.',
  ],
  [
    'Relative speed',
    'Add speeds when approaching. Subtract for overtaking. Divide the initial gap by closing speed.',
  ],
  [
    'Boats',
    'Current = (downstream − upstream) / 2. Still-water speed is the average of the two speeds.',
  ],
  [
    'Round trips',
    'For equal distances at speeds a and b, use 2ab / (a + b). For unequal distances divide total distance by total time.',
  ],
  [
    'Partnership',
    'Split profit in proportion to capital × time. Convert every investment period to months first.',
  ],
  ['Ages', 'Age differences stay constant. Replace each current age x with x − n for n years ago.'],
  [
    'Clock angles',
    'At h:m, compare 30h + 0.5m with 6m degrees. Use the smaller of the gap and 360° minus the gap.',
  ],
  [
    'Calendars',
    'Ignore complete weeks. Move forward by the remainder after dividing days by seven.',
  ],
  [
    'GCD and LCM',
    'Use GCD for the largest equal group and LCM for the first shared cycle. For two positive integers their product equals GCD × LCM.',
  ],
  [
    'Remainders',
    'Dividend = divisor × quotient + remainder. For positive divisors, 0 ≤ remainder < divisor.',
  ],
  ['Divisibility', 'For 3 or 9, test the digit sum. For 5, check the last digit is 0 or 5.'],
  [
    'Sets',
    'Count either group as A + B − both. Subtract the union from the total to find neither.',
  ],
  [
    'Directions',
    'Track east minus west and north minus south. Straight-line distance = √(x² + y²).',
  ],
  ['Ranking', 'With no ties, total = rank from front + rank from back − 1.'],
  ['Progressions', 'Term n = a + (n−1)d for constant differences or a × rⁿ⁻¹ for constant ratios.'],
  [
    'Geometry',
    'Given perimeter P and length L, width = P/2 − L. Check that the width is positive before computing area. Circle area = πr².',
  ],
  ['Volume', 'Box volume = length × width × height. 1 litre = 1,000 cubic centimetres.'],
  [
    'Median',
    'Sort first. Take the centre observation or average the middle two for an even count.',
  ],
  [
    'Inequalities',
    'Reverse the inequality when multiplying or dividing by a negative number. Test the boundary separately.',
  ],
  [
    'Data interpretation',
    'Combine raw counts before computing a rate. A change from 60% to 70% is 10 percentage points.',
  ],
  [
    'Conditional reasoning',
    'If A implies B, absence of B rules out A. Observing B alone does not prove A.',
  ],
  [
    'Binary search',
    'With a half-open range [low, high), move low to mid + 1 for values below the target. Otherwise move high to mid to find the first match.',
  ],
  [
    'Stacks and queues',
    'Stacks remove the latest item. Queues remove the earliest. For a circular buffer of capacity n, advance an index with (index + 1) % n.',
  ],
  [
    'Trees and graphs',
    'An undirected tree with n nodes has n - 1 edges. Use breadth-first search for shortest paths in unweighted graphs.',
  ],
  [
    'Dynamic programming',
    'Define a state, write its base case, then express it using smaller states. For one- or two-step climbs, ways(n) = ways(n - 1) + ways(n - 2).',
  ],
  [
    'Prefix sums',
    'Store P[0] = 0 and P[i + 1] = P[i] + values[i]. The sum from l to r inclusive equals P[r + 1] - P[l].',
  ],
  [
    'JavaScript',
    'Use ?? for a default that preserves zero and false. Array.map transforms each entry. Array.filter retains entries that satisfy a predicate.',
  ],
  [
    'Python',
    'Slices exclude the stop index. Floor division rounds down even for negative results. Empty braces create a dictionary.',
  ],
  [
    'Java',
    'Compare string contents with equals. Integer division truncates toward zero. Overridden instance methods dispatch on the runtime type.',
  ],
  [
    'C++',
    'Use a const reference to read an existing value without copying it. A unique_ptr expresses exclusive ownership.',
  ],
  [
    'SQL',
    'COUNT(*) counts rows and COUNT(column) counts non-null values. WHERE filters rows before grouping and HAVING filters groups.',
  ],
);

formulas.push(
  [
    'Profit and loss',
    'Profit = selling price − cost price. Profit percent uses cost price as the base.',
  ],
  ['Discount', 'Sale price = marked price × (1 − discount rate). Successive discounts multiply.'],
  ['Simple interest', 'Interest = principal × annual rate × time in years.'],
  [
    'Compound interest',
    'Annual balance = principal × (1 + annual rate) raised to the number of years.',
  ],
  [
    'Equally likely outcomes',
    'For equally likely outcomes, probability = favorable outcomes / all outcomes.',
  ],
  ['Permutations', 'Ordered arrangements of r distinct items from n: n! / (n − r)!.'],
  ['Combinations', 'Unordered selections of r distinct items from n: n! / (r! × (n − r)!).'],
  ['Inclusion and exclusion', 'For two sets, |A ∪ B| = |A| + |B| − |A ∩ B|.'],
  [
    'Modular arithmetic',
    'Reduce intermediate sums and products modulo the divisor. Check repeating cycles for powers.',
  ],
  ['Mixtures', 'Track the amount of each ingredient before and after a change.'],
  ['Closing speed', 'For opposite directions add speeds. For the same direction subtract speeds.'],
  [
    'Average speed',
    'Divide total distance by total time. Do not average speeds unless the time intervals are equal.',
  ],
  [
    'Trains',
    'Passing a point uses train length. Passing a platform uses train length plus platform length.',
  ],
  [
    'Upstream and downstream',
    'Downstream speed = still-water speed + current. Upstream speed = still-water speed − current.',
  ],
  [
    'Clocks',
    'The minute hand moves 6 degrees per minute and the hour hand moves 0.5 degrees per minute.',
  ],
  ['Rectangle dimensions', 'Rectangle area = length × width. Perimeter = 2 × (length + width).'],
  ['Number systems', 'For positive integers a and b, gcd(a,b) × lcm(a,b) = a × b.'],
  [
    'Positions in a line',
    'If you are 4th from the front and 7th from the back, the line has 4 + 7 − 1 = 10 people.',
  ],
  ['Conditional logic', 'If A implies B, not B implies not A. B alone does not establish A.'],
  [
    'Debugging',
    'Reproduce the failure, isolate the smallest failing input, fix the cause and add a regression test.',
  ],
);

formulas.push(
  [
    'Weighted scores',
    'Multiply each score by its weight, then divide the sum by total weight. A 60 worth 25% and an 80 worth 75% give 75.',
  ],
  [
    'Replacement mixtures',
    'After replacing a fraction f with water n times, the original solute remaining is initial amount × (1 − f)ⁿ. Mix before each removal.',
  ],
  [
    'Pipes and leaks',
    'A pipe fills in 4 hours and a leak empties in 12. Net rate is 1/4 − 1/12 = 1/6 tank per hour.',
  ],
  [
    'Calendar shifts',
    '365 days move the weekday forward by one. A period containing 366 days moves it by two.',
  ],
  [
    'Displacement example',
    'Track east and north as positive coordinates. After 3 km east and 4 km south the displacement is 5 km southeast, while the distance walked is 7 km.',
  ],
  [
    'Divisibility by 11',
    'For 3 or 9, test the sum of digits. For 11, check whether the alternating digit sum is a multiple of 11.',
  ],
  [
    'Sequences',
    'For an arithmetic pattern, term n = first + (n − 1) × difference. For a geometric pattern, term n = first × ratioⁿ⁻¹.',
  ],
  [
    'Percentage points',
    'Check units and the denominator. A rise from 20% to 25% is 5 percentage points and a 25% relative increase.',
  ],
  [
    'Subject and verb',
    'Ignore intervening phrases when deciding number. In “The list of issues is long”, the subject is list.',
  ],
  [
    'Syllogisms',
    'If all A are B and some B are C, A and C may be disjoint. Draw two different valid diagrams before concluding.',
  ],
  [
    'Binary trees',
    'A binary tree with h levels has at most 2ʰ − 1 nodes. A chain has one node per level.',
  ],
  [
    'Sliding windows',
    'Maintain the current sum by adding the incoming element and subtracting the outgoing one. For fixed width this takes linear time.',
  ],
  [
    'Staircase recurrence',
    'Write the state, transition and base case before coding. For one- or two-step stairs, ways(n) = ways(n−1) + ways(n−2), starting with 1 and 1.',
  ],
  [
    'Graph traversal',
    'Use BFS for fewest edges in an unweighted graph. Mark nodes when enqueued. A visited set prevents cycles.',
  ],
  [
    'Database indexes',
    'For an index on (team, date), check whether the query constrains team before assuming a fast date lookup. Inspect the query plan.',
  ],
);
