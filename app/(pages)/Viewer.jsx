import Ionicons from '@expo/vector-icons/Ionicons';
import { IconArrowLeft, IconX, IconBrandGoogle, IconArrowBigUp, IconTrash } from '@tabler/icons-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState, useEffect } from 'react';
import { ActivityIndicator, Alert, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Pdf from 'react-native-pdf';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import { OfflineManager } from '../../logic/OfflineManager';
import {
    deleteSubmission,
    fetchUserPinnedIds,
    fetchUserUpvotes,
    getSubmissionById,
    incrementDownloads,
    togglePinNote,
    toggleSubmissionUpvote,
} from '../../services/notesService';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PdfViewer = () => {
    const params = useLocalSearchParams();
    const rawUrl = Array.isArray(params.url) ? params.url[0] : params.url;
    // expo-router decodes the URL, turning %20 into spaces. Re-encode to fix PDF fetching & OfflineManager matching.
    const url = typeof rawUrl === 'string' ? encodeURI(rawUrl) : rawUrl;
    const title = Array.isArray(params.title) ? params.title[0] : params.title;
    const submissionId = Array.isArray(params.submissionId) ? params.submissionId[0] : params.submissionId;
    const router = useRouter();
    const { colors } = useAppTheme();
    const { session, profile, refreshProfile } = useAuth();
    const insets = useSafeAreaInsets();

    const [submission, setSubmission] = useState(null);
    const [isUpvoted, setIsUpvoted] = useState(false);
    const [isPinned, setIsPinned] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const [localUri, setLocalUri] = useState(null);
    const [isCheckingLocal, setIsCheckingLocal] = useState(true);
    const [hasError, setHasError] = useState(false);
    const [retryKey, setRetryKey] = useState(0);

    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [resumePage, setResumePage] = useState(null);
    const [showResumePopup, setShowResumePopup] = useState(false);
    const [isCompleted, setIsCompleted] = useState(false);
    const pdfRef = useRef(null);

    const hideResumeTimeout = useRef(null);
    useEffect(() => {
        if (showResumePopup) {
            if (hideResumeTimeout.current) clearTimeout(hideResumeTimeout.current);
            hideResumeTimeout.current = setTimeout(() => {
                setShowResumePopup(false);
            }, 10000);
        }
        return () => {
            if (hideResumeTimeout.current) clearTimeout(hideResumeTimeout.current);
        };
    }, [showResumePopup]);
    
    const pageIndicatorOpacity = useRef(new Animated.Value(0)).current;
    const hideIndicatorTimeout = useRef(null);

    const showPageIndicator = () => {
        Animated.timing(pageIndicatorOpacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
        }).start();

        if (hideIndicatorTimeout.current) clearTimeout(hideIndicatorTimeout.current);
        hideIndicatorTimeout.current = setTimeout(() => {
            Animated.timing(pageIndicatorOpacity, {
                toValue: 0,
                duration: 400,
                useNativeDriver: true,
            }).start();
        }, 1500);
    };

    const getStorageKey = () => `@pdf_page_${url}`;

    useEffect(() => {
        const checkSavedPage = async () => {
            if (!url) return;
            try {
                const saved = await AsyncStorage.getItem(getStorageKey());
                if (saved !== null) {
                    const page = parseInt(saved, 10);
                    if (page > 1) {
                        setResumePage(page);
                        setShowResumePopup(true);
                    }
                }
            } catch (e) {}
        };
        checkSavedPage();
    }, [url]);

    const saveCurrentPage = async (page) => {
        if (!url) return;
        try {
            await AsyncStorage.setItem(getStorageKey(), page.toString());
        } catch (e) {}
    };

    useEffect(() => {
        if (!submissionId) return;
        incrementDownloads(submissionId);
        let active = true;
        Promise.all([
            getSubmissionById(submissionId).catch(() => null),
            fetchUserUpvotes(session?.user?.id).catch(() => new Set()),
            fetchUserPinnedIds(session?.user?.id).catch(() => new Set()),
        ]).then(([sub, votes, pins]) => {
            if (!active) return;
            if (sub) {
                setSubmission(sub);
                setIsUpvoted(votes.has(sub.id));
            }
            setIsPinned(pins.has(submissionId));
        });
        return () => {
            active = false;
        };
    }, [submissionId, session?.user?.id]);

    const isOwnNote = Boolean(
        submission && session?.user?.id && submission.user_id === session.user.id
    );
    const canDelete = Boolean(
        submission &&
            session?.user?.id &&
            (submission.user_id === session.user.id || profile?.role === 'admin')
    );

    const handleToggleUpvote = async () => {
        if (!submission) return;
        if (!session?.user?.id) {
            Alert.alert('Sign In Required', 'Please sign in with Google to upvote notes.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign In', onPress: () => router.push('/profile') },
            ]);
            return;
        }
        if (submission.user_id === session.user.id) return;
        const wasUpvoted = isUpvoted;
        const delta = wasUpvoted ? -1 : 1;
        setIsUpvoted(!wasUpvoted);
        setSubmission((prev) =>
            prev ? { ...prev, upvotes_count: Math.max(0, (prev.upvotes_count ?? 0) + delta) } : prev
        );
        try {
            await toggleSubmissionUpvote(session.user.id, submission.id, wasUpvoted);
        } catch (err) {
            setIsUpvoted(wasUpvoted);
            setSubmission((prev) =>
                prev ? { ...prev, upvotes_count: Math.max(0, (prev.upvotes_count ?? 0) - delta) } : prev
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
        } catch (err) {
            setIsPinned(wasPinned);
            Alert.alert('Pin Failed', err?.message || 'Could not update pinned note.');
        }
    };

    const handleDelete = () => {
        if (!submission || !session?.access_token) return;
        Alert.alert(
            'Delete Submission',
            `Are you sure you want to delete "${submission.title}"? This cannot be undone.`,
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
                        } catch (err) {
                            Alert.alert('Delete Failed', err?.message || 'Could not delete submission.');
                        } finally {
                            setIsDeleting(false);
                        }
                    },
                },
            ]
        );
    };

    useEffect(() => {
        if (typeof url === 'string') {
            OfflineManager.getLocalUri(url).then(uri => {
                if (uri) {
                    setLocalUri(uri);
                }
                setIsCheckingLocal(false);
            }).catch(() => {
                setIsCheckingLocal(false);
            });
        } else {
            setIsCheckingLocal(false);
        }
    }, [url]);

    const pdfSource = { 
        uri: localUri ? localUri : (typeof url === 'string' ? url : ''), 
        cache: false 
    };

    const headerMarginTop = useRef(new Animated.Value(0)).current;
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const lastPage = useRef(1);
    const lastTouchY = useRef(0);

    if (!url) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={[styles.customHeader, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
                    <Pressable onPress={() => router.back()} style={styles.backButton}>
                        <IconArrowLeft color={colors.textPrimary} size={28} />
                    </Pressable>
                    <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Error</Text>
                </View>
                <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>No document URL was provided.</Text>
                </View>
            </View>
        );
    }



    const hideHeader = () => {
        if (!isHeaderVisible) return;
        setIsHeaderVisible(false);
        Animated.timing(headerMarginTop, {
            toValue: -100, // Move up by 100 to hide
            duration: 250,
            useNativeDriver: false,
        }).start();
    };

    const showHeader = () => {
        if (isHeaderVisible) return;
        setIsHeaderVisible(true);
        Animated.timing(headerMarginTop, {
            toValue: 0,
            duration: 250,
            useNativeDriver: false,
        }).start();
    };

    const handleTouchStart = (e) => {
        lastTouchY.current = e.nativeEvent.pageY;
    };

    const handleTouchMove = (e) => {
        const currentY = e.nativeEvent.pageY;
        const diff = currentY - lastTouchY.current;

        if (diff < -15 && isHeaderVisible) { // Swiping up (scrolling down)
            hideHeader();
        } else if (diff > 15 && !isHeaderVisible) { // Swiping down (scrolling up)
            showHeader();
        }
        lastTouchY.current = currentY;
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Stack.Screen options={{ headerShown: false }} />
            
            <Animated.View style={[
                styles.customHeader, 
                { backgroundColor: colors.background, borderBottomColor: colors.border, marginTop: headerMarginTop, paddingTop: Math.max(insets.top + 8, 16) }
            ]}>
                <Pressable onPress={() => router.back()} style={styles.backButton}>
                    <IconArrowLeft color={colors.textPrimary} size={28} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.textPrimary, flex: 1, paddingRight: 8 }]} numberOfLines={1} ellipsizeMode="tail">
                    {typeof title === 'string' ? title : "Reading Note"}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {submissionId && (
                        <Pressable
                            onPress={handleTogglePin}
                            style={{
                                padding: 8,
                                borderRadius: 20,
                                backgroundColor: isPinned ? colors.accent + '20' : colors.card,
                                borderWidth: 1,
                                borderColor: isPinned ? colors.accent : colors.border,
                            }}
                        >
                            <Ionicons
                                name={isPinned ? 'pin' : 'pin-outline'}
                                size={18}
                                color={isPinned ? colors.accent : colors.textSecondary}
                            />
                        </Pressable>
                    )}
                    {submission && !isOwnNote && (
                        <Pressable
                            onPress={handleToggleUpvote}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                paddingHorizontal: 10,
                                paddingVertical: 7,
                                borderRadius: 18,
                                backgroundColor: isUpvoted ? colors.accent + '20' : colors.card,
                                borderWidth: 1,
                                borderColor: isUpvoted ? colors.accent : colors.border,
                            }}
                        >
                            <IconArrowBigUp
                                color={isUpvoted ? colors.accent : colors.textSecondary}
                                size={16}
                                fill={isUpvoted ? colors.accent : 'transparent'}
                            />
                            <Text
                                style={{
                                    fontSize: 12,
                                    fontFamily: 'SpaceGrotesk-Bold',
                                    color: isUpvoted ? colors.accent : colors.textSecondary,
                                }}
                            >
                                {submission.upvotes_count ?? 0}
                            </Text>
                        </Pressable>
                    )}
                    {canDelete && (
                        <Pressable
                            onPress={handleDelete}
                            disabled={isDeleting}
                            style={{
                                padding: 8,
                                borderRadius: 20,
                                backgroundColor: colors.card,
                                borderWidth: 1,
                                borderColor: colors.destructive,
                            }}
                        >
                            {isDeleting ? (
                                <ActivityIndicator size="small" color={colors.destructive} />
                            ) : (
                                <IconTrash color={colors.destructive} size={18} />
                            )}
                        </Pressable>
                    )}
                    <Pressable 
                        onPress={() => router.push('/browser')}
                        style={{ padding: 8, borderRadius: 20, backgroundColor: colors.card, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 }}
                    >
                        <IconBrandGoogle color={colors.accent} size={22} />
                    </Pressable>
                </View>
            </Animated.View>
            
            <View
                style={[styles.pdfContainer, { backgroundColor: colors.card }]}
                collapsable={false}
                renderToHardwareTextureAndroid={true}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
            >
                {isCheckingLocal ? (
                    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                        <ActivityIndicator color={colors.accent} size="large" />
                    </View>
                ) : hasError ? (
                    <View style={styles.errorContainer}>
                        <Text style={[styles.errorText, { marginBottom: 16 }]}>Failed to load document.</Text>
                        <Pressable 
                            style={[styles.retryButton, { backgroundColor: colors.accent }]}
                            onPress={() => {
                                setHasError(false);
                                setRetryKey(prev => prev + 1);
                            }}
                        >
                            <Text style={styles.retryButtonText}>Retry</Text>
                        </Pressable>
                    </View>
                ) : (
                    <Pdf
                        ref={pdfRef}
                        key={retryKey}
                        trustAllCerts={false}
                        showsVerticalScrollIndicator={true}
                        spacing={10}
                    source={pdfSource}
                    onLoadComplete={(numberOfPages) => {
                        console.log(`Document loaded successfully with ${numberOfPages} pages.`);
                        setTotalPages(numberOfPages);
                    }}
                    onPageChanged={(page, numberOfPages) => {
                        // Spoof the last page to bypass the scroll-center calculation bug on wide PDFs
                        const displayPage = (page === numberOfPages - 1 && numberOfPages > 3) ? numberOfPages : page;
                        console.log(`Current page: ${displayPage}/${numberOfPages}`);
                        setCurrentPage(displayPage);
                        showPageIndicator();
                        saveCurrentPage(displayPage);

                        if (displayPage > lastPage.current) {
                            hideHeader();
                        } else if (displayPage < lastPage.current) {
                            showHeader();
                        }
                        lastPage.current = displayPage;
                        lastPage.current = displayPage;

                        if (displayPage === numberOfPages && numberOfPages > 1 && !isCompleted) {
                            setIsCompleted(true);
                            OfflineManager.toggleReadStatus([url], true).catch(console.error);
                        }
                    }}
                    onPageSingleTap={(page, x, y) => {
                        if (isHeaderVisible) hideHeader();
                        else showHeader();
                    }}
                    onError={(error) => {
                        console.log("PDF Rendering Error:", error);
                        setHasError(true);
                    }}
                    style={styles.pdf}
                    renderActivityIndicator={() => (
                        <ActivityIndicator color={colors.accent} size="large" />
                    )}
                />
                )}

                {totalPages > 0 && !isCheckingLocal && !hasError && (
                    <Animated.View style={[styles.pageIndicatorContainer, { opacity: pageIndicatorOpacity }]} pointerEvents="none">
                        <Text style={styles.pageIndicatorText}>{currentPage} / {totalPages}</Text>
                    </Animated.View>
                )}
                {showResumePopup && (
                    <View style={styles.resumePopup}>
                        <Text style={styles.resumeText}>Jump to {resumePage}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Pressable style={[styles.resumeActionBtn, { backgroundColor: colors.accent }]} onPress={() => {
                                pdfRef.current?.setPage(resumePage);
                                setShowResumePopup(false);
                            }}>
                                <Text style={styles.resumeActionText}>Jump</Text>
                            </Pressable>
                            <Pressable onPress={() => setShowResumePopup(false)} style={styles.resumeCloseBtn}>
                                <IconX color="#FFFFFF" size={20} />
                            </Pressable>
                        </View>
                    </View>
                )}
            </View>
        </View>
    );
};

