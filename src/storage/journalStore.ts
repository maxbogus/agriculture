/** Хранилище журнала решений в IndexedDB (локально, данные не покидают браузер). */
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import { decisionsForProfile } from '@/engine/journal';
import type { DecisionRecord } from '@/engine/journal';

interface AgriDB extends DBSchema {
  decisions: {
    key: string;
    value: DecisionRecord;
  };
}

const DB_NAME = 'agriculture';
const STORE = 'decisions';
const VERSION = 1;

async function openDatabase(): Promise<IDBPDatabase<AgriDB>> {
  return openDB<AgriDB>(DB_NAME, VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: 'id' });
      }
    },
  });
}

export async function saveDecision(record: DecisionRecord): Promise<void> {
  const database = await openDatabase();
  await database.put(STORE, record);
}

export async function listDecisions(profileName?: string): Promise<DecisionRecord[]> {
  const database = await openDatabase();
  const all = await database.getAll(STORE);
  const scoped = profileName === undefined ? all : decisionsForProfile(all, profileName);
  return [...scoped].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function loadDecision(id: string): Promise<DecisionRecord | undefined> {
  const database = await openDatabase();
  return database.get(STORE, id);
}
