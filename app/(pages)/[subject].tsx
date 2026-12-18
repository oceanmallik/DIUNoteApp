import Ionicons from '@expo/vector-icons/Ionicons';
import {
    IconAlertCircle,
    IconArrowBigUp,
    IconChevronRight,
    IconDownload,
    IconFileCode,
    IconFileText,
    IconFolder,
    IconFolderOpen,
    IconPin,
    IconPinFilled,
    IconUpload,
} from '@tabler/icons-react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { TitleCard } from '../../appDesign/cards';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import { Mountain, Tree } from '../../appDesign/texts';
import { useArchiveTaxonomy } from '../../logic/ArchiveTaxonomyProvider';
import { useAuth } from '../../logic/AuthProvider';
import { OfflineManager } from '../../logic/OfflineManager';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
    fetchTopicFiles,
    fetchUserPinnedIds,
    fetchUserUpvotes,
    formatFileSize,
    getFileTypeLabel,
    incrementDownloads,
    isCodeFileType,
    loadCachedTopicFiles,
    NoteMaterialItem,
    prefetchSubjectTopics,
    togglePinNote,
    toggleSubmissionUpvote,
    TopicSummary,
} from '../../services/notesService';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const FileItem = ({
    file,
    subjectTitle,
    colors,
    activeTheme,
    router,
    isUpvoted,
    isPinned,
    isOwnNote,
    onToggleUpvote,
    onTogglePin,
}: {
    file: NoteMaterialItem;
    subjectTitle: string;
    colors: any;
    activeTheme: any;
    router: any;
    isUpvoted: boolean;
    isPinned: boolean;
    isOwnNote: boolean;
    onToggleUpvote: (file: NoteMaterialItem) => void;
    onTogglePin: (file: NoteMaterialItem) => void;
}) => {
    const isCode = isCodeFileType(file.fileType);
    const [isDownloaded, setIsDownloaded] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(0);

    useFocusEffect(
        useCallback(() => {
            if (isCode || !file.url) {
                setIsDownloaded(false);
                return;
            }
            const checkStatus = async () => {
                const uri = await OfflineManager.getLocalUri(file.url);
                setIsDownloaded(Boolean(uri));
            };
            checkStatus();
        }, [file.url, isCode])
    );

    useEffect(() => {
        if (isDownloaded) {
            setDownloadProgress(1);
        }
    }, [isDownloaded]);

    const handleDownload = async () => {
        if (isCode || isDownloaded || isDownloading || typeof file.url !== 'string') return;
        setIsDownloading(true);
        setDownloadProgress(0);
        const success = await OfflineManager.downloadNote(
            file.url,
            file.filename,
            subjectTitle,
            (progress: number) => setDownloadProgress(progress)
        );
        if (success) {
            setIsDownloaded(true);
            incrementDownloads(file.id);
        }
        setIsDownloading(false);
    };

    const handleOpen = () => {
        if (isCode) {
            incrementDownloads(file.id);
            router.push({
                pathname: '/CodeViewer' as any,
                params: {
                    id: file.id,
                    title: file.title,
                    subject: subjectTitle,
                },
            });
            return;
        }

        if (!file.url) return;
        router.push({
            pathname: '/Viewer' as any,
            params: {
                url: file.url,
                title: file.filename,
                subject: subjectTitle,
                submissionId: file.id,
            },
        });
    };

    const sizeLabel = formatFileSize(file.fileSizeBytes);
    const typeLabel = getFileTypeLabel(file.fileType);
    const metaParts = [file.authorName ? `By ${file.authorName}` : null, typeLabel, sizeLabel].filter(Boolean);

    return (
        <Pressable
            style={({ pressed }) => [
                styles.fileCard,
                {
                    backgroundColor: pressed ? colors.cardPressed : colors.background,
                    borderColor: colors.border,
                    borderWidth: 1,
                },
            ]}
            onPress={handleOpen}
        >
            <View style={styles.fileLeft}>
                {isCode ? (
                    <IconFileCode color={colors.activeIcon} size={22} />
                ) : (
                    <IconFileText color={colors.activeIcon} size={22} />
                )}
                <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                        <Tree title={file.filename} style={[styles.filenameText, { color: colors.textPrimary }]} />
                    </View>
                    <View style={styles.metaRow}>
                        {metaParts.length > 0 && (
                            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                                {metaParts.join(' • ')}
                            </Text>
                        )}
                    </View>
                    {!isCode && isDownloading && (
                        <View style={styles.progressContainer}>
                            <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        { backgroundColor: colors.accent, width: `${Math.max(5, downloadProgress * 100)}%` },
                                    ]}
                                />
                            </View>
                            <Tree
                                title={`${Math.round(downloadProgress * 100)}%`}
                                style={[styles.progressText, { color: colors.textSecondary }]}
                            />
                        </View>
                    )}
                </View>
            </View>
            <View style={styles.fileRight}>
                <Pressable
                    onPress={() => onTogglePin(file)}
                    style={({ pressed }) => [
                        styles.downloadButton,
                        {
                            backgroundColor: pressed ? colors.cardPressed : colors.card,
                            borderColor: colors.border,
                            borderWidth: 1,
                        },
                    ]}
                >
                    {isPinned ? (
                        <IconPinFilled size={15} color={colors.activeIcon} />
                    ) : (
                        <IconPin size={15} color={colors.textSecondary} />
                    )}
                </Pressable>

                {!isOwnNote && (
                    <Pressable
                        onPress={() => onToggleUpvote(file)}
                        style={({ pressed }) => [
                            styles.upvotePill,
                            {
                                backgroundColor: pressed ? colors.cardPressed : colors.card,
                                borderColor: colors.border,
                                borderWidth: 1,
                            },
                        ]}
                    >
                        <IconArrowBigUp
                            color={isUpvoted ? colors.activeIcon : colors.textSecondary}
                            size={15}
                            fill={isUpvoted ? colors.activeIcon : 'transparent'}
                        />
                        <Text
                            style={[
                                styles.upvoteText,
                                { color: isUpvoted ? colors.activeIcon : colors.textSecondary },
                            ]}
                        >
                            {file.upvotesCount}
                        </Text>
                    </Pressable>
                )}

                {isCode ? (
                    <View
                        style={[
                            styles.codeBadge,
                            {
                                borderColor: colors.pillBorder,
                            },
                        ]}
                    >
                        <Text style={[styles.codeBadgeText, { color: colors.textSecondary }]}>{typeLabel}</Text>
                    </View>
                ) : (
                    <>
                        {!isDownloaded && !isDownloading && (
                            <Pressable
                                onPress={handleDownload}
                                style={({ pressed }) => [
                                    styles.downloadButton,
                                    {
                                        backgroundColor: pressed ? colors.cardPressed : colors.card,
                                        borderColor: colors.border,
                                        borderWidth: 1,
                                    },
                                ]}
                            >
                                <IconDownload color={colors.textPrimary} size={16} />
                            </Pressable>
                        )}
                        {isDownloaded && !isDownloading && (
                            <View
                                style={[
                                    styles.downloadedPill,
                                    {
                                        backgroundColor: 'rgba(62, 207, 142, 0.14)',
                                        borderColor: colors.accent,
                                    },
                                ]}
                            >
                                <Ionicons name="cloud-done" size={14} color={colors.activeIcon} />
                                <Text style={[styles.downloadedText, { color: colors.activeIcon }]}>
                                    Saved
                                </Text>
                            </View>
                        )}
                    </>
                )}
            </View>
        </Pressable>
    );
};

