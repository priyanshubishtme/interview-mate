import { accountKey } from './account';
/**
 * 100% local IndexedDB vault for interview recordings, transcripts, detection logs & reports.
 * Nothing in this module ever leaves the user's browser.
 */

const DB_NAME = 'interviewmate_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(accountKey(DB_NAME), DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'session_id' });
        store.createIndex('created_at', 'created_at', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSessionRecord(record, { maxVideosToKeep = 3 } = {}) {
  const db = await openDb();

  // Keep up to 3 most recent video recordings locally so older videos remain playable!
  if (record.video_blob && record.video_blob.size > 0) {
    await new Promise((resolve) => {
      const cleanupTx = db.transaction(STORE_NAME, 'readwrite');
      const cleanupStore = cleanupTx.objectStore(STORE_NAME);
      const getAllReq = cleanupStore.getAll();
      getAllReq.onsuccess = () => {
        const withVideo = (getAllReq.result || [])
          .filter(
            (x) => x.session_id !== record.session_id && x.video_blob && x.video_blob.size > 0,
          )
          .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
        const toPrune = withVideo.slice(Math.max(0, maxVideosToKeep - 1));
        for (const old of toPrune) {
          cleanupStore.put({
            ...old,
            video_blob: null,
            video_size_bytes: 0,
            has_video: false,
          });
        }
      };
      cleanupTx.oncomplete = () => resolve();
      cleanupTx.onerror = () => resolve();
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const payload = {
      ...record,
      created_at: record.created_at || new Date().toISOString(),
      video_size_bytes: record.video_blob ? record.video_blob.size : 0,
      has_video: Boolean(record.video_blob && record.video_blob.size > 0),
    };
    store.put(payload);
    tx.oncomplete = () => resolve(payload);
    tx.onerror = () => reject(tx.error);
  });
}

/** Returns lightweight metadata list (omitting heavy video blobs for fast rendering). */
export async function listSessions() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result || [])
        .map(({ video_blob, ...meta }) => ({
          ...meta,
          video_size_bytes: meta.video_size_bytes || (video_blob ? video_blob.size : 0),
          has_video: Boolean(meta.has_video || (video_blob && video_blob.size > 0)),
        }))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getSessionById(sessionId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(sessionId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteSessionById(sessionId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(sessionId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllSessions() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(1) + ' GB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
