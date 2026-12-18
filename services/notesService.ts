import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ARCHIVE_TAXONOMY_CACHE_KEY,
  clearTopicFileCaches,
  getTopicCacheKey,
  loadCache,
  removeCache,
  saveCache,
  TopicCacheDescriptor,
} from '../utils/archiveCache';
import { R2_PUBLIC_URL, WORKER_URL, supabase } from './supabase';

const CACHE_SUBJECTS_KEY = '@cached_subjects_v2';
const CACHE_SUBMISSIONS_KEY = '@cached_submissions_v2';

const SUBMISSION_LIST_COLUMNS =
  'id, user_id, title, course_code, description, file_type, r2_key, file_size_bytes, is_pinned, upvotes_count, downloads_count, created_at, department, year, semester, subject, exam_type, topic, profiles!submissions_user_id_fkey(full_name)';
const SUBMISSION_DETAIL_COLUMNS =
  'id, user_id, title, course_code, description, file_type, r2_key, file_size_bytes, code_content, is_pinned, upvotes_count, downloads_count, created_at, department, year, semester, subject, exam_type, topic, profiles!submissions_user_id_fkey(full_name)';
const SUBJECT_COLUMNS = 'id, department, year, semester, course_code, subject_name';

export type SupportedFileType = 'pdf' | 'c' | 'cpp' | 'py' | 'sql';

export interface SubjectRow {
  id: string;
  department: string;
  year: string;
  semester: string;
  course_code: string;
  subject_name: string;
  created_at?: string;
}

export interface SubmissionProfile {
  full_name: string | null;
}

export interface SubmissionRow {
  id: string;
  user_id: string | null;
  title: string;
  course_code: string | null;
  description: string | null;
  file_type: SupportedFileType | string;
  r2_key: string | null;
  file_size_bytes: number | null;
  code_content: string | null;
  is_pinned?: boolean | null;
  upvotes_count: number | null;
  downloads_count: number | null;
  created_at: string;
  department: string | null;
  year: string | null;
  semester: string | null;
  subject: string | null;
  exam_type: 'Midterm' | 'Final' | string | null;
  topic: string | null;
  profiles?: SubmissionProfile | null;
}

export interface CurriculumSubject {
  id: string;
  title: string;
  courseCode: string;
  department: string;
  year: string;
  semester: string;
}

export interface CurriculumSemester {
  id: string;
  label: string;
  subjects: CurriculumSubject[];
}

export interface CurriculumYear {
  id: string;
  label: string;
  semesters: CurriculumSemester[];
}

export interface CurriculumDepartment {
  id: string;
  title: string;
  years: CurriculumYear[];
}

export interface CurriculumTree {
  departments: CurriculumDepartment[];
}

export interface NoteMaterialItem {
  id: string;
  userId: string | null;
  filename: string;
  title: string;
  url: string | null;
  r2Key: string | null;
  fileType: string;
  codeContent: string | null;
  description: string | null;
  isPinned: boolean;
  fileSizeBytes: number | null;
  downloadsCount: number;
  upvotesCount: number;
  authorName: string | null;
  courseCode: string | null;
  department?: string | null;
  year?: string | null;
  semester?: string | null;
  topic: string;
  examType: string;
  subjectTitle: string;
  createdAt: string;
}

export interface ArchiveTaxonomyRow {
  department: string;
  year: string;
  semester: string;
  subject: string;
  course_code: string | null;
  exam_type: string;
  topic: string;
  files_count: number;
}

export interface ArchiveTaxonomyPayload {
  taxonomy: ArchiveTaxonomyRow[];
  subjects: SubjectRow[];
}

export interface TopicSummary {
  topic: string;
  filesCount: number;
}

export interface SubjectStructureData {
  subject: CurriculumSubject;
  examTopics: Record<string, TopicSummary[]>;
}

export interface TopicFolder {
  topic: string;
  files: NoteMaterialItem[];
}

export interface SubjectMaterialsData {
  subject: CurriculumSubject;
  examTypes: Record<string, TopicFolder[]>;
}

let memorySubjects: SubjectRow[] | null = null;
let memorySubmissions: SubmissionRow[] | null = null;
let memoryTaxonomyPayload: ArchiveTaxonomyPayload | null = null;
const memoryTopicFiles = new Map<string, NoteMaterialItem[]>();
const memorySubmissionDetails = new Map<string, SubmissionRow>();
let inFlightFetchAll: Promise<{ subjects: SubjectRow[]; submissions: SubmissionRow[] }> | null = null;
let inFlightFetchSubmissions: Promise<SubmissionRow[]> | null = null;
let inFlightFetchTaxonomy: Promise<ArchiveTaxonomyPayload> | null = null;
const inFlightTopicFetches = new Map<string, Promise<NoteMaterialItem[]>>();

function withTimeout<T>(promise: PromiseLike<T>, ms = 15000, label = 'Request timed out.'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label));
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function naturalCompare(a: string | null | undefined, b: string | null | undefined): number {
  return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
}

function safeIdSegment(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'item';
}

/**
 * Construct a public Cloudflare R2 URL from a relative r2_key.
 */
export function buildR2Url(r2Key: string | null | undefined): string | null {
  if (!r2Key || typeof r2Key !== 'string') return null;
  const cleanKey = r2Key.trim().replace(/^\/+/, '');
  if (!cleanKey) return null;
  return encodeURI(`${R2_PUBLIC_URL}/${cleanKey}`);
}

export function isCodeFileType(fileType: string | null | undefined): boolean {
  const normalized = (fileType || '').toLowerCase();
  return normalized === 'c' || normalized === 'cpp' || normalized === 'py' || normalized === 'sql';
}

