import Ionicons from '@expo/vector-icons/Ionicons';
import {
    IconAlertCircle,
    IconArrowBigUp,
    IconCheck,
    IconChevronRight,
    IconDownload,
    IconFileCode,
    IconFileText,
    IconFolder,
    IconFolderOpen,
    IconTrash,
    IconUpload,
} from '@tabler/icons-react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TitleCard } from '../../appDesign/cards';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import { Mountain, Tree } from '../../appDesign/texts';
import { useAuth } from '../../logic/AuthProvider';
import { OfflineManager } from '../../logic/OfflineManager';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
    deleteSubmission,
    fetchUserPinnedIds,
    fetchUserUpvotes,
    formatFileSize,
    getFileTypeLabel,
    getSubjectMaterials,
    incrementDownloads,
    isCodeFileType,
    NoteMaterialItem,
    SubjectMaterialsData,
    togglePinNote,
    toggleSubmissionUpvote,
    TopicFolder,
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
    canDelete,
    isDeleting,
    onToggleUpvote,
    onTogglePin,
    onDelete,
}: {
    file: NoteMaterialItem;
    subjectTitle: string;
    colors: any;
    activeTheme: any;
    router: any;
    isUpvoted: boolean;
    isPinned: boolean;
    isOwnNote: boolean;
    canDelete: boolean;
    isDeleting: boolean;
    onToggleUpvote: (file: NoteMaterialItem) => void;
    onTogglePin: (file: NoteMaterialItem) => void;
    onDelete: (file: NoteMaterialItem) => void;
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
                    <Ionicons
                        name={isPinned ? 'pin' : 'pin-outline'}
                        size={15}
                        color={isPinned ? colors.activeIcon : colors.textSecondary}
                    />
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

                {canDelete && (
                    <Pressable
                        onPress={() => onDelete(file)}
                        disabled={isDeleting}
                        style={({ pressed }) => [
                            styles.downloadButton,
                            {
                                backgroundColor: pressed ? colors.cardPressed : colors.card,
                                borderColor: colors.border,
                                borderWidth: 1,
                            },
                        ]}
                    >
                        {isDeleting ? (
                            <ActivityIndicator size="small" color={colors.destructive} />
                        ) : (
                            <IconTrash color={colors.destructive} size={15} />
                        )}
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
                                    styles.downloadButton,
                                    {
                                        backgroundColor: colors.card,
                                        borderColor: colors.border,
                                        borderWidth: 1,
                                    },
                                ]}
                            >
                                <IconCheck color={colors.activeIcon} size={16} />
                            </View>
                        )}
                    </>
                )}
            </View>
        </Pressable>
    );
};

