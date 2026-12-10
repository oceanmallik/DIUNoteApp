import Ionicons from '@expo/vector-icons/Ionicons';
import Clipboard from '@react-native-clipboard/clipboard';
import {
    IconAlertCircle,
    IconArrowBigUp,
    IconCheck,
    IconCopy,
    IconFileCode,
    IconShare,
    IconTrash,
} from '@tabler/icons-react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TitleCard } from '../../appDesign/cards';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import { Mountain, Tree } from '../../appDesign/texts';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
    deleteSubmission,
    fetchUserPinnedIds,
    fetchUserUpvotes,
    getFileTypeLabel,
    getSubmissionById,
    SubmissionRow,
    togglePinNote,
    toggleSubmissionUpvote,
} from '../../services/notesService';

const MONO_FONT = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
});

export default function CodeViewer() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const submissionId = Array.isArray(params.id) ? params.id[0] : params.id;
    const titleParam = Array.isArray(params.title) ? params.title[0] : params.title;
    const subjectParam = Array.isArray(params.subject) ? params.subject[0] : params.subject;

    const { colors, activeTheme } = useAppTheme();
    const { session, profile, refreshProfile } = useAuth();
    const headerHeight = useHeaderHeight();
    const insets = useSafeAreaInsets();

    const [submission, setSubmission] = useState<SubmissionRow | null>(null);
    const [isUpvoted, setIsUpvoted] = useState(false);
    const [isPinned, setIsPinned] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        let active = true;
        const load = async () => {
            if (!submissionId) {
                setError('No code file ID was provided.');
                setIsLoading(false);
                return;
            }
            try {
                setIsLoading(true);
                const [row, userVotes, userPins] = await Promise.all([
                    getSubmissionById(submissionId),
                    fetchUserUpvotes(session?.user?.id),
                    fetchUserPinnedIds(session?.user?.id),
                ]);
                if (!active) return;
                if (!row) {
                    setError('Could not load this code file.');
                } else {
                    setSubmission(row);
                    setIsUpvoted(userVotes.has(row.id));
                    setIsPinned(userPins.has(row.id));
                }
            } catch (err) {
                if (!active) return;
                setError(err instanceof Error ? err.message : 'Failed to load code file.');
            } finally {
                if (active) setIsLoading(false);
            }
        };
        load();
        return () => {
            active = false;
        };
    }, [submissionId, session?.user?.id]);

    const codeText = submission?.code_content ?? '';
    const displayTitle = submission?.title || (typeof titleParam === 'string' ? titleParam : 'Code Viewer');
    const displaySubject =
        submission?.subject || (typeof subjectParam === 'string' ? subjectParam : '');
    const languageLabel = getFileTypeLabel(submission?.file_type);
    const authorName = submission?.profiles?.full_name;
    const lines = codeText.split('\n');
    const isOwnNote = Boolean(
        submission && session?.user?.id && submission.user_id === session.user.id
    );
    const canDelete = Boolean(
        submission &&
            session?.user?.id &&
            (submission.user_id === session.user.id || profile?.role === 'admin')
    );

    const handleCopy = () => {
        if (!codeText) return;
        Clipboard.setString(codeText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleShare = async () => {
        if (!codeText) return;
        try {
            await Share.share({
                title: displayTitle,
                message: `${displayTitle}\n\n${codeText}`,
            });
        } catch {
            // User dismissed share sheet
        }
    };

    const handleToggleUpvote = async () => {
        if (!submission) return;
        if (!session?.user?.id) {
            Alert.alert('Sign In Required', 'Please sign in with Google to upvote notes.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign In', onPress: () => router.push('/profile' as any) },
            ]);
            return;
        }
        if (submission.user_id === session.user.id) return;

        const wasUpvoted = isUpvoted;
        const delta = wasUpvoted ? -1 : 1;
        setIsUpvoted(!wasUpvoted);
        setSubmission((prev) =>
            prev
                ? { ...prev, upvotes_count: Math.max(0, (prev.upvotes_count ?? 0) + delta) }
                : prev
        );

        try {
            await toggleSubmissionUpvote(session.user.id, submission.id, wasUpvoted);
        } catch (err: any) {
            setIsUpvoted(wasUpvoted);
            setSubmission((prev) =>
                prev
                    ? { ...prev, upvotes_count: Math.max(0, (prev.upvotes_count ?? 0) - delta) }
                    : prev
            );
            Alert.alert('Upvote Failed', err?.message || 'Could not update upvote.');
        }
    };

    const handleTogglePin = async () => {
        if (!submissionId) return;
        if (!session?.user?.id) {
            Alert.alert('Sign in required', 'Sign in with Google to pin notes for quick access.');
            return;
        }
        const wasPinned = isPinned;
        setIsPinned(!wasPinned);
        try {
            await togglePinNote(session.user.id, submissionId, wasPinned);
        } catch (err: any) {
            setIsPinned(wasPinned);
            Alert.alert('Pin Failed', err?.message || 'Could not update pinned note.');
        }
    };

    const handleDelete = () => {
        if (!submission || !session?.access_token) return;
        Alert.alert(
            'Delete Submission',
            `Are you sure you want to delete "${displayTitle}"? This cannot be undone.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        setIsDeleting(true);
                        try {
                            await deleteSubmission({
                                submissionId: submission.id,
                                fileType: submission.file_type,
                                r2Key: submission.r2_key,
                                accessToken: session.access_token,
                            });
                            refreshProfile();
                            router.back();
                        } catch (err: any) {
                            Alert.alert('Delete Failed', err?.message || 'Could not delete submission.');
                        } finally {
                            setIsDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    const codeSurfaceBg = activeTheme === 'dark' ? '#041116' : '#F4EFE6';
    const lineNumberColor = activeTheme === 'dark' ? '#4E6B70' : '#9B928D';

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Stack.Screen options={{ headerShown: false }} />

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingTop: headerHeight + 14, paddingBottom: Math.max(insets.bottom + 24, 40) },
                ]}
                showsVerticalScrollIndicator={false}
            >
                {isLoading ? (
                    <BentoLoader text="Loading source code..." />
                ) : error ? (
                    <TitleCard title="Error" description={error} icon={IconAlertCircle} onPress={() => {}} />
                ) : (
                    <>
                        <View
                            style={[
                                styles.metaCard,
                                {
                                    backgroundColor: colors.card,
                                    borderColor: colors.border,
                                    shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05,
                                },
                            ]}
                        >
                            <View style={styles.metaTopRow}>
                                <View style={[styles.langBadge, { backgroundColor: colors.accent + '20' }]}>
                                    <IconFileCode color={colors.accent} size={16} />
                                    <Text style={[styles.langBadgeText, { color: colors.accent }]}>
                                        {languageLabel}
                                    </Text>
                                </View>
                                <View style={styles.metaRightRow}>
                                    {!isOwnNote && (
                                        <Pressable
                                            onPress={handleToggleUpvote}
                                            style={[
                                                styles.upvotePill,
                                                {
                                                    backgroundColor: isUpvoted
                                                        ? colors.accent + '20'
                                                        : colors.background,
                                                    borderColor: isUpvoted ? colors.accent : colors.border,
                                                },
                                            ]}
                                        >
                                            <IconArrowBigUp
                                                color={isUpvoted ? colors.accent : colors.textSecondary}
                                                size={15}
                                                fill={isUpvoted ? colors.accent : 'transparent'}
                                            />
                                            <Text
                                                style={[
                                                    styles.upvoteText,
                                                    { color: isUpvoted ? colors.accent : colors.textSecondary },
                                                ]}
                                            >
                                                {submission?.upvotes_count ?? 0}
                                            </Text>
                                        </Pressable>
                                    )}
                                    {submission?.course_code ? (
                                        <Text style={[styles.courseCode, { color: colors.textSecondary }]}>
                                            {submission.course_code}
                                        </Text>
                                    ) : null}
                                </View>
                            </View>

                            <Mountain
                                title={displayTitle}
                                style={[styles.fileTitle, { color: colors.textPrimary }]}
                            />

                            <Tree
                                title={[
                                    displaySubject,
                                    submission?.exam_type,
                                    submission?.topic,
                                    authorName ? `By ${authorName}` : null,
                                ]
                                    .filter(Boolean)
                                    .join(' • ')}
                                style={[styles.metaSubtitle, { color: colors.textSecondary }]}
                            />

                            {submission?.description ? (
                                <Tree
                                    title={submission.description}
                                    style={[styles.descriptionText, { color: colors.textSecondary }]}
                                />
                            ) : null}

                            <View style={styles.actionRow}>
                                <Pressable
                                    onPress={handleCopy}
                                    style={({ pressed }) => [
                                        styles.actionBtn,
                                        {
                                            backgroundColor: copied ? '#34C759' : colors.accent,
                                            opacity: pressed ? 0.85 : 1,
                                        },
                                    ]}
                                >
                                    {copied ? (
                                        <IconCheck color="#FFFFFF" size={18} />
                                    ) : (
                                        <IconCopy color={activeTheme === 'dark' ? '#02090C' : '#FFFFFF'} size={18} />
                                    )}
                                    <Text
                                        style={[
                                            styles.actionBtnText,
                                            {
                                                color: copied
                                                    ? '#FFFFFF'
                                                    : activeTheme === 'dark'
                                                    ? '#02090C'
                                                    : '#FFFFFF',
                                            },
                                        ]}
                                    >
                                        {copied ? 'Copied!' : 'Copy Code'}
                                    </Text>
                                </Pressable>

                                <Pressable
                                    onPress={handleShare}
                                    style={({ pressed }) => [
                                        styles.actionBtnSecondary,
                                        {
                                            backgroundColor: colors.background,
                                            borderColor: colors.border,
                                            opacity: pressed ? 0.8 : 1,
                                        },
                                    ]}
                                >
                                    <IconShare color={colors.textPrimary} size={18} />
                                    <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>Share</Text>
                                </Pressable>

                                {canDelete && (
                                    <Pressable
                                        onPress={handleDelete}
                                        disabled={isDeleting}
                                        style={({ pressed }) => [
                                            styles.deleteBtn,
                                            {
                                                backgroundColor:
                                                    activeTheme === 'dark'
                                                        ? 'rgba(255, 94, 126, 0.14)'
                                                        : 'rgba(229, 75, 75, 0.1)',
                                                borderColor: colors.destructive,
                                                opacity: pressed || isDeleting ? 0.7 : 1,
                                            },
                                        ]}
                                    >
                                        {isDeleting ? (
                                            <ActivityIndicator size="small" color={colors.destructive} />
                                        ) : (
                                            <IconTrash color={colors.destructive} size={18} />
                                        )}
                                    </Pressable>
                                )}
                            </View>
                        </View>

                        <View
                            style={[
                                styles.codeCard,
                                {
                                    backgroundColor: codeSurfaceBg,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            {codeText.length === 0 ? (
                                <Tree
                                    title="No source code content available."
                                    style={{ color: colors.textSecondary, padding: 16 }}
                                />
                            ) : (
                                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                                    <View style={styles.codeInner}>
                                        <View style={styles.gutter}>
                                            {lines.map((_, idx) => (
                                                <Text
                                                    key={idx}
                                                    style={[
                                                        styles.lineNumber,
                                                        { color: lineNumberColor, fontFamily: MONO_FONT },
                                                    ]}
                                                >
                                                    {idx + 1}
                                                </Text>
                                            ))}
                                        </View>
                                        <Text
                                            selectable={true}
                                            style={[
                                                styles.codeText,
                                                { color: colors.textPrimary, fontFamily: MONO_FONT },
                                            ]}
                                        >
                                            {codeText}
                                        </Text>
                                    </View>
                                </ScrollView>
                            )}
                        </View>
                    </>
                )}
            </ScrollView>

            <Header
                title={displayTitle}
                showBack={true}
                rightComponent={
                    submissionId ? (
                        <Pressable
                            onPress={handleTogglePin}
                            style={({ pressed }) => [
                                {
                                    padding: 6,
                                    borderRadius: 18,
                                    backgroundColor: isPinned ? colors.accent + '20' : 'transparent',
                                    opacity: pressed ? 0.7 : 1,
                                },
                            ]}
                        >
                            <Ionicons
                                name={isPinned ? 'pin' : 'pin-outline'}
                                size={22}
                                color={isPinned ? colors.accent : colors.textPrimary}
                            />
                        </Pressable>
                    ) : null
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
    },
    metaCard: {
        borderRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 16,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 10,
        elevation: 2,
    },
    metaTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    metaRightRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    upvotePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        borderWidth: 1,
    },
    upvoteText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    langBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
    },
    langBadgeText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    courseCode: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    fileTitle: {
        fontSize: 18,
        marginHorizontal: 0,
        marginVertical: 2,
    },
    metaSubtitle: {
        fontSize: 12,
        marginHorizontal: 0,
        marginVertical: 2,
    },
    descriptionText: {
        fontSize: 13,
        marginHorizontal: 0,
        marginTop: 6,
        marginBottom: 4,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 14,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 11,
        borderRadius: 14,
    },
    actionBtnSecondary: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 11,
        borderRadius: 14,
        borderWidth: 1,
    },
    deleteBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 14,
        borderWidth: 1,
    },
    actionBtnText: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    codeCard: {
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
    },
    codeInner: {
        flexDirection: 'row',
        padding: 14,
    },
    gutter: {
        paddingRight: 14,
        alignItems: 'flex-end',
        userSelect: 'none',
    },
    lineNumber: {
        fontSize: 13,
        lineHeight: 20,
    },
    codeText: {
        fontSize: 13,
        lineHeight: 20,
    },
});