export function getFileTypeLabel(fileType: string | null | undefined): string {
  switch ((fileType || '').toLowerCase()) {
    case 'pdf':
      return 'PDF';
    case 'c':
      return 'C';
    case 'cpp':
      return 'C++';
    case 'py':
      return 'Python';
    case 'sql':
      return 'SQL';
    default:
      return (fileType || 'FILE').toUpperCase();
  }
}

export function formatFileSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Silently increment the download/open counter for a submission via Supabase RPC.
 */
export async function incrementDownloads(submissionId: string | null | undefined): Promise<void> {
  if (!submissionId) return;
  try {
    await supabase.rpc('increment_downloads', { sub_id: submissionId });
  } catch {
    // Silent background call
  }
}

function quotePg(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function normalizeTaxonomyRows(rawRows: unknown[]): ArchiveTaxonomyRow[] {
  const rows: ArchiveTaxonomyRow[] = [];
  for (const item of rawRows) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const department = typeof row.department === 'string' ? row.department.trim() : '';
    const year = typeof row.year === 'string' ? row.year.trim() : '';
    const semester = typeof row.semester === 'string' ? row.semester.trim() : '';
    const subject = typeof row.subject === 'string' ? row.subject.trim() : '';
    const courseCode = typeof row.course_code === 'string' ? row.course_code.trim() || null : null;
    const examType = (typeof row.exam_type === 'string' ? row.exam_type.trim() : '') || 'Midterm';
    const topic = (typeof row.topic === 'string' ? row.topic.trim() : '') || 'General';
    const filesCount = Number(row.files_count ?? 0);

    if (!subject && !courseCode) continue;

    rows.push({
      department,
      year,
      semester,
      subject,
      course_code: courseCode,
      exam_type: examType,
      topic,
      files_count: Number.isFinite(filesCount) ? filesCount : 0,
    });
  }
  return rows;
}

function aggregateFallbackTaxonomy(
  rows: {
    department: string | null;
    year: string | null;
    semester: string | null;
    subject: string | null;
    course_code: string | null;
    exam_type: string | null;
    topic: string | null;
  }[]
): ArchiveTaxonomyRow[] {
  const buckets = new Map<string, ArchiveTaxonomyRow>();
  for (const row of rows) {
    const department = (row.department || '').trim();
    const year = (row.year || '').trim();
    const semester = (row.semester || '').trim();
    const subject = (row.subject || '').trim();
    const courseCode = (row.course_code || '').trim() || null;
    const examType = (row.exam_type || '').trim() || 'Midterm';
    const topic = (row.topic || '').trim() || 'General';
    if (!subject && !courseCode) continue;

    const key = [department, year, semester, subject, courseCode || '', examType, topic]
      .map((s) => s.toLowerCase())
      .join('|');
    const existing = buckets.get(key);
    if (existing) {
      existing.files_count += 1;
    } else {
      buckets.set(key, {
        department,
        year,
        semester,
        subject,
        course_code: courseCode,
        exam_type: examType,
        topic,
        files_count: 1,
      });
    }
  }
  return Array.from(buckets.values());
}

/**
 * Load cached taxonomy `{ taxonomy, subjects }` from `diu_archive_taxonomy_v1`.
 */
export async function loadCachedArchiveTaxonomy(): Promise<CachedTaxonomyResult | null> {
  const cached = await loadCache<ArchiveTaxonomyPayload>(ARCHIVE_TAXONOMY_CACHE_KEY);
  if (!cached || !cached.data || !Array.isArray(cached.data.subjects) || !Array.isArray(cached.data.taxonomy)) {
    return null;
  }
  memoryTaxonomyPayload = cached.data;
  memorySubjects = cached.data.subjects;
  return cached;
}

export interface CachedTaxonomyResult {
  data: ArchiveTaxonomyPayload;
  updatedAt: number;
}

/**
 * Fetch archive folder taxonomy via `get_archive_taxonomy` RPC merged with `public.subjects`
 * (preserving empty subject folders), falling back to a lightweight `public.submissions` select if RPC errors.
 */
export async function fetchArchiveTaxonomy(forceRefresh = false): Promise<ArchiveTaxonomyPayload> {
  if (!forceRefresh && memoryTaxonomyPayload) {
    return memoryTaxonomyPayload;
  }

  if (!forceRefresh && inFlightFetchTaxonomy) {
    return inFlightFetchTaxonomy;
  }

  const request: Promise<ArchiveTaxonomyPayload> = (async () => {
    const [rpcRes, subjectsRes] = await withTimeout(
      Promise.all([
        supabase.rpc('get_archive_taxonomy'),
        supabase.from('subjects').select(SUBJECT_COLUMNS),
      ]),
      15000,
      'Timed out while loading archive taxonomy.'
    );

    if (subjectsRes.error) {
      throw new Error(subjectsRes.error.message);
    }

    const subjects = (subjectsRes.data || []) as SubjectRow[];
    let taxonomy: ArchiveTaxonomyRow[] = [];

    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      taxonomy = normalizeTaxonomyRows(rpcRes.data);
    } else {
      if (rpcRes.error) {
        console.warn('[notesService] get_archive_taxonomy RPC failed, falling back to lightweight select:', rpcRes.error.message);
      }
      const fallbackRes = await withTimeout(
        supabase
          .from('submissions')
          .select('department, year, semester, subject, course_code, exam_type, topic'),
        15000,
        'Timed out while loading fallback taxonomy.'
      );
      if (fallbackRes.error) {
        throw new Error(fallbackRes.error.message);
      }
      taxonomy = aggregateFallbackTaxonomy((fallbackRes.data || []) as any[]);
    }

    const payload: ArchiveTaxonomyPayload = { taxonomy, subjects };
    memoryTaxonomyPayload = payload;
    memorySubjects = subjects;

    await Promise.all([
      saveCache(ARCHIVE_TAXONOMY_CACHE_KEY, payload),
      AsyncStorage.setItem(CACHE_SUBJECTS_KEY, JSON.stringify(subjects)).catch(() => {}),
    ]);

    return payload;
  })().finally(() => {
    if (inFlightFetchTaxonomy === request) {
      inFlightFetchTaxonomy = null;
    }
  });

  inFlightFetchTaxonomy = request;
  return request;
}

