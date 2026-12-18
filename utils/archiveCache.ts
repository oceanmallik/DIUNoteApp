import AsyncStorage from '@react-native-async-storage/async-storage';

export const ARCHIVE_TAXONOMY_CACHE_KEY = 'diu_archive_taxonomy_v1';
export const TOPIC_FILES_CACHE_PREFIX = 'diu_topic_files_v1_';

export interface CachedPayload<T> {
  data: T;
  updatedAt: number;
}

export interface TopicCacheDescriptor {
  department?: string | null;
  year?: string | null;
  semester?: string | null;
  subject: string;
  courseCode?: string | null;
  examType: string;
  topic: string;
}

export function toSafeCacheSegment(value: string | null | undefined): string {
  const cleaned = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'default';
}

export function getTopicCacheKey({
  department,
  year,
  semester,
  subject,
  examType,
  topic,
}: TopicCacheDescriptor): string {
  const parts = [
    toSafeCacheSegment(department),
    toSafeCacheSegment(year),
    toSafeCacheSegment(semester),
    toSafeCacheSegment(subject),
    toSafeCacheSegment(examType),
    toSafeCacheSegment(topic),
  ];
  return `${TOPIC_FILES_CACHE_PREFIX}${parts.join('__')}`;
}

/**
 * Load typed cached JSON `{ data, updatedAt }` from AsyncStorage.
 * Removes corrupted entries automatically if parsing or structure validation fails.
 */
export async function loadCache<T>(key: string): Promise<CachedPayload<T> | null> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch (err) {
    console.warn(`[archiveCache] Failed to read cache key "${key}":`, err);
    return null;
  }

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<CachedPayload<T>> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('data' in parsed) ||
      typeof parsed.updatedAt !== 'number'
    ) {
      throw new Error('Malformed cache payload');
    }
    return {
      data: parsed.data as T,
      updatedAt: parsed.updatedAt,
    };
  } catch (err) {
    console.warn(`[archiveCache] Removing corrupted cache entry "${key}":`, err);
    await AsyncStorage.removeItem(key).catch(() => {});
    return null;
  }
}

/**
 * Persist typed payload wrapped in `{ data, updatedAt }` to AsyncStorage.
 */
export async function saveCache<T>(key: string, data: T): Promise<void> {
  try {
    const payload: CachedPayload<T> = {
      data,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn(`[archiveCache] Failed to save cache key "${key}":`, err);
  }
}

/**
 * Remove a single key from AsyncStorage.
 */
export async function removeCache(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (err) {
    console.warn(`[archiveCache] Failed to remove cache key "${key}":`, err);
  }
}

/**
 * Remove all cached topic file lists (`diu_topic_files_v1_*`).
 */
export async function clearTopicFileCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const topicKeys = keys.filter((k) => k.startsWith(TOPIC_FILES_CACHE_PREFIX));
    if (topicKeys.length > 0) {
      await AsyncStorage.multiRemove(topicKeys);
    }
  } catch (err) {
    console.warn('[archiveCache] Failed to clear topic file caches:', err);
  }
}
