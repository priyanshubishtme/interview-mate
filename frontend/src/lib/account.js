import { clearSessionByokKeys } from './api';

let current = '';
export function accountKey(key) {
  return current ? key + ':' + current : key;
}
export function currentAccount() {
  return current;
}

async function verifier(password, salt) {
  const enc = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 600000 },
    material,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function unlock(email, password, create) {
  const name = email.trim().toLowerCase();
  const key = 'interviewmate_login:' + name;
  const record = JSON.parse(localStorage.getItem(key) || 'null');
  if (create) {
    if (record) throw new Error('Account already exists on this browser.');
    const salt = crypto.randomUUID();
    const hash = await verifier(password, salt);
    if (localStorage.getItem(key)) throw new Error('Account already exists on this browser.');
    localStorage.setItem(key, JSON.stringify({ salt, hash }));
  } else if (!record || (await verifier(password, record.salt)) !== record.hash)
    throw new Error('Check your email and password for this browser.');
  clearSessionByokKeys();
  current = name;
}