const makeTopicStateKey = (categoryName: string, topicName: string) =>
    `${categoryName}::${topicName}`;

const TopicAccordion = ({
    topicSummary,
    categoryName,
    files,
    isLoadingTopic,
    topicError,
    expandedTopic,
    toggleTopic,
    onRetryTopic,
    subjectTitle,
    colors,
    activeTheme,
    router,
    upvotedIds,
    pinnedIds,
    currentUserId,
    onToggleUpvote,
    onTogglePin,
}: {
    topicSummary: TopicSummary;
    categoryName: string;
    files: NoteMaterialItem[];
    isLoadingTopic: boolean;
    topicError: string | null;
    expandedTopic: string | null;
    toggleTopic: (categoryName: string, topicName: string) => void;
    onRetryTopic: (categoryName: string, topicName: string) => void;
    subjectTitle: string;
    colors: any;
    activeTheme: any;
    router: any;
    upvotedIds: Set<string>;
    pinnedIds: Set<string>;
    currentUserId: string | null;
    onToggleUpvote: (file: NoteMaterialItem) => void;
    onTogglePin: (file: NoteMaterialItem) => void;
}) => {
    const topicKey = makeTopicStateKey(categoryName, topicSummary.topic);
    const isTopicOpen = expandedTopic === topicKey;
    const displayCount = files.length > 0 ? files.length : topicSummary.filesCount;

    const rotation = useRef(new Animated.Value(isTopicOpen ? 1 : 0)).current;
    const expandAnim = useRef(new Animated.Value(isTopicOpen ? 1 : 0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const contentHeight = Math.max(files.length, 1) * 110 + 48;

    useEffect(() => {
        Animated.timing(expandAnim, {
            toValue: isTopicOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: false,
        }).start();

        Animated.timing(rotation, {
            toValue: isTopicOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: true,
        }).start();
    }, [isTopicOpen, expandAnim, rotation]);

    const rotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '90deg'],
    });

    return (
        <View style={{ marginBottom: 16 }}>
            <Animated.View
                style={[
                    styles.topicWrapper,
                    {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderWidth: 1,
                        transform: [{ scale: scaleAnim }],
                        zIndex: 1,
                        marginHorizontal: 0,
                    },
                ]}
            >
                <Pressable
                    style={styles.topicHeader}
                    onPress={() => toggleTopic(categoryName, topicSummary.topic)}
                    onPressIn={handlePressIn}
                    onPressOut={handlePressOut}
                >
                    <View style={styles.topicHeaderLeft}>
                        {isTopicOpen ? (
                            <IconFolderOpen color={colors.activeIcon} size={20} />
                        ) : (
                            <IconFolder color={colors.textSecondary} size={20} />
                        )}
                        <Tree
                            title={topicSummary.topic}
                            style={[styles.topicTitle, { color: isTopicOpen ? colors.activeIcon : colors.textPrimary }]}
                        />
                    </View>
                    <View style={styles.topicHeaderRight}>
                        {displayCount > 0 ? (
                            <View style={[styles.countPill, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <Text style={[styles.countPillText, { color: colors.textSecondary }]}>
                                    {displayCount}
                                </Text>
                            </View>
                        ) : null}
                        <Animated.View style={{ transform: [{ rotate }] }}>
                            <IconChevronRight color={isTopicOpen ? colors.activeIcon : colors.textSecondary} size={18} />
                        </Animated.View>
                    </View>
                </Pressable>
            </Animated.View>

            <Animated.View
                style={[
                    styles.filesContainer,
                    {
                        backgroundColor: colors.card,
                        borderColor: colors.border,
                        borderWidth: isTopicOpen ? 1 : 0,
                        borderTopWidth: 0,
                        borderBottomLeftRadius: 6,
                        borderBottomRightRadius: 6,
                        zIndex: -1,
                        opacity: expandAnim,
                        maxHeight: isTopicOpen
                            ? undefined
                            : expandAnim.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0, contentHeight],
                              }),
                        marginTop: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -20],
                        }),
                        paddingTop: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 32],
                        }),
                        paddingBottom: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 12],
                        }),
                        transform: [
                            {
                                translateY: expandAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [-20, 0],
                                }),
                            },
                        ],
                    },
                ]}
                pointerEvents={isTopicOpen ? 'auto' : 'none'}
            >
                {isLoadingTopic && files.length === 0 ? (
                    <View style={styles.topicLoadingRow}>
                        <ActivityIndicator size="small" color={colors.accent} />
                        <Text style={[styles.topicStatusText, { color: colors.textSecondary }]}>
                            Loading files...
                        </Text>
                    </View>
                ) : topicError && files.length === 0 ? (
                    <Pressable
                        onPress={() => onRetryTopic(categoryName, topicSummary.topic)}
                        style={[styles.topicStatusCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                    >
                        <Text style={[styles.topicStatusText, { color: colors.textSecondary }]}>
                            {topicError} Tap to retry.
                        </Text>
                    </Pressable>
                ) : files.length === 0 ? (
                    <View style={styles.topicLoadingRow}>
                        <Text style={[styles.topicStatusText, { color: colors.textSecondary }]}>
                            No files found in this topic yet.
                        </Text>
                    </View>
                ) : (
                    files.map((file) => (
                        <FileItem
                            key={file.id}
                            file={file}
                            subjectTitle={subjectTitle}
                            colors={colors}
                            activeTheme={activeTheme}
                            router={router}
                            isUpvoted={upvotedIds.has(file.id)}
                            isPinned={pinnedIds.has(file.id)}
                            isOwnNote={Boolean(currentUserId && file.userId === currentUserId)}
                            onToggleUpvote={onToggleUpvote}
                            onTogglePin={onTogglePin}
                        />
                    ))
                )}
            </Animated.View>
        </View>
    );
};