const TopicAccordion = ({
    topicFolder,
    categoryName,
    expandedTopic,
    toggleTopic,
    subjectTitle,
    colors,
    activeTheme,
    router,
    upvotedIds,
    pinnedIds,
    currentUserId,
    isAdmin,
    deletingId,
    onToggleUpvote,
    onTogglePin,
    onDelete,
}: {
    topicFolder: TopicFolder;
    categoryName: string;
    expandedTopic: string | null;
    toggleTopic: (key: string) => void;
    subjectTitle: string;
    colors: any;
    activeTheme: any;
    router: any;
    upvotedIds: Set<string>;
    pinnedIds: Set<string>;
    currentUserId: string | null;
    isAdmin: boolean;
    deletingId: string | null;
    onToggleUpvote: (file: NoteMaterialItem) => void;
    onTogglePin: (file: NoteMaterialItem) => void;
    onDelete: (file: NoteMaterialItem) => void;
}) => {
    const topicKey = `${categoryName}-${topicFolder.topic}`;
    const isTopicOpen = expandedTopic === topicKey;

    const rotation = useRef(new Animated.Value(isTopicOpen ? 1 : 0)).current;
    const expandAnim = useRef(new Animated.Value(isTopicOpen ? 1 : 0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const contentHeight = topicFolder.files.length * 110 + 48;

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
                    onPress={() => toggleTopic(topicKey)}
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
                            title={topicFolder.topic}
                            style={[styles.topicTitle, { color: isTopicOpen ? colors.activeIcon : colors.textPrimary }]}
                        />
                    </View>
                    <Animated.View style={{ transform: [{ rotate }] }}>
                        <IconChevronRight color={isTopicOpen ? colors.activeIcon : colors.textSecondary} size={18} />
                    </Animated.View>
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
                {topicFolder.files.map((file) => (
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
                        canDelete={Boolean(currentUserId && (file.userId === currentUserId || isAdmin))}
                        isDeleting={deletingId === file.id}
                        onToggleUpvote={onToggleUpvote}
                        onTogglePin={onTogglePin}
                        onDelete={onDelete}
                    />
                ))}
            </Animated.View>
        </View>
    );
};

const SubjectScreen = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const subjectId = Array.isArray(params.subject) ? params.subject[0] : params.subject;
    const { colors, activeTheme } = useAppTheme();
    const { session, profile, canUpload, refreshProfile } = useAuth();
    const headerHeight = useHeaderHeight();

    const [subjectData, setSubjectData] = useState<SubjectMaterialsData | null>(null);
    const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
    const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [expandedTopic, setExpandedTopic] = useState<string | null>(null);

    const fetchSubjectData = useCallback(
        async (isRefresh = false) => {
            if (!subjectId) return;
            try {
                if (isRefresh) setRefreshing(true);
                else setIsLoading(true);
                setError(null);

                const [data, userVotes, userPins] = await Promise.all([
                    getSubjectMaterials(subjectId, isRefresh),
                    fetchUserUpvotes(session?.user?.id),
                    fetchUserPinnedIds(session?.user?.id),
                ]);
                setSubjectData(data);
                setUpvotedIds(userVotes);
                setPinnedIds(userPins);
            } catch (err: unknown) {
                if (err instanceof Error) {
                    setError(err.message);
                } else {
                    setError('An unknown error occurred.');
                }
            } finally {
                if (isRefresh) setRefreshing(false);
                else setIsLoading(false);
            }
        },
        [subjectId, session?.user?.id]
    );

    useFocusEffect(
        useCallback(() => {
            if (subjectId) {
                fetchSubjectData();
            }
        }, [subjectId, fetchSubjectData])
    );

    const updateFileCountLocally = (submissionId: string, delta: number) => {
        setSubjectData((prev) => {
            if (!prev) return prev;
            const nextExamTypes: Record<string, TopicFolder[]> = {};
            for (const [exam, folders] of Object.entries(prev.examTypes)) {
                nextExamTypes[exam] = folders.map((folder) => ({
                    ...folder,
                    files: folder.files.map((f) =>
                        f.id === submissionId
                            ? { ...f, upvotesCount: Math.max(0, f.upvotesCount + delta) }
                            : f
                    ),
                }));
            }
            return { ...prev, examTypes: nextExamTypes };
        });
    };

    const removeFileLocally = (submissionId: string) => {
        setSubjectData((prev) => {
            if (!prev) return prev;
            const nextExamTypes: Record<string, TopicFolder[]> = {};
            for (const [exam, folders] of Object.entries(prev.examTypes)) {
                const updatedFolders = folders
                    .map((folder) => ({
                        ...folder,
                        files: folder.files.filter((f) => f.id !== submissionId),
                    }))
                    .filter((folder) => folder.files.length > 0);
                if (updatedFolders.length > 0) {
                    nextExamTypes[exam] = updatedFolders;
                }
            }
            return { ...prev, examTypes: nextExamTypes };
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
            // Revert optimistic state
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

    const handleDelete = (file: NoteMaterialItem) => {
        if (!session?.access_token) return;
        Alert.alert(
            'Delete Submission',
            `Are you sure you want to delete "${file.title}"? This cannot be undone.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        setDeletingId(file.id);
                        try {
                            await deleteSubmission({
                                submissionId: file.id,
                                fileType: file.fileType,
                                r2Key: file.r2Key,
                                accessToken: session.access_token,
                            });
                            removeFileLocally(file.id);
                            refreshProfile();
                        } catch (err: any) {
                            Alert.alert('Delete Failed', err?.message || 'Could not delete submission.');
                        } finally {
                            setDeletingId(null);
                        }
                    },
                },
            ]
        );
    };

    const toggleTopic = (topicKey: string) => {
        setExpandedTopic(expandedTopic === topicKey ? null : topicKey);
    };

    const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);
    const examEntries = subjectData ? Object.entries(subjectData.examTypes) : [];
    const currentUserId = session?.user?.id ?? null;
    const isAdmin = profile?.role === 'admin';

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
                            onRefresh={() => fetchSubjectData(true)}
                            tintColor={colors.accent}
                            colors={[colors.accent]}
                            progressBackgroundColor={colors.card}
                            progressViewOffset={headerHeight}
                        />
                    }
                >
                    {isLoading && !refreshing ? (
                        <BentoLoader text="Loading materials..." />
                    ) : error ? (
                        <TitleCard title="Error" description={error} icon={IconAlertCircle} onPress={() => {}} />
                    ) : subjectData ? (
                        <View>
                            {examEntries.map(([categoryName, topicsArray]) => {
                                if (!topicsArray || topicsArray.length === 0) return null;

                                return (
                                    <View key={categoryName} style={styles.categoryBlock}>
                                        <Mountain
                                            title={`${capitalize(categoryName)}`}
                                            style={[styles.categoryTitle, { color: colors.textSecondary }]}
                                        />

                                        {topicsArray.map((topicFolder, index) => (
                                            <TopicAccordion
                                                key={`${categoryName}-${topicFolder.topic}-${index}`}
                                                topicFolder={topicFolder}
                                                categoryName={categoryName}
                                                expandedTopic={expandedTopic}
                                                toggleTopic={toggleTopic}
                                                subjectTitle={subjectData.subject.title}
                                                colors={colors}
                                                activeTheme={activeTheme}
                                                router={router}
                                                upvotedIds={upvotedIds}
                                                pinnedIds={pinnedIds}
                                                currentUserId={currentUserId}
                                                isAdmin={isAdmin}
                                                deletingId={deletingId}
                                                onToggleUpvote={handleToggleUpvote}
                                                onTogglePin={handleTogglePin}
                                                onDelete={handleDelete}
                                            />
                                        ))}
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
                title={subjectData?.subject.title || 'Loading...'}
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
