import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    StyleSheet,
    TextInput,
    FlatList,
    Pressable,
    ScrollView,
    Text,
    RefreshControl,
    Alert,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
    IconSearch,
    IconFileText,
    IconFileCode,
    IconSchool,
    IconDownload,
    IconCheck,
    IconArrowBigUp,
    IconTrash,
} from '@tabler/icons-react-native';

import Header, { useHeaderHeight } from '../../appDesign/header';
import { Mountain, Tree } from '../../appDesign/texts';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import { BentoLoader } from '../../appDesign/loader';
import { OfflineManager } from '../../logic/OfflineManager';
import {
    deleteSubmission,
    fetchAllSubmissions,
    fetchUserPinnedIds,
    fetchUserUpvotes,
    getFileTypeLabel,
    incrementDownloads,
    isCodeFileType,
    mapSubmissionToMaterial,
    togglePinNote,
    toggleSubmissionUpvote,
} from '../../services/notesService';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const FILTER_PILLS = [
    { label: 'All', value: 'all' },
    { label: 'PDF', value: 'pdf' },
    { label: 'C', value: 'c' },
    { label: 'C++', value: 'cpp' },
    { label: 'Python', value: 'py' },
    { label: 'SQL', value: 'sql' },
];

const SearchFileItem = ({
    item,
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
}) => {
    const isCode = isCodeFileType(item.fileType);
    const [isDownloaded, setIsDownloaded] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(0);

    useFocusEffect(
        useCallback(() => {
            if (isCode || !item.url) {
                setIsDownloaded(false);
                return;
            }
            const checkStatus = async () => {
                const uri = await OfflineManager.getLocalUri(item.url);
                setIsDownloaded(Boolean(uri));
            };
            checkStatus();
        }, [item.url, isCode])
    );

    useEffect(() => {
        if (isDownloaded) {
            setDownloadProgress(1);
        }
    }, [isDownloaded]);

    const handleDownload = async () => {
        if (isCode || isDownloaded || isDownloading || typeof item.url !== 'string') return;
        setIsDownloading(true);
        setDownloadProgress(0);
        const success = await OfflineManager.downloadNote(
            item.url,
            item.filename,
            item.subjectTitle,
            (progress) => setDownloadProgress(progress)
        );
        if (success) {
            setIsDownloaded(true);
            incrementDownloads(item.id);
        }
        setIsDownloading(false);
    };

    const handleOpen = () => {
        if (isCode) {
            incrementDownloads(item.id);
            router.push({
                pathname: '/CodeViewer',
                params: {
                    id: item.id,
                    title: item.title,
                    subject: item.subjectTitle,
                },
            });
            return;
        }
        if (!item.url) return;
        router.push({
            pathname: '/Viewer',
            params: {
                url: item.url,
                title: item.filename,
                subject: item.subjectTitle,
                submissionId: item.id,
            },
        });
    };

    const typeLabel = getFileTypeLabel(item.fileType);

    return (
        <Pressable
            style={({ pressed }) => [
                styles.resultCard,
                {
                    backgroundColor: pressed ? colors.cardPressed : colors.card,
                    borderColor: colors.border,
                },
            ]}
            onPress={handleOpen}
        >
            {isCode ? (
                <IconFileCode color={colors.activeIcon} size={22} style={{ marginRight: 10 }} />
            ) : (
                <IconFileText color={colors.activeIcon} size={22} style={{ marginRight: 10 }} />
            )}
            <View style={styles.resultContent}>
                <View style={styles.titleRow}>
                    <Mountain title={item.filename} style={[styles.fileTitle, { color: colors.textPrimary }]} numberOfLines={1} />
                </View>
                <View style={styles.contextRow}>
                    <Tree title={item.context} style={[styles.fileContext, { color: colors.textSecondary }]} numberOfLines={1} />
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

            <View style={styles.fileRight}>
                <Pressable
                    onPress={() => onTogglePin(item)}
                    style={({ pressed }) => [
                        styles.downloadButton,
                        {
                            backgroundColor: pressed ? colors.cardPressed : colors.background,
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
                        onPress={() => onToggleUpvote(item)}
                        style={({ pressed }) => [
                            styles.upvotePill,
                            {
                                backgroundColor: pressed ? colors.cardPressed : colors.background,
                                borderColor: colors.border,
                                borderWidth: 1,
                            },
                        ]}
                    >
                        <IconArrowBigUp
                            color={isUpvoted ? colors.activeIcon : colors.textSecondary}
                            size={14}
                            fill={isUpvoted ? colors.activeIcon : 'transparent'}
                        />
                        <Text
                            style={[
                                styles.upvoteText,
                                { color: isUpvoted ? colors.activeIcon : colors.textSecondary },
                            ]}
                        >
                            {item.upvotesCount ?? 0}
                        </Text>
                    </Pressable>
                )}

                {canDelete && (
                    <Pressable
                        onPress={() => onDelete(item)}
                        disabled={isDeleting}
                        style={({ pressed }) => [
                            styles.downloadButton,
                            {
                                backgroundColor: pressed ? colors.cardPressed : colors.background,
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
                    <View style={[styles.codeBadge, { borderColor: colors.pillBorder }]}>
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
                                        backgroundColor: pressed ? colors.cardPressed : colors.background,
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
                                        backgroundColor: colors.background,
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

export default function Search() {
    const { colors, activeTheme } = useAppTheme();
    const { session, profile, refreshProfile } = useAuth();
    const headerHeight = useHeaderHeight();
    const router = useRouter();

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedFileType, setSelectedFileType] = useState('all');
    const [allFiles, setAllFiles] = useState([]);
    const [filteredFiles, setFilteredFiles] = useState([]);
    const [upvotedIds, setUpvotedIds] = useState(new Set());
    const [pinnedIds, setPinnedIds] = useState(new Set());
    const [deletingId, setDeletingId] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadSubmissions = useCallback(
        async (isRefresh = false) => {
            if (isRefresh) setRefreshing(true);
            else setIsLoading(true);

            try {
                const [submissions, userVotes, userPins] = await Promise.all([
                    fetchAllSubmissions(isRefresh),
                    fetchUserUpvotes(session?.user?.id),
                    fetchUserPinnedIds(session?.user?.id),
                ]);

                const mapped = submissions
                    .map((sub) => {
                        const item = mapSubmissionToMaterial(sub);
                        const contextParts = [
                            item.courseCode || item.subjectTitle,
                            item.courseCode && item.subjectTitle ? item.subjectTitle : null,
                            item.examType?.toUpperCase(),
                            item.topic,
                        ].filter(Boolean);

                        return {
                            ...item,
                            context: contextParts.join(' • '),
                        };
                    })
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                setAllFiles(mapped);
                setUpvotedIds(userVotes);
                setPinnedIds(userPins);
            } catch (error) {
                console.error('Failed to load notes for search', error);
            } finally {
                if (isRefresh) setRefreshing(false);
                else setIsLoading(false);
            }
        },
        [session?.user?.id]
    );

    useFocusEffect(
        useCallback(() => {
            loadSubmissions(false);
        }, [loadSubmissions])
    );

    useEffect(() => {
        const query = searchQuery.trim().toLowerCase();

        const results = allFiles.filter((file) => {
            if (selectedFileType !== 'all' && file.fileType !== selectedFileType) {
                return false;
            }
            if (!query) return true;

            return (
                (file.title || '').toLowerCase().includes(query) ||
                (file.courseCode || '').toLowerCase().includes(query) ||
                (file.subjectTitle || '').toLowerCase().includes(query) ||
                (file.topic || '').toLowerCase().includes(query)
            );
        });

        setFilteredFiles(results);
    }, [searchQuery, selectedFileType, allFiles]);

    const handleToggleUpvote = async (item) => {
        if (!session?.user?.id) {
            Alert.alert('Sign In Required', 'Please sign in with Google to upvote notes.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign In', onPress: () => router.push('/profile') },
            ]);
            return;
        }
        if (item.userId === session.user.id) return;

        const wasUpvoted = upvotedIds.has(item.id);
        const delta = wasUpvoted ? -1 : 1;

        setUpvotedIds((prev) => {
            const next = new Set(prev);
            if (wasUpvoted) next.delete(item.id);
            else next.add(item.id);
            return next;
        });

        setAllFiles((prev) =>
            prev.map((f) =>
                f.id === item.id
                    ? { ...f, upvotesCount: Math.max(0, (f.upvotesCount ?? 0) + delta) }
                    : f
            )
        );

        try {
            await toggleSubmissionUpvote(session.user.id, item.id, wasUpvoted);
        } catch (err) {
            setUpvotedIds((prev) => {
                const next = new Set(prev);
                if (wasUpvoted) next.add(item.id);
                else next.delete(item.id);
                return next;
            });
            setAllFiles((prev) =>
                prev.map((f) =>
                    f.id === item.id
                        ? { ...f, upvotesCount: Math.max(0, (f.upvotesCount ?? 0) - delta) }
                        : f
                )
            );
            Alert.alert('Upvote Failed', err?.message || 'Could not update upvote.');
        }
    };

    const handleTogglePin = async (item) => {
        if (!session?.user?.id) {
            Alert.alert('Sign in required', 'Sign in with Google to pin notes for quick access.');
            return;
        }

        const wasPinned = pinnedIds.has(item.id);
        setPinnedIds((prev) => {
            const next = new Set(prev);
            if (wasPinned) next.delete(item.id);
            else next.add(item.id);
            return next;
        });

        try {
            await togglePinNote(session.user.id, item.id, wasPinned);
        } catch (err) {
            setPinnedIds((prev) => {
                const next = new Set(prev);
                if (wasPinned) next.add(item.id);
                else next.delete(item.id);
                return next;
            });
            Alert.alert('Pin Failed', err?.message || 'Could not update pinned note.');
        }
    };

    const handleDelete = (item) => {
        if (!session?.access_token) return;
        Alert.alert(
            'Delete Submission',
            `Are you sure you want to delete "${item.title}"? This cannot be undone.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        setDeletingId(item.id);
                        try {
                            await deleteSubmission({
                                submissionId: item.id,
                                fileType: item.fileType,
                                r2Key: item.r2Key,
                                accessToken: session.access_token,
                            });
                            setAllFiles((prev) => prev.filter((f) => f.id !== item.id));
                            refreshProfile();
                        } catch (err) {
                            Alert.alert('Delete Failed', err?.message || 'Could not delete submission.');
                        } finally {
                            setDeletingId(null);
                        }
                    },
                },
            ]
        );
    };

    const currentUserId = session?.user?.id ?? null;
    const isAdmin = profile?.role === 'admin';

    const renderItem = ({ item }) => (
        <SearchFileItem
            item={item}
            colors={colors}
            activeTheme={activeTheme}
            router={router}
            isUpvoted={upvotedIds.has(item.id)}
            isOwnNote={Boolean(currentUserId && item.userId === currentUserId)}
            canDelete={Boolean(currentUserId && (item.userId === currentUserId || isAdmin))}
            isDeleting={deletingId === item.id}
            onToggleUpvote={handleToggleUpvote}
            onTogglePin={handleTogglePin}
            onDelete={handleDelete}
        />
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Header title="Search PDFs" showBack={true} />

            <View style={[styles.content, { paddingTop: headerHeight + 16 }]}>
                <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <IconSearch color={colors.textMuted} size={18} />
                    <TextInput
                        style={[styles.searchInput, { color: colors.textPrimary }]}
                        placeholder="Search title, course code, subject, topic..."
                        placeholderTextColor={colors.textMuted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoFocus={true}
                    />
                </View>

                <View style={styles.pillsWrapper}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.pillsContainer}
                    >
                        {FILTER_PILLS.map((pill) => {
                            const isActive = selectedFileType === pill.value;
                            return (
                                <Pressable
                                    key={pill.value}
                                    onPress={() => setSelectedFileType(pill.value)}
                                    style={[
                                        styles.pillButton,
                                        {
                                            backgroundColor: isActive ? colors.accent : colors.card,
                                            borderColor: isActive ? colors.accent : colors.border,
                                            borderWidth: 1,
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.pillText,
                                            {
                                                color: isActive ? colors.accentText : colors.textPrimary,
                                            },
                                        ]}
                                    >
                                        {pill.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </View>

                {isLoading && !refreshing ? (
                    <BentoLoader text="Crawling documents..." />
                ) : filteredFiles.length > 0 ? (
                    <FlatList
                        data={filteredFiles}
                        keyExtractor={(item) => item.id}
                        renderItem={renderItem}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => loadSubmissions(true)}
                                tintColor={colors.accent}
                                colors={[colors.accent]}
                                progressBackgroundColor={colors.card}
                            />
                        }
                    />
                ) : (
                    <View style={styles.emptyContainer}>
                        <IconSchool color={colors.border} size={64} />
                        <Mountain title="No notes found" style={[styles.emptyTitle, { color: colors.textPrimary }]} />
                        <Tree
                            title="Try searching with a different keyword or file type."
                            style={[styles.emptySubtitle, { color: colors.textSecondary }]}
                        />
                    </View>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        paddingHorizontal: 16,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 6,
        borderWidth: 1,
        marginBottom: 12,
        gap: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Regular',
        padding: 0,
    },
    pillsWrapper: {
        marginBottom: 14,
    },
    pillsContainer: {
        gap: 8,
        paddingVertical: 2,
    },
    pillButton: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pillText: {
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
        fontSize: 12,
    },
    listContent: {
        paddingBottom: 40,
        gap: 8,
    },
    resultCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 6,
        borderWidth: 1,
    },
    resultContent: {
        flex: 1,
        paddingRight: 8,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    contextRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 4,
    },
    pinnedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
    },
    pinnedText: {
        fontSize: 10,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    fileTitle: {
        fontSize: 15,
        marginHorizontal: 0,
        marginVertical: 0,
    },
    fileContext: {
        fontSize: 12,
        marginHorizontal: 0,
        marginVertical: 0,
        flexShrink: 1,
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: 0.5,
    },
    emptyTitle: {
        fontSize: 18,
        marginTop: 16,
    },
    emptySubtitle: {
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
    fileRight: {
        paddingLeft: 6,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
    },
    upvotePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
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
        width: 32,
        height: 32,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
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
        marginTop: 8,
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
        fontFamily: 'SpaceGrotesk-Bold',
    },
});
