import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArchiveTaxonomyPayload,
  ArchiveTaxonomyRow,
  buildCurriculumTreeFromTaxonomy,
  CurriculumTree,
  deriveSubjectStructureFromTaxonomy,
  fetchArchiveTaxonomy,
  invalidateNotesCache,
  loadCachedArchiveTaxonomy,
  SubjectRow,
  SubjectStructureData,
} from '../services/notesService';
import { TopicCacheDescriptor } from '../utils/archiveCache';

interface RefreshOptions {
  silent?: boolean;
  force?: boolean;
}

interface ArchiveTaxonomyContextValue {
  taxonomy: ArchiveTaxonomyRow[];
  subjects: SubjectRow[];
  manifest: CurriculumTree | null;
  isInitialLoading: boolean;
  isBackgroundRefreshing: boolean;
  error: string | null;
  ensureLoaded: () => Promise<void>;
  refreshTaxonomy: (options?: RefreshOptions) => Promise<ArchiveTaxonomyPayload | null>;
  getSubjectStructure: (subjectId: string) => SubjectStructureData | null;
  invalidateAndRefresh: (topicDescriptor?: TopicCacheDescriptor) => Promise<void>;
}

const ArchiveTaxonomyContext = createContext<ArchiveTaxonomyContextValue | null>(null);

export function ArchiveTaxonomyProvider({ children }: { children: React.ReactNode }) {
  const [taxonomy, setTaxonomy] = useState<ArchiveTaxonomyRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [hasData, setHasData] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isBackgroundRefreshing, setIsBackgroundRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasDataRef = useRef(false);
  const hasStartedInitRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const applyPayload = useCallback((payload: ArchiveTaxonomyPayload) => {
    if (!isMountedRef.current) return;
    hasDataRef.current = true;
    setTaxonomy(payload.taxonomy);
    setSubjects(payload.subjects);
    setHasData(true);
    setError(null);
    setIsInitialLoading(false);
  }, []);

  const refreshTaxonomy = useCallback(
    async ({ silent = false, force = true }: RefreshOptions = {}) => {
      if (!hasDataRef.current && !silent) {
        setIsInitialLoading(true);
      } else {
        setIsBackgroundRefreshing(true);
      }

      if (!silent) {
        setError(null);
      }

      try {
        const payload = await fetchArchiveTaxonomy(force);
        applyPayload(payload);
        return payload;
      } catch (err) {
        if (isMountedRef.current && !hasDataRef.current) {
          setError(err instanceof Error ? err.message : 'Failed to load notes from Supabase.');
        }
        return null;
      } finally {
        if (isMountedRef.current) {
          setIsInitialLoading(false);
          setIsBackgroundRefreshing(false);
        }
      }
    },
    [applyPayload]
  );

  const ensureLoaded = useCallback(async () => {
    if (hasStartedInitRef.current) {
      if (hasDataRef.current) {
        await refreshTaxonomy({ silent: true, force: true });
      } else {
        await refreshTaxonomy({ silent: false, force: false });
      }
      return;
    }

    hasStartedInitRef.current = true;
    const cached = await loadCachedArchiveTaxonomy();

    if (cached) {
      applyPayload(cached.data);
      // Silent background revalidation once cached data is visible
      void refreshTaxonomy({ silent: true, force: true });
      return;
    }

    await refreshTaxonomy({ silent: false, force: true });
  }, [applyPayload, refreshTaxonomy]);

  useEffect(() => {
    void ensureLoaded();
  }, [ensureLoaded]);

  const invalidateAndRefresh = useCallback(
    async (topicDescriptor?: TopicCacheDescriptor) => {
      await invalidateNotesCache(topicDescriptor);
      await refreshTaxonomy({ silent: hasDataRef.current, force: true });
    },
    [refreshTaxonomy]
  );

  const manifest = useMemo(() => {
    if (!hasData) return null;
    return buildCurriculumTreeFromTaxonomy(subjects, taxonomy);
  }, [hasData, subjects, taxonomy]);

  const getSubjectStructure = useCallback(
    (subjectId: string) => {
      if (!subjectId || !hasData) return null;
      return deriveSubjectStructureFromTaxonomy(subjectId, subjects, taxonomy);
    },
    [hasData, subjects, taxonomy]
  );

  const value = useMemo<ArchiveTaxonomyContextValue>(
    () => ({
      taxonomy,
      subjects,
      manifest,
      isInitialLoading,
      isBackgroundRefreshing,
      error,
      ensureLoaded,
      refreshTaxonomy,
      getSubjectStructure,
      invalidateAndRefresh,
    }),
    [
      taxonomy,
      subjects,
      manifest,
      isInitialLoading,
      isBackgroundRefreshing,
      error,
      ensureLoaded,
      refreshTaxonomy,
      getSubjectStructure,
      invalidateAndRefresh,
    ]
  );

  return (
    <ArchiveTaxonomyContext.Provider value={value}>
      {children}
    </ArchiveTaxonomyContext.Provider>
  );
}

export function useArchiveTaxonomy(): ArchiveTaxonomyContextValue {
  const ctx = useContext(ArchiveTaxonomyContext);
  if (!ctx) {
    throw new Error('useArchiveTaxonomy must be used inside ArchiveTaxonomyProvider.');
  }
  return ctx;
}