/**
 * Fetch all subjects and submissions from Supabase with AsyncStorage offline cache fallback.
 * Omits `code_content` from list payloads for storage safety.
 */
export async function fetchSubjectsAndSubmissions(forceRefresh = false): Promise<{
  subjects: SubjectRow[];
  submissions: SubmissionRow[];
}> {
  if (!forceRefresh && memorySubjects && memorySubmissions) {
    return { subjects: memorySubjects, submissions: memorySubmissions };
  }

  if (inFlightFetchAll) {
    return inFlightFetchAll;
  }

  const request: Promise<{ subjects: SubjectRow[]; submissions: SubmissionRow[] }> = (async () => {
    try {
      const [subjectsRes, submissionsRes] = await withTimeout(
        Promise.all([
          supabase.from('subjects').select(SUBJECT_COLUMNS),
          supabase
            .from('submissions')
            .select(SUBMISSION_LIST_COLUMNS)
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false }),
        ]),
        15000,
        'Timed out while loading notes from Supabase.'
      );

      if (subjectsRes.error) throw new Error(subjectsRes.error.message);
      if (submissionsRes.error) throw new Error(submissionsRes.error.message);

      const subjects = (subjectsRes.data || []) as SubjectRow[];
      const submissions = (submissionsRes.data || []) as unknown as SubmissionRow[];

      memorySubjects = subjects;
      memorySubmissions = submissions;

      await Promise.all([
        AsyncStorage.setItem(CACHE_SUBJECTS_KEY, JSON.stringify(subjects)),
        AsyncStorage.setItem(CACHE_SUBMISSIONS_KEY, JSON.stringify(submissions)),
      ]).catch(() => {});

      return { subjects, submissions };
    } catch (err) {
      if (memorySubjects && memorySubmissions) {
        return { subjects: memorySubjects, submissions: memorySubmissions };
      }

      try {
        const [cachedSubjectsRaw, cachedSubmissionsRaw] = await Promise.all([
          AsyncStorage.getItem(CACHE_SUBJECTS_KEY),
          AsyncStorage.getItem(CACHE_SUBMISSIONS_KEY),
        ]);

        if (cachedSubjectsRaw) {
          const subjects = JSON.parse(cachedSubjectsRaw) as SubjectRow[];
          const submissions = cachedSubmissionsRaw ? (JSON.parse(cachedSubmissionsRaw) as SubmissionRow[]) : [];
          memorySubjects = subjects;
          memorySubmissions = submissions;
          return { subjects, submissions };
        }
      } catch {
        // Ignore cache read error
      }

      throw err instanceof Error ? err : new Error('Failed to load notes from Supabase.');
    }
  })().finally(() => {
    if (inFlightFetchAll === request) {
      inFlightFetchAll = null;
    }
  });

  inFlightFetchAll = request;
  return request;
}

/**
 * Fetch submissions metadata only (excluding `code_content`, with cache fallback) for global search.
 */
export async function fetchAllSubmissions(forceRefresh = false): Promise<SubmissionRow[]> {
  if (!forceRefresh && memorySubmissions) {
    return memorySubmissions;
  }

  if (inFlightFetchSubmissions) {
    return inFlightFetchSubmissions;
  }

  const request: Promise<SubmissionRow[]> = (async () => {
    try {
      const { data, error } = await withTimeout(
        supabase
          .from('submissions')
          .select(SUBMISSION_LIST_COLUMNS)
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false }),
        15000,
        'Timed out while loading submissions.'
      );

      if (error) throw new Error(error.message);

      const submissions = (data || []) as unknown as SubmissionRow[];
      memorySubmissions = submissions;

      await AsyncStorage.setItem(CACHE_SUBMISSIONS_KEY, JSON.stringify(submissions)).catch(() => {});
      return submissions;
    } catch (err) {
      if (memorySubmissions) {
        return memorySubmissions;
      }

      try {
        const cachedRaw = await AsyncStorage.getItem(CACHE_SUBMISSIONS_KEY);
        if (cachedRaw) {
          const submissions = JSON.parse(cachedRaw) as SubmissionRow[];
          memorySubmissions = submissions;
          return submissions;
        }
      } catch {
        // Ignore cache read error
      }
      throw err instanceof Error ? err : new Error('Failed to load submissions.');
    }
  })().finally(() => {
    if (inFlightFetchSubmissions === request) {
      inFlightFetchSubmissions = null;
    }
  });

  inFlightFetchSubmissions = request;
  return request;
}

/**
 * Build Department > Year > Semester > Subject hierarchy from `public.subjects`
 * merged with `get_archive_taxonomy` rows so empty folders stay visible.
 */