export default PdfViewer;

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    customHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingBottom: 10,
        paddingHorizontal: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    backButton: {
        marginRight: 16,
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        flex: 1,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorText: {
        color: '#FF5252',
        fontSize: 16,
        fontFamily: 'SpaceGrotesk-Regular',
    },
    retryButton: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 8,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontFamily: 'SpaceGrotesk-Bold',
        fontSize: 16,
    },
    pdfContainer: {
        flex: 1,
        width: '100%',
    },
    pdf: {
        flex: 1,
        width: '100%',
        height: '100%',
        backgroundColor: 'transparent',
    },
    pageIndicatorContainer: {
        position: 'absolute',
        right: 32,
        top: '50%',
        marginTop: -20,
        backgroundColor: 'rgba(0,0,0,0.65)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    pageIndicatorText: {
        color: '#FFFFFF',
        fontFamily: 'SpaceGrotesk-Bold',
        fontSize: 14,
    },
    resumePopup: {
        position: 'absolute',
        bottom: 40,
        alignSelf: 'center',
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderRadius: 30,
        width: '85%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    resumeText: {
        color: '#FFFFFF',
        fontFamily: 'SpaceGrotesk-Regular',
        fontSize: 14,
        flex: 1,
    },
    resumeActionBtn: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginLeft: 12,
    },
    resumeActionText: {
        color: '#000000',
        fontFamily: 'SpaceGrotesk-Bold',
        fontSize: 13,
    },
    resumeCloseBtn: {
        marginLeft: 12,
        padding: 4,
    },
    downloadToast: {
        position: 'absolute',
        bottom: 40,
        left: 20,
        right: 20,
        padding: 20,
        borderRadius: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 12,
        elevation: 5,
    },
    toastTitle: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
        marginBottom: 12,
    },
    progressBarBg: {
        width: '100%',
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 4,
    },
    toastPercentage: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Regular',
        marginTop: 8,
        textAlign: 'right',
    }
});