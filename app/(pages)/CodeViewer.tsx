import Clipboard from '@react-native-clipboard/clipboard';
import {
    IconAlertCircle,
    IconCheck,
    IconCopy,
    IconFileCode,
    IconShare,
} from '@tabler/icons-react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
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
import { useAppTheme } from '../../logic/ThemeProvider';
import {
    getFileTypeLabel,
    getSubmissionById,
    SubmissionRow,
} from '../../services/notesService';

const MONO_FONT = Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
});

export default function CodeViewer() {
    const params = useLocalSearchParams();
    const submissionId = Array.isArray(params.id) ? params.id[0] : params.id;
    const titleParam = Array.isArray(params.title) ? params.title[0] : params.title;
    const subjectParam = Array.isArray(params.subject) ? params.subject[0] : params.subject;

    const { colors, activeTheme } = useAppTheme();
    const headerHeight = useHeaderHeight();
    const insets = useSafeAreaInsets();

    const [submission, setSubmission] = useState<SubmissionRow | null>(null);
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
                const row = await getSubmissionById(submissionId);
                if (!active) return;
                if (!row) {
                    setError('Could not load this code file.');
                } else {
                    setSubmission(row);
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
    }, [submissionId]);

    const codeText = submission?.code_content ?? '';
    const displayTitle = submission?.title || (typeof titleParam === 'string' ? titleParam : 'Code Viewer');
    const displaySubject =
        submission?.subject || (typeof subjectParam === 'string' ? subjectParam : '');
    const languageLabel = getFileTypeLabel(submission?.file_type);
    const authorName = submission?.profiles?.full_name;
    const lines = codeText.split('\n');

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
                                {submission?.course_code ? (
                                    <Text style={[styles.courseCode, { color: colors.textSecondary }]}>
                                        {submission.course_code}
                                    </Text>
                                ) : null}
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

            <Header title={displayTitle} showBack={true} />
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