export function buildCurriculumTreeFromTaxonomy(
  subjects: SubjectRow[],
  taxonomy: ArchiveTaxonomyRow[] = []
): CurriculumTree {
  const deptMap = new Map<string, Map<string, Map<string, CurriculumSubject[]>>>();

  const ensureSlot = (deptName: string, yearName: string, semName: string) => {
    if (!deptMap.has(deptName)) {
      deptMap.set(deptName, new Map());
    }
    const yearMap = deptMap.get(deptName)!;
    if (!yearMap.has(yearName)) {
      yearMap.set(yearName, new Map());
    }
    const semMap = yearMap.get(yearName)!;
    if (!semMap.has(semName)) {
      semMap.set(semName, []);
    }
    return semMap.get(semName)!;
  };

  for (const row of subjects) {
    const dept = (row.department || 'General').trim();
    const year = (row.year || 'General').trim();
    const sem = (row.semester || 'General').trim();
    const list = ensureSlot(dept, year, sem);

    list.push({
      id: row.id,
      title: row.subject_name || 'Untitled Subject',
      courseCode: row.course_code || '',
      department: dept,
      year,
      semester: sem,
    });
  }

  for (const row of taxonomy) {
    const dept = (row.department || '').trim();
    const year = (row.year || '').trim();
    const sem = (row.semester || '').trim();
    const subjName = (row.subject || '').trim();
    if (!dept || !year || !sem || !subjName) continue;

    const list = ensureSlot(dept, year, sem);
    const exists = list.some(
      (s) => s.title.trim().toLowerCase() === subjName.toLowerCase()
    );
    if (!exists) {
      list.push({
        id: `virtual_${safeIdSegment(dept)}_${safeIdSegment(year)}_${safeIdSegment(sem)}_${safeIdSegment(subjName)}`,
        title: subjName,
        courseCode: row.course_code || '',
        department: dept,
        year,
        semester: sem,
      });
    }
  }

  const departments: CurriculumDepartment[] = Array.from(deptMap.entries())
    .sort(([a], [b]) => naturalCompare(a, b))
    .map(([deptTitle, yearMap]) => {
      const years: CurriculumYear[] = Array.from(yearMap.entries())
        .sort(([a], [b]) => naturalCompare(a, b))
        .map(([yearLabel, semMap]) => {
          const semesters: CurriculumSemester[] = Array.from(semMap.entries())
            .sort(([a], [b]) => naturalCompare(a, b))
            .map(([semLabel, subjList]) => ({
              id: safeIdSegment(semLabel),
              label: semLabel,
              subjects: [...subjList].sort((a, b) =>
                naturalCompare(a.courseCode || a.title, b.courseCode || b.title)
              ),
            }));

          return {
            id: safeIdSegment(yearLabel),
            label: yearLabel,
            semesters,
          };
        });

      return {
        id: safeIdSegment(deptTitle),
        title: deptTitle,
        years,
      };
    });

  return { departments };
}

/**
 * Derive a single subject's Exam Type > Topic folders immediately from in-memory taxonomy.
 */
export function deriveSubjectStructureFromTaxonomy(
  subjectId: string,
  subjects: SubjectRow[],
  taxonomy: ArchiveTaxonomyRow[]
): SubjectStructureData | null {
  const tree = buildCurriculumTreeFromTaxonomy(subjects, taxonomy);

  let matchedSubject: CurriculumSubject | null = null;
  for (const dept of tree.departments) {
    for (const year of dept.years) {
      for (const sem of year.semesters) {
        const match = sem.subjects.find(
          (s) =>
            s.id === subjectId ||
            s.courseCode.toLowerCase() === subjectId.toLowerCase() ||
            s.title.toLowerCase() === subjectId.toLowerCase()
        );
        if (match) {
          matchedSubject = match;
          break;
        }
      }
      if (matchedSubject) break;
    }
    if (matchedSubject) break;
  }

  if (!matchedSubject) return null;

  const targetSubjectName = matchedSubject.title.trim().toLowerCase();
  const targetDept = matchedSubject.department.trim().toLowerCase();
  const targetYear = matchedSubject.year.trim().toLowerCase();
  const targetSem = matchedSubject.semester.trim().toLowerCase();
  const targetCode = matchedSubject.courseCode.trim().toLowerCase();

  const examBuckets = new Map<string, Map<string, number>>();

  for (const row of taxonomy) {
    const rowSubject = (row.subject || '').trim().toLowerCase();
    const rowCode = (row.course_code || '').trim().toLowerCase();
    const rowDept = (row.department || '').trim().toLowerCase();
    const rowYear = (row.year || '').trim().toLowerCase();
    const rowSem = (row.semester || '').trim().toLowerCase();

    const nameOrCodeMatches =
      (rowSubject && rowSubject === targetSubjectName) ||
      (targetCode && rowCode && rowCode === targetCode);

    if (!nameOrCodeMatches) continue;
    if (rowDept && rowDept !== targetDept) continue;
    if (rowYear && rowYear !== targetYear) continue;
    if (rowSem && rowSem !== targetSem) continue;

    const examKey = (row.exam_type || 'Midterm').trim() || 'Midterm';
    const topicKey = (row.topic || 'General').trim() || 'General';

    if (!examBuckets.has(examKey)) {
      examBuckets.set(examKey, new Map());
    }
    const topicMap = examBuckets.get(examKey)!;
    topicMap.set(topicKey, (topicMap.get(topicKey) ?? 0) + (row.files_count ?? 0));
  }

  const examOrder = (label: string) => {
    const lower = label.toLowerCase();
    if (lower === 'midterm') return 0;
    if (lower === 'final') return 1;
    return 2;
  };

  const sortedExamEntries = Array.from(examBuckets.entries()).sort(([a], [b]) => {
    const orderDiff = examOrder(a) - examOrder(b);
    return orderDiff !== 0 ? orderDiff : naturalCompare(a, b);
  });

  const examTopics: Record<string, TopicSummary[]> = {};
  for (const [examName, topicMap] of sortedExamEntries) {
    examTopics[examName] = Array.from(topicMap.entries())
      .sort(([a], [b]) => naturalCompare(a, b))
      .map(([topic, filesCount]) => ({ topic, filesCount }));
  }

  return {
    subject: matchedSubject,
    examTopics,
  };
}

