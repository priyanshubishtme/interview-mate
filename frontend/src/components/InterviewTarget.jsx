import React from 'react';
const roles = [
  'Frontend Developer',
  'Python Backend Developer',
  'Full-Stack Engineer',
  'Data Analyst',
  'ML Intern',
  'DevOps Engineer',
  'Product Manager',
  'QA Engineer',
  'Java Developer',
  'Software Engineer',
];
const companies = [
  'TCS',
  'Cognizant',
  'Infosys',
  'Accenture',
  'Amazon',
  'Microsoft',
  'Google',
  'Atlassian',
  'Adobe',
];
const skills = ['SQL', 'Python', 'JavaScript', 'Testing', 'System design'];
export function RolePicker({ role, setRole }) {
  const [custom, setCustom] = React.useState(!roles.includes(role));
  return (
    <div className="space-y-2">
      <label className="qt-caption block">
        Target job role
        <select
          className="qt-input mt-2"
          value={custom ? '' : role}
          onChange={(e) => {
            setCustom(!e.target.value);
            setRole(e.target.value);
          }}
        >
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
          <option value="">Other role…</option>
        </select>
      </label>
      {custom && (
        <input
          aria-label="Custom role"
          className="qt-input"
          placeholder="Enter your target role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        />
      )}
    </div>
  );
}
export function BankPicker({ company, setCompany, skill, setSkill }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 mb-5">
      {[
        [company, setCompany, 'Practice bank', companies, 'General'],
        [skill, setSkill, 'Skill focus', skills, 'Across skills'],
      ].map(([value, set, label, options, placeholder]) => (
        <label key={label} className="qt-caption">
          {label}
          <select className="qt-input mt-2" value={value} onChange={(e) => set(e.target.value)}>
            <option value="">{placeholder}</option>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