const SubjectScreen = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const subjectId = Array.isArray(params.subject) ? params.subject[0] : params.subject;
    const { colors, activeTheme } = useAppTheme();
    const { session, canUpload } = useAuth();
    const headerHeight = useHeaderHeight();
    const {
        isInitialLoading: taxonomyInitialLoading,
        error: taxonomyError,
        getSubjectStructure,
        ensureLoaded,
        refreshTaxonomy,
    } = useArchiveTaxonomy();

    const subjectStructure = useMemo(
        () => (subjectId ? getSubjectStructure(subjectId) : null),
        [subjectId, getSubjectStructure]
    );

    const [topicFilesMap, setTopicFilesMap] = useState<Record<string, NoteMaterialItem[]>>({});
    const [topicLoadingMap, setTopicLoadingMap] = useState<Record<string, boolean>>({});
    const [topicErrorMap, setTopicErrorMap] = useState<Record<string, string | null>>({});
    const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
    const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [expandedTopic, setExpandedTopic] = useState<string | null>(null);
    const prefetchedSubjectRef = useRef<string | null>(null);
    const isMountedRef = useRef<boolean>(true);
    const topicFetchSeqRef = useRef<Record<string, number>>({});

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        if (!subjectStructure && subjectId) {
            void ensureLoaded();
        }
    }, [subjectId, subjectStructure, ensureLoaded]);

    // Seed topic files from AsyncStorage + silently prefetch the first few topics on subject open
    useEffect(() => {
        if (!subjectStructure) return;
        const { subject, examTopics } = subjectStructure;
        const entries = Object.entries(examTopics);
        if (entries.length === 0) return;

        let active = true;

        // Hydrate any cached topic lists immediately
        Promise.all(
            entries.flatMap(([examType, topics]) =>
                topics.map(async (entry) => {
                    const cached = await loadCachedTopicFiles({
                        department: subject.department,
                        year: subject.year,
                        semester: subject.semester,
                        subject: subject.title,
                        courseCode: subject.courseCode,
                        examType,
                        topic: entry.topic,
                    });
                    return { key: makeTopicStateKey(examType, entry.topic), cached };
                })
            )
        ).then((results) => {
            if (!active || !isMountedRef.current) return;
            setTopicFilesMap((prev) => {
                const next = { ...prev };
                for (const { key, cached } of results) {
                    if (cached && !next[key]) {
                        next[key] = cached;
                    }
                }
                return next;
            });
        });

        const prefetchSignature = `${subject.id}:${entries.length}`;
        if (prefetchedSubjectRef.current !== prefetchSignature) {
            prefetchedSubjectRef.current = prefetchSignature;
            void prefetchSubjectTopics(subject, examTopics, 4, 2);
        }

        return () => {
            active = false;
        };
    }, [subjectStructure]);

    const loadUserInteractions = useCallback(async () => {
        try {
            const [userVotes, userPins] = await Promise.all([
                fetchUserUpvotes(session?.user?.id),
                fetchUserPinnedIds(session?.user?.id),
            ]);
            if (!isMountedRef.current) return;
            setUpvotedIds(userVotes);
            setPinnedIds(userPins);
        } catch {
            // Non-blocking interaction state
        }
    }, [session?.user?.id]);

    const loadTopicFiles = useCallback(
        async (categoryName: string, topicName: string, forceRefresh = false) => {
            if (!subjectStructure) return;
            const { subject } = subjectStructure;
            const topicKey = makeTopicStateKey(categoryName, topicName);
            const seq = (topicFetchSeqRef.current[topicKey] ?? 0) + 1;
            topicFetchSeqRef.current[topicKey] = seq;

            setTopicErrorMap((prev) => ({ ...prev, [topicKey]: null }));

            const cached = await loadCachedTopicFiles({
                department: subject.department,
                year: subject.year,
                semester: subject.semester,
                subject: subject.title,
                courseCode: subject.courseCode,
                examType: categoryName,
                topic: topicName,
            });

            if (!isMountedRef.current || topicFetchSeqRef.current[topicKey] !== seq) return;

            if (cached) {
                setTopicFilesMap((prev) => ({ ...prev, [topicKey]: cached }));
            } else {
                setTopicLoadingMap((prev) => ({ ...prev, [topicKey]: true }));
            }

            try {
                const fresh = await fetchTopicFiles({
                    subject,
                    examType: categoryName,
                    topic: topicName,
                    forceRefresh,
                });
                if (!isMountedRef.current || topicFetchSeqRef.current[topicKey] !== seq) return;
                setTopicFilesMap((prev) => ({ ...prev, [topicKey]: fresh }));
                setTopicErrorMap((prev) => ({ ...prev, [topicKey]: null }));
            } catch (err) {
                if (!isMountedRef.current || topicFetchSeqRef.current[topicKey] !== seq) return;
                setTopicErrorMap((prev) => ({
                    ...prev,
                    [topicKey]: err instanceof Error ? err.message : 'Failed to load topic files.',
                }));
            } finally {
                if (isMountedRef.current && topicFetchSeqRef.current[topicKey] === seq) {
                    setTopicLoadingMap((prev) => ({ ...prev, [topicKey]: false }));
                }
            }
        },
        [subjectStructure]
    );

    useFocusEffect(
        useCallback(() => {
            void loadUserInteractions();
            if (expandedTopic && subjectStructure) {
                const sepIdx = expandedTopic.indexOf('::');
                if (sepIdx !== -1) {
                    const cat = expandedTopic.slice(0, sepIdx);
                    const top = expandedTopic.slice(sepIdx + 2);
                    void loadTopicFiles(cat, top, true);
                }
            }
        }, [loadUserInteractions, expandedTopic, subjectStructure, loadTopicFiles])
    );

    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            const tasks: Promise<unknown>[] = [
                refreshTaxonomy({ silent: true, force: true }),
                loadUserInteractions(),
            ];
            if (expandedTopic && subjectStructure) {
                const sepIdx = expandedTopic.indexOf('::');
                if (sepIdx !== -1) {
                    const cat = expandedTopic.slice(0, sepIdx);
                    const top = expandedTopic.slice(sepIdx + 2);
                    tasks.push(loadTopicFiles(cat, top, true));
                }
            }
            await Promise.all(tasks);
        } finally {
            if (isMountedRef.current) {
                setRefreshing(false);
            }
        }
    }, [refreshTaxonomy, loadUserInteractions, expandedTopic, subjectStructure, loadTopicFiles]);

    const updateFileCountLocally = (submissionId: string, delta: number) => {
        setTopicFilesMap((prev) => {
            const next: Record<string, NoteMaterialItem[]> = {};
            for (const [key, list] of Object.entries(prev)) {
                next[key] = list.map((f) =>
                    f.id === submissionId
                        ? { ...f, upvotesCount: Math.max(0, f.upvotesCount + delta) }
                        : f
                );
            }
            return next;
        });
    };

    const handleToggleUpvote = async (file: NoteMaterialItem) => {
        if (!session?.user?.id) {
            Alert.alert('Sign In Required', 'Please sign in with Google to upvote notes.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign In', onPress: () => router.push('/profile' as any) },
            ]);
            return;
        }
        if (file.userId === session.user.id) return;

        const wasUpvoted = upvotedIds.has(file.id);
        const delta = wasUpvoted ? -1 : 1;

        setUpvotedIds((prev) => {
            const next = new Set(prev);
            if (wasUpvoted) next.delete(file.id);
            else next.add(file.id);
            return next;
        });
        updateFileCountLocally(file.id, delta);

        try {
            await toggleSubmissionUpvote(session.user.id, file.id, wasUpvoted);
        } catch (err: any) {
            setUpvotedIds((prev) => {
                const next = new Set(prev);
                if (wasUpvoted) next.add(file.id);
                else next.delete(file.id);
                return next;
            });
            updateFileCountLocally(file.id, -delta);
            Alert.alert('Upvote Failed', err?.message || 'Could not update upvote.');
        }
    };

    const handleTogglePin = async (file: NoteMaterialItem) => {
        if (!session?.user?.id) {
            Alert.alert('Sign in required', 'Sign in with Google to pin notes for quick access.');
            return;
        }

        const wasPinned = pinnedIds.has(file.id);
        setPinnedIds((prev) => {
            const next = new Set(prev);
            if (wasPinned) next.delete(file.id);
            else next.add(file.id);
            return next;
        });

        try {
            await togglePinNote(session.user.id, file.id, wasPinned);
        } catch (err: any) {
            setPinnedIds((prev) => {
                const next = new Set(prev);
                if (wasPinned) next.add(file.id);
                else next.delete(file.id);
                return next;
            });
            Alert.alert('Pin Failed', err?.message || 'Could not update pinned note.');
        }
    };

    const toggleTopic = (categoryName: string, topicName: string) => {
        const key = makeTopicStateKey(categoryName, topicName);
        if (expandedTopic === key) {
            setExpandedTopic(null);
            return;
        }
        setExpandedTopic(key);
        void loadTopicFiles(categoryName, topicName, true);
    };

    const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
    const examEntries = subjectStructure ? Object.entries(subjectStructure.examTopics) : [];
    const currentUserId = session?.user?.id ?? null;
    const showInitialLoader = !subjectStructure && taxonomyInitialLoading;
    const showNotFound = !subjectStructure && !taxonomyInitialLoading;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Stack.Screen options={{ headerShown: false }} />

            <View style={styles.bg}>
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={[styles.scrollContent, { paddingTop: headerHeight + 12 }]}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={handleRefresh}
                            tintColor={colors.accent}
                            colors={[colors.accent]}
                            progressBackgroundColor={colors.card}
                            progressViewOffset={headerHeight}
                        />
                    }
                >
                    {showInitialLoader ? (
                        <BentoLoader text="Loading materials..." />
                    ) : showNotFound ? (
                        <TitleCard
                            title="Error"
                            description={`${taxonomyError || 'Subject not found in the database.'}\nTap to retry.`}
                            icon={IconAlertCircle}
                            onPress={() => refreshTaxonomy({ silent: false, force: true })}
                        />
                    ) : subjectStructure ? (
                        <View>
                            {examEntries.map(([categoryName, topicsArray]) => {
                                if (!topicsArray || topicsArray.length === 0) return null;

                                return (
                                    <View key={categoryName} style={styles.categoryBlock}>
                                        <Mountain
                                            title={`${capitalize(categoryName)}`}
                                            style={[styles.categoryTitle, { color: colors.textSecondary }]}
                                        />

                                        {topicsArray.map((topicSummary, index) => {
                                            const key = makeTopicStateKey(categoryName, topicSummary.topic);
                                            return (
                                                <TopicAccordion
                                                    key={`${key}-${index}`}
                                                    topicSummary={topicSummary}
                                                    categoryName={categoryName}
                                                    files={topicFilesMap[key] ?? []}
                                                    isLoadingTopic={Boolean(topicLoadingMap[key])}
                                                    topicError={topicErrorMap[key] ?? null}
                                                    expandedTopic={expandedTopic}
                                                    toggleTopic={toggleTopic}
                                                    onRetryTopic={(cat, top) => loadTopicFiles(cat, top, true)}
                                                    subjectTitle={subjectStructure.subject.title}
                                                    colors={colors}
                                                    activeTheme={activeTheme}
                                                    router={router}
                                                    upvotedIds={upvotedIds}
                                                    pinnedIds={pinnedIds}
                                                    currentUserId={currentUserId}
                                                    onToggleUpvote={handleToggleUpvote}
                                                    onTogglePin={handleTogglePin}
                                                />
                                            );
                                        })}
                                    </View>
                                );
                            })}

                            {examEntries.length === 0 && (
                                <Tree
                                    title="No materials have been uploaded for this subject yet."
                                    style={[styles.emptyText, { color: colors.textSecondary }]}
                                />
                            )}
                        </View>
                    ) : null}
                </ScrollView>
            </View>

            <Header
                title={subjectStructure?.subject.title || (showNotFound ? 'Subject' : 'Loading...')}
                showBack
                rightComponent={
                    canUpload ? (
                        <Pressable
                            onPress={() => router.push('/Submit' as any)}
                            style={({ pressed }) => [{ padding: 4 }, pressed && { opacity: 0.7 }]}
                        >
                            <IconUpload color={colors.textPrimary} size={24} />
                        </Pressable>
                    ) : null
                }
            />
        </View>
    );
};

