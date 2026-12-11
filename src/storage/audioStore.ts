/**
 * Voice recordings in IndexedDB (localStorage is too small for audio).
 * Never throws: when IndexedDB is missing or blocked, reads resolve to null and writes to false.
 */
import { isVoiceProfile, type VoiceProfile } from '../domain/voice';

/** `mp3` is added once converted for sharing; `transcript` once transcribed. */
export type StoredClip = { blob: Blob; profile: VoiceProfile; mp3?: Blob; transcript?: string };

const DB_NAME = 'vct-audio';
const DB_VERSION = 1;
const STORE = 'clips';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let persistRequested = false;

function openDb(): Promise<IDBDatabase | null> {
  dbPromise ??= new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest, map: (r: unknown) => T, fallback: T): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve) => {
        if (!db) return resolve(fallback);
        try {
          const req = op(db.transaction(STORE, mode).objectStore(STORE));
          req.onsuccess = () => resolve(map(req.result));
          req.onerror = () => resolve(fallback);
        } catch {
          resolve(fallback);
        }
      }),
  );
}

export function putClip(id: string, clip: StoredClip): Promise<boolean> {
  if (!persistRequested) {
    persistRequested = true;
    // Ask the browser not to evict recordings under storage pressure (best effort).
    void navigator.storage?.persist?.().catch(() => false);
  }
  return run('readwrite', (s) => s.put(clip, id), () => true, false);
}

export function getClip(id: string): Promise<StoredClip | null> {
  return run(
    'readonly',
    (s) => s.get(id),
    (r) => {
      const c = r as Partial<StoredClip> | undefined;
      if (!c || !(c.blob instanceof Blob) || !isVoiceProfile(c.profile)) return null;
      return {
        blob: c.blob,
        profile: c.profile,
        ...(c.mp3 instanceof Blob ? { mp3: c.mp3 } : {}),
        ...(typeof c.transcript === 'string' ? { transcript: c.transcript } : {}),
      };
    },
    null,
  );
}

export function deleteClip(id: string): Promise<boolean> {
  return run('readwrite', (s) => s.delete(id), () => true, false);
}

export function clearClips(): Promise<boolean> {
  return run('readwrite', (s) => s.clear(), () => true, false);
}
