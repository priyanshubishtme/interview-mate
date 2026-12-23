const vocabulary = [
  'Python',
  'Java',
  'JavaScript|JS',
  'TypeScript|TS',
  'C++',
  'C#',
  'Go|Golang',
  'Rust',
  'Kotlin',
  'Swift',
  'PHP',
  'Ruby',
  'Scala',
  '.NET',
  'HTML',
  'CSS',
  'React|React.js|ReactJS',
  'Angular',
  'Vue|Vue.js',
  'Node.js|NodeJS|Node JS',
  'Express.js|ExpressJS',
  'Next.js|NextJS',
  'Spring Boot',
  'Django',
  'Flask',
  'FastAPI',
  'SQL',
  'MySQL',
  'PostgreSQL|Postgres',
  'MongoDB',
  'Redis',
  'Kafka',
  'Spark',
  'AWS|Amazon Web Services',
  'Azure',
  'GCP|Google Cloud',
  'Linux',
  'Docker',
  'Kubernetes|K8s',
  'Terraform',
  'Git',
  'GitHub Actions',
  'Jenkins',
  'CI/CD',
  'GraphQL',
  'REST|RESTful',
  'Microservices',
  'Testing',
  'Pytest',
  'Jest',
  'Selenium',
  'Data structures',
  'Algorithms',
  'System design',
  'Machine learning',
  'Deep learning',
  'TensorFlow',
  'PyTorch',
  'Pandas',
  'NumPy',
  'Excel',
  'Power BI',
  'Tableau',
  'Statistics',
  'Data analysis',
  'Product management',
  'User research',
  'Agile',
  'Scrum',
  'Figma',
  'Communication',
  'Leadership',
  'Teamwork',
  'Problem solving|Problem-solving',
];
const mentions = (text, word) => {
  const escaped = word.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  const boundary = /^(js|ts)$/i.test(word) ? '(?:^|[^a-z0-9_+#.])' : '(?:^|[^a-z0-9_+#])';
  return new RegExp(boundary + escaped + '(?![a-z0-9_+#])', 'i').test(text);
};
export function checkResume(text = '', job = '', custom = '') {
  if (text.trim().length < 80) return null;
  const terms = vocabulary
    .map((s) => s.split('|'))
    .filter((group) => group.some((w) => mentions(job, w)));
  for (const term of custom
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (!terms.some((group) => group.some((w) => w.toLowerCase() === term.toLowerCase())))
      terms.push([term]);
  }
  const matched = [],
    missing = [];
  for (const group of terms)
    (group.some((w) => mentions(text, w)) ? matched : missing).push(group[0]);
  const rows = [];
  function add(label, points, ok, tip) {
    rows.push({ label, points, earned: ok ? points : 0, tip });
  }
  add(
    'Contact email',
    10,
    /\b[^\s@]+@[^\s@]+\.[a-z]{2,}\b/i.test(text),
    'Use a plain-text email address near your name.',
  );
  add(
    'Skills heading',
    10,
    /^\s*(?:technical |core |key |professional )?skills\b/im.test(text),
    'Group relevant tools under “Skills”.',
  );
  add(
    'Experience or projects',
    10,
    /^\s*(?:(?:professional|work|relevant|personal|selected|academic) )?(?:experience|projects?|internships?|employment)\b/im.test(
      text,
    ),
    'Use a Projects or Experience heading above your work.',
  );
  add(
    'Education or training',
    5,
    /^\s*(education|qualifications|certifications?|training|academic background)\b/im.test(text),
    'Label your education, training or certifications.',
  );
  add(
    'Action verbs',
    10,
    /\b(built|designed|delivered|reduced|developed|led|increased|launched|created|managed|automated|improved|deployed|tested|implemented|resolved|maintained|optimized|analysed|analyzed)\b/i.test(
      text,
    ),
    'Start a bullet with what you did, such as “Automated weekly reporting”.',
  );
  add(
    'Measured impact or scale',
    15,
    /\b\d+(?:[.,]\d+)?\s*(?:%|(?:ms|seconds?|hours?|users?|requests?|customers?|transactions?|records?|minutes?|days?|teams?|clients?)\b)/i.test(
      text,
    ),
    'Quantify a real outcome or scope, such as requests handled or time saved.',
  );
  if (terms.length)
    rows.push({
      label: 'Job keywords',
      points: 40,
      earned: Math.round((40 * matched.length) / terms.length),
      tip: 'Describe relevant skills in context. Only include skills you can demonstrate.',
    });
  const total = rows.reduce((n, r) => n + r.earned, 0);
  return { rows, matched, missing, total, score: terms.length ? total : null };
}
