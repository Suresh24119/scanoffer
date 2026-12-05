import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 500;
const memoryDrafts = new Map<string, string>();

function draftKey(qrId: string) {
  return `scanoffer.qr.draft.${qrId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
}

export async function readOfflineQrDraft<T>(qrId: string): Promise<T | null> {
  const key = draftKey(qrId);
  try {
    let serialized = '';
    if (Platform.OS === 'web') {
      serialized = typeof window !== 'undefined' ? window.localStorage.getItem(key) || '' : memoryDrafts.get(key) || '';
    } else {
      const manifestValue = await SecureStore.getItemAsync(`${key}.meta`);
      if (!manifestValue) return null;
      const manifest = JSON.parse(manifestValue) as { chunks?: number };
      const count = Number(manifest.chunks || 0);
      if (!Number.isInteger(count) || count < 1 || count > 150) return null;
      const chunks = await Promise.all(Array.from({ length: count }, (_, index) => SecureStore.getItemAsync(`${key}.${index}`)));
      if (chunks.some((chunk) => chunk === null)) return null;
      serialized = chunks.join('');
    }
    return serialized ? JSON.parse(serialized) as T : null;
  } catch {
    return null;
  }
}

export async function writeOfflineQrDraft(qrId: string, value: unknown): Promise<boolean> {
  const key = draftKey(qrId);
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== 'string') return false;
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') {
        memoryDrafts.set(key, serialized);
      } else {
        window.localStorage.setItem(key, serialized);
      }
      return true;
    }

    const chunks = Array.from({ length: Math.ceil(serialized.length / CHUNK_SIZE) }, (_, index) =>
      serialized.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
    );
    const previousManifest = await SecureStore.getItemAsync(`${key}.meta`);
    const previousCount = Number(previousManifest ? JSON.parse(previousManifest).chunks || 0 : 0);
    await Promise.all(chunks.map((chunk, index) => SecureStore.setItemAsync(`${key}.${index}`, chunk)));
    await SecureStore.setItemAsync(`${key}.meta`, JSON.stringify({ chunks: chunks.length, saved_at: new Date().toISOString() }));
    await Promise.all(Array.from({ length: Math.max(0, previousCount - chunks.length) }, (_, index) =>
      SecureStore.deleteItemAsync(`${key}.${chunks.length + index}`),
    ));
    return true;
  } catch {
    return false;
  }
}

export async function deleteOfflineQrDraft(qrId: string): Promise<void> {
  const key = draftKey(qrId);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.removeItem(key);
      memoryDrafts.delete(key);
      return;
    }
    const manifestValue = await SecureStore.getItemAsync(`${key}.meta`);
    const count = Number(manifestValue ? JSON.parse(manifestValue).chunks || 0 : 0);
    await Promise.all([
      SecureStore.deleteItemAsync(`${key}.meta`),
      ...Array.from({ length: Math.min(Math.max(count, 0), 150) }, (_, index) => SecureStore.deleteItemAsync(`${key}.${index}`)),
    ]);
  } catch {
    // Local cleanup is best effort; published and server-saved drafts remain authoritative.
  }
}
