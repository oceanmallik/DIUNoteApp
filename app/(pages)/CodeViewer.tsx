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

    const { colors } = useAppTheme();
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

    const codeSurfaceBg = colors.surfaceElevated;
    const lineNumberColor = colors.textMuted;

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
                                },
                            ]}
                        >
                            <View style={styles.metaTopRow}>
                                <View style={[styles.langBadge, { borderColor: colors.pillBorder }]}>
                                    <IconFileCode color={colors.activeIcon} size={14} />
                                    <Text style={[styles.langBadgeText, { color: colors.textSecondary }]}>
                                        {languageLabel.toUpperCase()}
                                    </Text>
                                </View>
                                <View style={styles.metaRightRow}>
                                    {!isOwnNote && (
                                        <Pressable
                                            onPress={handleToggleUpvote}
                                            style={({ pressed }) => [
                                                styles.upvotePill,
                                                {
                                                    backgroundColor: pressed ? colors.cardPressed : colors.background,
                                                    borderColor: colors.border,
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
                                            backgroundColor: copied
                                                ? colors.accent
                                                : pressed
                                                ? colors.cardPressed
                                                : colors.background,
                                            borderColor: copied ? colors.accent : colors.border,
                                            borderWidth: 1,
                                        },
                                    ]}
                                >
                                    {copied ? (
                                        <IconCheck color={colors.accentText} size={16} />
                                    ) : (
                                        <IconCopy color={colors.textPrimary} size={16} />
                                    )}
                                    <Text
                                        style={[
                                            styles.actionBtnText,
                                            { color: copied ? colors.accentText : colors.textPrimary },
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
                                            backgroundColor: pressed ? colors.cardPressed : colors.background,
                                            borderColor: colors.border,
                                        },
                                    ]}
                                >
                                    <IconShare color={colors.textPrimary} size={16} />
                                    <Text style={[styles.actionBtnText, { color: colors.textPrimary }]}>Share</Text>
                                </Pressable>

                                {canDelete && (
                                    <Pressable
                                        onPress={handleDelete}
                                        disabled={isDeleting}
                                        style={({ pressed }) => [
                                            styles.deleteBtn,
                                            {
                                                backgroundColor: pressed ? colors.cardPressed : colors.background,
                                                borderColor: colors.border,
                                                opacity: isDeleting ? 0.7 : 1,
                                            },
                                        ]}
                                    >
                                        {isDeleting ? (
                                            <ActivityIndicator size="small" color={colors.destructive} />
                                        ) : (
                                            <IconTrash color={colors.destructive} size={16} />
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
                                    borderRadius: 6,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    backgroundColor: pressed ? colors.cardPressed : colors.card,
                                },
                            ]}
                        >
                            <Ionicons
                                name={isPinned ? 'pin' : 'pin-outline'}
                                size={18}
                                color={isPinned ? colors.activeIcon : colors.textPrimary}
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
        borderRadius: 6,
        borderWidth: 1,
        padding: 16,
        marginBottom: 14,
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
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 6,
        borderWidth: 1,
    },
    upvoteText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    langBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        borderWidth: 1,
    },
    langBadgeText: {
        fontSize: 11,
        fontFamily: MONO_FONT,
        fontWeight: '600',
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
        gap: 8,
        marginTop: 14,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 10,
        borderRadius: 6,
    },
    actionBtnSecondary: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 6,
        borderWidth: 1,
    },
    deleteBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 6,
        borderWidth: 1,
    },
    actionBtnText: {
        fontSize: 13,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    codeCard: {
        borderRadius: 6,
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