function stripCodeContentFromMaterials(items: NoteMaterialItem[]): NoteMaterialItem[] {
  return items.map((item) => (item.codeContent === null ? item : { ...item, codeContent: null }));
}

function sortMaterials(items: NoteMaterialItem[]): NoteMaterialItem[] {
  return [...items].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Load cached file metadata for a single topic folder (`diu_topic_files_v1_<safeKey>`).
 */
export async function loadCachedTopicFiles(
  descriptor: TopicCacheDescriptor
): Promise<NoteMaterialItem[] | null> {
  const key = getTopicCacheKey(descriptor);
  const mem = memoryTopicFiles.get(key);
  if (mem) return mem;

  const cached = await loadCache<NoteMaterialItem[]>(key);
  if (!cached || !Array.isArray(cached.data)) return null;

  const clean = stripCodeContentFromMaterials(cached.data);
  memoryTopicFiles.set(key, clean);
  return clean;
}

/**
 * Fetch fresh file metadata rows for a single topic folder from `public.submissions`
 * (excluding `code_content`) and persist to `diu_topic_files_v1_<safeKey>`.
 */
export async function fetchTopicFiles({
  subject,
  examType,
  topic,
  forceRefresh = false,
}: {
  subject: CurriculumSubject;
  examType: string;
  topic: string;
  forceRefresh?: boolean;
}): Promise<NoteMaterialItem[]> {
  const cacheKey = getTopicCacheKey({
    department: subject.department,
    year: subject.year,
    semester: subject.semester,
    subject: subject.title,
    courseCode: subject.courseCode,
    examType,
    topic,
  });

  if (!forceRefresh) {
    const inFlight = inFlightTopicFetches.get(cacheKey);
    if (inFlight) return inFlight;
  }

  const request: Promise<NoteMaterialItem[]> = (async () => {
    let query = supabase
      .from('submissions')
      .select(SUBMISSION_LIST_COLUMNS)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (subject.courseCode) {
      query = query.or(
        `subject.eq.${quotePg(subject.title)},course_code.eq.${quotePg(subject.courseCode)}`
      );
    } else {
      query = query.eq('subject', subject.title);
    }

    if (examType.trim().toLowerCase() === 'midterm') {
      query = query.or(`exam_type.eq.${quotePg(examType)},exam_type.is.null,exam_type.eq.""`);
    } else {
      query = query.eq('exam_type', examType);
    }

    if (topic.trim().toLowerCase() === 'general') {
      query = query.or(`topic.eq.${quotePg(topic)},topic.is.null,topic.eq.""`);
    } else {
      query = query.eq('topic', topic);
    }

    const { data, error } = await withTimeout(
      query,
      15000,
      'Timed out while loading topic files.'
    );

    if (error) {
      throw new Error(error.message);
    }

    const targetDept = subject.department.trim().toLowerCase();
    const targetYear = subject.year.trim().toLowerCase();
    const targetSem = subject.semester.trim().toLowerCase();

    const rows = ((data || []) as unknown as SubmissionRow[]).filter((sub) => {
      const subDept = (sub.department || '').trim().toLowerCase();
      const subYear = (sub.year || '').trim().toLowerCase();
      const subSem = (sub.semester || '').trim().toLowerCase();
      if (subDept && subDept !== targetDept) return false;
      if (subYear && subYear !== targetYear) return false;
      if (subSem && subSem !== targetSem) return false;
      return true;
    });

    const mapped = stripCodeContentFromMaterials(sortMaterials(rows.map(mapSubmissionToMaterial)));
    memoryTopicFiles.set(cacheKey, mapped);
    await saveCache(cacheKey, mapped);
    return mapped;
  })().finally(() => {
    if (inFlightTopicFetches.get(cacheKey) === request) {
      inFlightTopicFetches.delete(cacheKey);
    }
  });

  inFlightTopicFetches.set(cacheKey, request);
  return request;
}

/**
 * Silently prefetch and cache the first few topic file lists for a subject with limited concurrency.
 */
export async function prefetchSubjectTopics(
  subject: CurriculumSubject,
  examTopics: Record<string, TopicSummary[]>,
  maxTopics = 4,
  concurrency = 2
): Promise<void> {
  const queue: { examType: string; topic: string }[] = [];
  for (const [examType, topics] of Object.entries(examTopics)) {
    for (const entry of topics) {
      queue.push({ examType, topic: entry.topic });
      if (queue.length >= maxTopics) break;
    }
    if (queue.length >= maxTopics) break;
  }

  if (queue.length === 0) return;

  let cursor = 0;
  const workerCount = Math.min(concurrency, queue.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < queue.length) {
      const next = queue[cursor++];
      if (!next) break;
      try {
        await fetchTopicFiles({
          subject,
          examType: next.examType,
          topic: next.topic,
        });
      } catch {
        // Silent best-effort background prefetch
      }
    }
  });

  await Promise.all(workers);
}

/**
 * Build Department > Year > Semester > Subject hierarchy from public.subjects,
 * ensuring all fixed subjects appear even when they have 0 submissions.
 */
