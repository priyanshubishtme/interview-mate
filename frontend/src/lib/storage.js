import { accountKey } from './account';
const REPORTS_KEY = 'interviewmate_reports_v1';
const SETUP_KEY = 'interviewmate_setup_v1';

export function saveReport(report) {
  try {
    const existing = loadReports();
    const record = { ...report, saved_at: new Date().toISOString() };
    const next = [record, ...existing.filter((r) => r.session_id !== report.session_id)].slice(
      0,
      10,
    );
    localStorage.setItem(accountKey(REPORTS_KEY), JSON.stringify(next));
    return record;
  } catch {
    return report;
  }
}

export function loadReports() {
  try {
    const raw = localStorage.getItem(accountKey(REPORTS_KEY));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveSetupDraft(draft) {
  try {
    localStorage.setItem(accountKey(SETUP_KEY), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadSetupDraft() {
  try {
    const raw = localStorage.getItem(accountKey(SETUP_KEY));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