export default SubjectScreen;

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    bg: {
        flex: 1,
        width: '100%',
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 40,
    },
    categoryBlock: {
        marginBottom: 24,
    },
    categoryTitle: {
        fontSize: 20,
        marginBottom: 12,
        paddingLeft: 4,
    },
    topicWrapper: {
        borderRadius: 6,
        overflow: 'hidden',
    },
    topicHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 13,
        paddingHorizontal: 14,
    },
    topicHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },
    topicHeaderRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    countPill: {
        minWidth: 24,
        height: 22,
        paddingHorizontal: 6,
        borderRadius: 6,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    countPillText: {
        fontSize: 11,
        fontFamily: MONO_FONT,
        fontWeight: '600',
    },
    topicLoadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
    },
    topicStatusCard: {
        padding: 12,
        borderRadius: 6,
        borderWidth: 1,
        alignItems: 'center',
    },
    topicStatusText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Regular',
    },
    topicTitle: {
        fontSize: 15,
    },
    filesContainer: {
        paddingVertical: 12,
        paddingHorizontal: 10,
        gap: 8,
    },
    fileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 11,
        paddingHorizontal: 10,
        borderRadius: 6,
    },
    fileLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 2,
    },
    pinnedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    pinnedText: {
        fontSize: 10,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    metaText: {
        fontSize: 11,
        fontFamily: 'SpaceGrotesk-Regular',
        flexShrink: 1,
    },
    fileRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginLeft: 6,
    },
    upvotePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 6,
    },
    upvoteText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    downloadButton: {
        padding: 7,
        borderRadius: 6,
    },
    downloadedPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 7,
        paddingVertical: 6,
        borderRadius: 6,
        borderWidth: 1,
    },
    downloadedText: {
        fontSize: 11,
        fontFamily: MONO_FONT,
        fontWeight: '600',
    },
    codeBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        borderWidth: 1,
    },
    codeBadgeText: {
        fontSize: 11,
        fontFamily: MONO_FONT,
        fontWeight: '600',
    },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        gap: 8,
    },
    progressBar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 2,
    },
    progressText: {
        fontSize: 10,
    },
    filenameText: {
        fontSize: 14,
        marginHorizontal: 0,
        marginVertical: 0,
        flex: 1,
    },
    emptyText: {
        textAlign: 'center',
        fontStyle: 'italic',
        marginTop: 40,
    },
    uploadPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 16,
    },
    uploadPillText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
    },
});