export function buildCurriculumTree(
  subjects: SubjectRow[],
  submissions: SubmissionRow[] = []
): CurriculumTree {
  const deptMap = new Map<string, Map<string, Map<string, CurriculumSubject[]>>>();

  const ensureSlot = (deptName: string, yearName: string, semName: string) => {
    if (!deptMap.has(deptName)) {
      deptMap.set(deptName, new Map());
    }
    const yearMap = deptMap.get(deptName)!;
    if (!yearMap.has(yearName)) {
      yearMap.set(yearName, new Map());
    }
    const semMap = yearMap.get(yearName)!;
    if (!semMap.has(semName)) {
      semMap.set(semName, []);
    }
    return semMap.get(semName)!;
  };

  for (const row of subjects) {
    const dept = (row.department || 'General').trim();
    const year = (row.year || 'General').trim();
    const sem = (row.semester || 'General').trim();
    const list = ensureSlot(dept, year, sem);

    list.push({
      id: row.id,
      title: row.subject_name || 'Untitled Subject',
      courseCode: row.course_code || '',
      department: dept,
      year,
      semester: sem,
    });
  }

  // Include any orphaned submission subjects that might not yet exist in public.subjects
  for (const sub of submissions) {
    const dept = (sub.department || '').trim();
    const year = (sub.year || '').trim();
    const sem = (sub.semester || '').trim();
    const subjName = (sub.subject || '').trim();
    if (!dept || !year || !sem || !subjName) continue;

    const list = ensureSlot(dept, year, sem);
    const exists = list.some(
      (s) => s.title.trim().toLowerCase() === subjName.toLowerCase()
    );
    if (!exists) {
      list.push({
        id: `virtual_${safeIdSegment(dept)}_${safeIdSegment(year)}_${safeIdSegment(sem)}_${safeIdSegment(subjName)}`,
        title: subjName,
        courseCode: sub.course_code || '',
        department: dept,
        year,
        semester: sem,
      });
    }
  }

  const departments: CurriculumDepartment[] = Array.from(deptMap.entries())
    .sort(([a], [b]) => naturalCompare(a, b))
    .map(([deptTitle, yearMap]) => {
      const years: CurriculumYear[] = Array.from(yearMap.entries())
        .sort(([a], [b]) => naturalCompare(a, b))
        .map(([yearLabel, semMap]) => {
          const semesters: CurriculumSemester[] = Array.from(semMap.entries())
            .sort(([a], [b]) => naturalCompare(a, b))
            .map(([semLabel, subjList]) => ({
              id: safeIdSegment(semLabel),
              label: semLabel,
              subjects: [...subjList].sort((a, b) =>
                naturalCompare(a.courseCode || a.title, b.courseCode || b.title)
              ),
            }));

          return {
            id: safeIdSegment(yearLabel),
            label: yearLabel,
            semesters,
          };
        });

      return {
        id: safeIdSegment(deptTitle),
        title: deptTitle,
        years,
      };
    });

  return { departments };
}

export function mapSubmissionToMaterial(sub: SubmissionRow): NoteMaterialItem {
  const fileType = (sub.file_type || 'pdf').toLowerCase();
  const isCode = isCodeFileType(fileType);
  return {
    id: sub.id,
    userId: sub.user_id ?? null,
    filename: sub.title,
    title: sub.title,
    url: isCode ? null : buildR2Url(sub.r2_key),
    r2Key: sub.r2_key ?? null,
    fileType,
    codeContent: sub.code_content ?? null,
    description: sub.description ?? null,
    isPinned: Boolean(sub.is_pinned),
    fileSizeBytes: sub.file_size_bytes ?? null,
    downloadsCount: sub.downloads_count ?? 0,
    upvotesCount: sub.upvotes_count ?? 0,
    authorName: sub.profiles?.full_name ?? null,
    courseCode: sub.course_code ?? null,
    department: sub.department ?? null,
    year: sub.year ?? null,
    semester: sub.semester ?? null,
    topic: (sub.topic || 'General').trim() || 'General',
    examType: (sub.exam_type || 'Midterm').trim() || 'Midterm',
    subjectTitle: sub.subject || sub.course_code || 'Notes',
    createdAt: sub.created_at,
  };
}

/**
 * Load a single subject and its submissions grouped by Exam Type > Topic > Files.
 */
export async function getSubjectMaterials(
  subjectId: string,
  forceRefresh = false
): Promise<SubjectMaterialsData> {
  const { subjects, submissions } = await fetchSubjectsAndSubmissions(forceRefresh);
  const tree = buildCurriculumTree(subjects, submissions);

  let matchedSubject: CurriculumSubject | null = null;
  for (const dept of tree.departments) {
    for (const year of dept.years) {
      for (const sem of year.semesters) {
        const match = sem.subjects.find(
          (s) =>
            s.id === subjectId ||
            s.courseCode.toLowerCase() === subjectId.toLowerCase() ||
            s.title.toLowerCase() === subjectId.toLowerCase()
        );
        if (match) {
          matchedSubject = match;
          break;
        }
      }
      if (matchedSubject) break;
    }
    if (matchedSubject) break;
  }

  if (!matchedSubject) {
    throw new Error('Subject not found in the database.');
  }

  const targetSubjectName = matchedSubject.title.trim().toLowerCase();
  const targetDept = matchedSubject.department.trim().toLowerCase();
  const targetYear = matchedSubject.year.trim().toLowerCase();
  const targetSem = matchedSubject.semester.trim().toLowerCase();
  const targetCode = matchedSubject.courseCode.trim().toLowerCase();

  const matchingSubs = submissions.filter((sub) => {
    const subSubject = (sub.subject || '').trim().toLowerCase();
    const subCode = (sub.course_code || '').trim().toLowerCase();
    const subDept = (sub.department || '').trim().toLowerCase();
    const subYear = (sub.year || '').trim().toLowerCase();
    const subSem = (sub.semester || '').trim().toLowerCase();

    const nameOrCodeMatches =
      (subSubject && subSubject === targetSubjectName) ||
      (targetCode && subCode && subCode === targetCode);

    if (!nameOrCodeMatches) return false;
    if (subDept && subDept !== targetDept) return false;
    if (subYear && subYear !== targetYear) return false;
    if (subSem && subSem !== targetSem) return false;
    return true;
  });

  // Group into Exam Type (Midterm, Final, ...) > Topic > Files
  const examBuckets = new Map<string, Map<string, NoteMaterialItem[]>>();

  for (const sub of matchingSubs) {
    const item = mapSubmissionToMaterial(sub);
    const examKey = item.examType;
    const topicKey = item.topic;

    if (!examBuckets.has(examKey)) {
      examBuckets.set(examKey, new Map());
    }
    const topicMap = examBuckets.get(examKey)!;
    if (!topicMap.has(topicKey)) {
      topicMap.set(topicKey, []);
    }
    topicMap.get(topicKey)!.push(item);
  }

  const examOrder = (label: string) => {
    const lower = label.toLowerCase();
    if (lower === 'midterm') return 0;
    if (lower === 'final') return 1;
    return 2;
  };

  const sortedExamEntries = Array.from(examBuckets.entries()).sort(([a], [b]) => {
    const orderDiff = examOrder(a) - examOrder(b);
    return orderDiff !== 0 ? orderDiff : naturalCompare(a, b);
  });

  const examTypes: Record<string, TopicFolder[]> = {};
  for (const [examName, topicMap] of sortedExamEntries) {
    const folders: TopicFolder[] = Array.from(topicMap.entries())
      .sort(([a], [b]) => naturalCompare(a, b))
      .map(([topic, files]) => ({
        topic,
        files: [...files].sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }),
      }));
    examTypes[examName] = folders;
  }

  return {
    subject: matchedSubject,
    examTypes,
  };
}

