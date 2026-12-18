/**
 * Сессия и журнал доступа в IndexedDB (локально, без сервера).
 *
 * По образцу `journalStore.ts`: отдельная БД `agriculture-auth`, две таблицы
 * `state` (сессия) и `audit` (события). Пароль и его хеш не персистятся.
 */
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { AuditEvent, Session } from '@/auth/schema';

interface AuthStateRecord {
  key: string;
  session: Session | null;
}

interface AuthDB extends DBSchema {
  state: {
    key: string;
    value: AuthStateRecord;
  };
  audit: {
    key: string;
    value: AuditEvent;
  };
}

const DB_NAME = 'agriculture-auth';
const STATE_STORE = 'state';
const AUDIT_STORE = 'audit';
const VERSION = 1;
/** Держим журнал ограниченным, чтобы IndexedDB не рос бесконечно. */
const MAX_AUDIT_EVENTS = 200;

async function openDatabase(): Promise<IDBPDatabase<AuthDB>> {
  return openDB<AuthDB>(DB_NAME, VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STATE_STORE)) {
        database.createObjectStore(STATE_STORE, { keyPath: 'key' });
      }
      if (!database.objectStoreNames.contains(AUDIT_STORE)) {
        database.createObjectStore(AUDIT_STORE, { keyPath: 'id' });
      }
    },
  });
}

export async function loadSession(): Promise<Session | null> {
  const database = await openDatabase();
  const record = await database.get(STATE_STORE, 'session');
  return record?.session ?? null;
}

export async function saveSession(session: Session | null): Promise<void> {
  const database = await openDatabase();
  await database.put(STATE_STORE, { key: 'session', session });
}

/** Дописывает событие журнала и подрезает хвост до `MAX_AUDIT_EVENTS`. */
export async function appendAuditEvent(event: AuditEvent): Promise<void> {
  const database = await openDatabase();
  await database.put(AUDIT_STORE, event);
  const all = await database.getAll(AUDIT_STORE);
  if (all.length <= MAX_AUDIT_EVENTS) return;
  const sorted = [...all].sort((a, b) => (a.at < b.at ? -1 : 1));
  const excess = sorted.length - MAX_AUDIT_EVENTS;
  for (const old of sorted.slice(0, excess)) {
    await database.delete(AUDIT_STORE, old.id);
  }
}

/** События журнала, новые сверху. */
export async function listAuditEvents(): Promise<AuditEvent[]> {
  const database = await openDatabase();
  const all = await database.getAll(AUDIT_STORE);
  return [...all].sort((a, b) => (a.at < b.at ? 1 : -1));
}