/**
 * Resolve a single submission by ID.
 * Fetches full detail (including `code_content` on demand) when needed for viewing.
 */
export async function getSubmissionById(id: string): Promise<SubmissionRow | null> {
  if (!id) return null;

  const memDetail = memorySubmissionDetails.get(id);
  if (memDetail) {
    return memDetail;
  }

  const { data, error } = await withTimeout(
    supabase
      .from('submissions')
      .select(SUBMISSION_DETAIL_COLUMNS)
      .eq('id', id)
      .single(),
    15000,
    'Timed out while loading resource details.'
  );

  if (!error && data) {
    const row = data as unknown as SubmissionRow;
    memorySubmissionDetails.set(id, row);
    return row;
  }

  if (memorySubmissions) {
    const hit = memorySubmissions.find((s) => s.id === id);
    if (hit && !isCodeFileType(hit.file_type)) return hit;
  }

  return null;
}

export function getDistinctDepartments(subjects: SubjectRow[]): string[] {
  const defaults = ['SWE', 'CSE', 'EEE', 'BBA'];
  const set = new Set<string>(defaults);
  for (const row of subjects) {
    const dept = (row.department || '').trim();
    if (dept) set.add(dept);
  }
  return Array.from(set);
}

export async function invalidateNotesCache(topicDescriptor?: TopicCacheDescriptor): Promise<void> {
  memorySubjects = null;
  memorySubmissions = null;
  memoryTaxonomyPayload = null;
  memorySubmissionDetails.clear();
  inFlightFetchAll = null;
  inFlightFetchSubmissions = null;
  inFlightFetchTaxonomy = null;

  const removals: Promise<unknown>[] = [
    removeCache(ARCHIVE_TAXONOMY_CACHE_KEY),
    AsyncStorage.removeItem(CACHE_SUBJECTS_KEY).catch(() => {}),
    AsyncStorage.removeItem(CACHE_SUBMISSIONS_KEY).catch(() => {}),
  ];

  if (topicDescriptor) {
    const topicKey = getTopicCacheKey(topicDescriptor);
    memoryTopicFiles.delete(topicKey);
    inFlightTopicFetches.delete(topicKey);
    removals.push(removeCache(topicKey));
  } else {
    memoryTopicFiles.clear();
    inFlightTopicFetches.clear();
    removals.push(clearTopicFileCaches());
  }

  await Promise.all(removals);
}

export async function fetchUserUpvotes(userId: string | null | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('upvotes')
        .select('submission_id')
        .eq('user_id', userId),
      8000,
      'Timed out while loading upvotes.'
    );

    if (error || !data) return new Set();
    return new Set(data.map((row: { submission_id: string }) => row.submission_id));
  } catch {
    return new Set();
  }
}

export async function toggleSubmissionUpvote(
  userId: string,
  submissionId: string,
  currentlyUpvoted: boolean
): Promise<boolean> {
  if (currentlyUpvoted) {
    const { error } = await supabase
      .from('upvotes')
      .delete()
      .eq('user_id', userId)
      .eq('submission_id', submissionId);

    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('upvotes')
      .insert({ user_id: userId, submission_id: submissionId });

    if (error) throw new Error(error.message);
  }

  const delta = currentlyUpvoted ? -1 : 1;
  if (memorySubmissions) {
    memorySubmissions = memorySubmissions.map((s) =>
      s.id === submissionId
        ? { ...s, upvotes_count: Math.max(0, (s.upvotes_count ?? 0) + delta) }
        : s
    );
    AsyncStorage.setItem(CACHE_SUBMISSIONS_KEY, JSON.stringify(memorySubmissions)).catch(() => {});
  }

  const cachedDetail = memorySubmissionDetails.get(submissionId);
  if (cachedDetail) {
    memorySubmissionDetails.set(submissionId, {
      ...cachedDetail,
      upvotes_count: Math.max(0, (cachedDetail.upvotes_count ?? 0) + delta),
    });
  }

  for (const [cacheKey, items] of memoryTopicFiles.entries()) {
    if (items.some((item) => item.id === submissionId)) {
      const updated = items.map((item) =>
        item.id === submissionId
          ? { ...item, upvotesCount: Math.max(0, item.upvotesCount + delta) }
          : item
      );
      memoryTopicFiles.set(cacheKey, updated);
      saveCache(cacheKey, updated).catch(() => {});
    }
  }

  return !currentlyUpvoted;
}

export async function deleteSubmission({
  submissionId,
  fileType,
  r2Key,
  accessToken,
}: {
  submissionId: string;
  fileType: string;
  r2Key: string | null | undefined;
  accessToken: string;
}): Promise<void> {
  if ((fileType || '').toLowerCase() === 'pdf' && r2Key) {
    const workerRes = await fetch(WORKER_URL, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        submissionId,
        r2Key,
      }),
    });

    if (!workerRes.ok) {
      let errMsg = `Failed to delete file from storage (${workerRes.status}).`;
      try {
        const body = await workerRes.json();
        if (body?.error) errMsg = body.error;
      } catch {
        // Ignore parse error
      }
      throw new Error(errMsg);
    }
  }

  const { error } = await supabase.from('submissions').delete().eq('id', submissionId);
  if (error) throw new Error(error.message);

  if (memorySubmissions) {
    memorySubmissions = memorySubmissions.filter((s) => s.id !== submissionId);
    AsyncStorage.setItem(CACHE_SUBMISSIONS_KEY, JSON.stringify(memorySubmissions)).catch(() => {});
  }
}

export async function fetchPinnedSubmissions(): Promise<SubmissionRow[]> {
  const { data, error } = await supabase
    .from('submissions')
    .select(SUBMISSION_LIST_COLUMNS)
    .eq('is_pinned', true)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as unknown as SubmissionRow[];
}

export async function fetchUserPinnedIds(userId: string | null | undefined): Promise<Set<string>> {
  if (!userId) return new Set();

  try {
    const { data, error } = await withTimeout(
      supabase
        .from('pinned_notes')
        .select('submission_id')
        .eq('user_id', userId),
      8000,
      'Timed out while loading pinned notes.'
    );

    if (error || !data) return new Set();
    return new Set(data.map((row: { submission_id: string }) => row.submission_id));
  } catch {
    return new Set();
  }
}

export async function fetchUserPinnedNotes(userId: string | null | undefined): Promise<SubmissionRow[]> {
  if (!userId) return [];

  const { data, error } = await supabase
    .from('pinned_notes')
    .select(
      'created_at, submissions!inner(id, user_id, title, course_code, description, file_type, r2_key, file_size_bytes, upvotes_count, downloads_count, created_at, department, year, semester, subject, exam_type, topic, profiles!submissions_user_id_fkey(full_name))'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data || []) as unknown as {
    created_at: string;
    submissions: SubmissionRow | SubmissionRow[] | null;
  }[];

  const flattened: SubmissionRow[] = [];
  for (const row of rows) {
    if (!row.submissions) continue;
    if (Array.isArray(row.submissions)) {
      if (row.submissions[0]) flattened.push(row.submissions[0]);
    } else {
      flattened.push(row.submissions);
    }
  }
  return flattened;
}

export async function togglePinNote(
  userId: string,
  submissionId: string,
  currentlyPinned: boolean
): Promise<boolean> {
  if (currentlyPinned) {
    const { error } = await supabase
      .from('pinned_notes')
      .delete()
      .eq('user_id', userId)
      .eq('submission_id', submissionId);

    if (error) throw new Error(error.message);
    return false;
  }

  const { error } = await supabase
    .from('pinned_notes')
    .insert({ user_id: userId, submission_id: submissionId });

  if (error) throw new Error(error.message);
  return true;
}

export interface MonthlyLeaderboardEntry {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string | null;
  monthly_points: number;
  uploads_count: number;
  upvotes_count: number;
}

export interface AllTimeLeaderboardEntry {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string | null;
  all_time_points: number;
  uploads_count: number;
}

/**
 * Fetch the monthly contributor leaderboard via Supabase RPC.
 */
export async function fetchMonthlyLeaderboard(limit = 25): Promise<MonthlyLeaderboardEntry[]> {
  const { data, error } = await supabase.rpc('get_monthly_leaderboard', {
    limit_count: limit,
  });

  if (error) {
    throw new Error(error.message);
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((row: Record<string, unknown>) => ({
    id: String(row.id ?? ''),
    full_name: typeof row.full_name === 'string' ? row.full_name : null,
    avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    role: typeof row.role === 'string' ? row.role : null,
    monthly_points: Number(row.monthly_points ?? 0),
    uploads_count: Number(row.uploads_count ?? 0),
    upvotes_count: Number(row.upvotes_count ?? 0),
  }));
}

/**
 * Fetch the all-time contributor leaderboard via Supabase RPC.
 */
export async function fetchAllTimeLeaderboard(limit = 25): Promise<AllTimeLeaderboardEntry[]> {
  const { data, error } = await supabase.rpc('get_all_time_leaderboard', {
    limit_count: limit,
  });

  if (error) {
    throw new Error(error.message);
  }

  const rows = Array.isArray(data) ? data : [];
  return rows.map((row: Record<string, unknown>) => ({
    id: String(row.id ?? ''),
    full_name: typeof row.full_name === 'string' ? row.full_name : null,
    avatar_url: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    role: typeof row.role === 'string' ? row.role : null,
    all_time_points: Number(row.all_time_points ?? 0),
    uploads_count: Number(row.uploads_count ?? 0),
  }));
}

/**
 * Fetch submissions uploaded by a specific user.
 */
export async function fetchUserSubmissions(
  userId: string | null | undefined
): Promise<SubmissionRow[]> {
  if (!userId) return [];

  const { data, error } = await supabase
    .from('submissions')
    .select(SUBMISSION_LIST_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as unknown as SubmissionRow[];
}
