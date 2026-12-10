import { IconAlertCircle, IconChevronRight, IconChevronsRight, IconFolder, IconFolderOpen, IconSchool, IconPlus, IconSearch, IconUser, IconInfoCircle, IconUpload } from '@tabler/icons-react-native';
import { useRouter } from 'expo-router';
import React, { useEffect, useState, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, RefreshControl, Animated, Text, Easing } from 'react-native';
import { BentoLoader } from '../../appDesign/loader';
import { TitleCard } from '../../appDesign/cards.js';

import { triggerAccordionAnimation } from '../../appDesign/animations.js';
import Header, { useHeaderHeight } from '../../appDesign/header.js';
import { Mountain, Tree } from '../../appDesign/texts.js';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import { buildCurriculumTree, fetchSubjectsAndSubmissions } from '../../services/notesService';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const SemesterAccordion = ({ sem, deptId, yearId, expandedSemester, toggleSemester, colors, router }) => {
    const uniqueSemId = `${deptId}-${yearId}-${sem.id}`;
    const isSemOpen = expandedSemester === uniqueSemId;

    const rotation = useRef(new Animated.Value(isSemOpen ? 1 : 0)).current;
    const expandAnim = useRef(new Animated.Value(isSemOpen ? 1 : 0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const contentHeight = (sem.subjects?.length || 0) * 55 + 40;

    useEffect(() => {
        Animated.timing(expandAnim, {
            toValue: isSemOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: false,
        }).start();

        Animated.timing(rotation, {
            toValue: isSemOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: true,
        }).start();
    }, [isSemOpen]);

    const rotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '90deg']
    });

    return (
        <View style={{ overflow: 'hidden' }}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }], zIndex: 1, backgroundColor: colors.background }}>
                <Pressable 
                    style={[
                        styles.semesterRow, 
                        { borderBottomColor: colors.border },
                        isSemOpen && { backgroundColor: colors.background }
                    ]} 
                    onPress={() => toggleSemester(uniqueSemId)}
                    onPressIn={handlePressIn}
                    onPressOut={handlePressOut}
                >
                    <Animated.View style={{ transform: [{ rotate }] }}>
                        <IconChevronRight color={isSemOpen ? "#AF52DE" : colors.textSecondary} size={16} />
                    </Animated.View>
                    <Tree title={sem.label} style={styles.semesterTitle} />
                </Pressable>
            </Animated.View>

            <Animated.View style={[
                styles.subjectsContainer, 
                { 
                    backgroundColor: colors.background,
                    zIndex: -1,
                    opacity: expandAnim,
                    maxHeight: isSemOpen ? undefined : expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, contentHeight]
                    }),
                    marginTop: expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -20]
                    }),
                    paddingTop: expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 20]
                    }),
                    transform: [{
                        translateY: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-20, 0]
                        })
                    }]
                }
            ]}
            pointerEvents={isSemOpen ? 'auto' : 'none'}
            >
                {sem.subjects && sem.subjects.length > 0 ? (
                    sem.subjects.map((sub) => (
                        <Pressable 
                            key={sub.id} 
                            style={({ pressed }) => [
                                styles.subjectRow, 
                                pressed && { backgroundColor: colors.border }
                            ]}
                            onPress={() => router.push(`/(pages)/${sub.id}`)}
                        >
                            <IconChevronsRight color={colors.accent} size={16} />
                            <Text style={[styles.subjectTitle, { color: colors.textPrimary }]}>{sub.title}</Text>
                        </Pressable>
                    ))
                ) : (
                    <Tree title="No subjects added yet." style={styles.emptyText} />
                )}
            </Animated.View>
        </View>
    );
};

const YearAccordion = ({ year, deptId, expandedYear, toggleYear, expandedSemester, toggleSemester, colors, activeTheme, router }) => {
    const uniqueYearId = `${deptId}-${year.id}`;
    const isYearOpen = expandedYear === uniqueYearId;
    
    const rotation = useRef(new Animated.Value(isYearOpen ? 1 : 0)).current;
    const expandAnim = useRef(new Animated.Value(isYearOpen ? 1 : 0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
    const handlePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const openSem = expandedSemester
        ? year.semesters.find(s => expandedSemester === `${deptId}-${year.id}-${s.id}`)
        : null;
    const baseHeight = year.semesters.length * 55;
    const openSemHeight = openSem ? ((openSem.subjects?.length || 0) * 55 + 40) : 0;
    const contentHeight = baseHeight + openSemHeight + 40; 

    useEffect(() => {
        Animated.timing(expandAnim, {
            toValue: isYearOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: false,
        }).start();

        Animated.timing(rotation, {
            toValue: isYearOpen ? 1 : 0,
            duration: 150,
            useNativeDriver: true,
        }).start();
    }, [isYearOpen, contentHeight]);

    const rotate = rotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '90deg']
    });

    return (
        <View style={[styles.yearBlock, { borderBottomColor: colors.border, overflow: 'hidden' }]}>
            <Animated.View style={{ transform: [{ scale: scaleAnim }], zIndex: 1, backgroundColor: colors.background }}>
                <Pressable 
                    style={[styles.yearHeader, { backgroundColor: colors.card }]} 
                    onPress={() => toggleYear(uniqueYearId)}
                    onPressIn={handlePressIn}
                    onPressOut={handlePressOut}
                >
                    <View style={styles.headerLeft}>
                        {isYearOpen ? <IconFolderOpen color="#34C759" size={20} /> : <IconFolder color={colors.textSecondary} size={20} />}
                        <Tree title={year.label} style={styles.yearTitle} />
                    </View>
                    <Animated.View style={{ transform: [{ rotate }] }}>
                        <IconChevronRight color={colors.textSecondary} size={18} />
                    </Animated.View>
                </Pressable>
            </Animated.View>

            <Animated.View style={[
                styles.semestersContainer, 
                { 
                    backgroundColor: colors.background,
                    zIndex: -1,
                    opacity: expandAnim,
                    maxHeight: isYearOpen ? undefined : expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, contentHeight]
                    }),
                    marginTop: expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -20]
                    }),
                    paddingTop: expandAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 20]
                    }),
                    transform: [{
                        translateY: expandAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-20, 0]
                        })
                    }]
                }
            ]}
            pointerEvents={isYearOpen ? 'auto' : 'none'}
            >
                {year.semesters.map((sem) => (
                    <SemesterAccordion 
                        key={sem.id}
                        sem={sem}
                        deptId={deptId}
                        yearId={year.id}
                        expandedSemester={expandedSemester}
                        toggleSemester={toggleSemester}
                        colors={colors}
                        router={router}
                    />
                ))}
            </Animated.View>
        </View>
    );
};

const Notes = () => {
    const router = useRouter();
    const tabBarHeight = 100;
    const { colors, activeTheme } = useAppTheme();
    const { user, canUpload, isNonDiuUser } = useAuth();
    const headerHeight = useHeaderHeight();

    const [manifest, setManifest] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [expandedYear, setExpandedYear] = useState(null);
    const [expandedSemester, setExpandedSemester] = useState(null);

    const floatY = useRef(new Animated.Value(0)).current;
    const tilt = useRef(new Animated.Value(0)).current;
    const driftX = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const scaleAnimLeft = useRef(new Animated.Value(1)).current;

    const handlePlanePressIn = () => Animated.spring(scaleAnim, { toValue: 0.8, useNativeDriver: true }).start();
    const handlePlanePressOut = () => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    const handleSearchPressIn = () => Animated.spring(scaleAnimLeft, { toValue: 0.8, useNativeDriver: true }).start();
    const handleSearchPressOut = () => Animated.spring(scaleAnimLeft, { toValue: 1, useNativeDriver: true }).start();

    useEffect(() => {
        const createLoop = (animValue, duration) => {
            return Animated.loop(
                Animated.sequence([
                    Animated.timing(animValue, {
                        toValue: 1,
                        duration: duration,
                        useNativeDriver: true,
                        easing: Easing.inOut(Easing.sin),
                    }),
                    Animated.timing(animValue, {
                        toValue: 0,
                        duration: duration,
                        useNativeDriver: true,
                        easing: Easing.inOut(Easing.sin),
                    })
                ])
            );
        };

        createLoop(floatY, 1400).start();
        createLoop(tilt, 2100).start();
        createLoop(driftX, 2900).start();

        fetchManifest();
    }, []);

    const planeTranslateY = floatY.interpolate({
        inputRange: [0, 1],
        outputRange: [3, -3]
    });
    
    const planeRotate = tilt.interpolate({
        inputRange: [0, 1],
        outputRange: ['-6deg', '4deg']
    });

    const planeTranslateX = driftX.interpolate({
        inputRange: [0, 1],
        outputRange: [-2, 2]
    });

    const fetchManifest = async (isRefresh = false) => {
        try {
            if (isRefresh) setRefreshing(true);
            else setIsLoading(true);
            setError(null);

            const { subjects, submissions } = await fetchSubjectsAndSubmissions(isRefresh);
            const tree = buildCurriculumTree(subjects, submissions);
            setManifest(tree);
        } catch (err) {
            setError(err?.message || 'Failed to load notes from Supabase.');
        } finally {
            if (isRefresh) setRefreshing(false);
            else setIsLoading(false);
        }
    };



    const toggleYear = (yearId) => {
        triggerAccordionAnimation();
        setExpandedYear(expandedYear === yearId ? null : yearId);
        setExpandedSemester(null); 
    };

    const toggleSemester = (semId) => {
        triggerAccordionAnimation();
        setExpandedSemester(expandedSemester === semId ? null : semId);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.bg, { backgroundColor: colors.background }]}>
                <ScrollView 
                    style={styles.scrollView} 
                    contentContainerStyle={[styles.scrollContent, { paddingTop: headerHeight + 12, paddingBottom: tabBarHeight + 20 }]} 
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl 
                            refreshing={refreshing} 
                            onRefresh={() => fetchManifest(true)} 
                            tintColor={colors.accent}
                            colors={[colors.accent]}
                            progressBackgroundColor={colors.card}
                            progressViewOffset={headerHeight}
                        />
                    }
                >
                    {canUpload && (
                        <Pressable
                            onPress={() => router.push('/Submit')}
                            style={({ pressed }) => [
                                styles.uploadCardButton,
                                {
                                    backgroundColor: colors.accent,
                                    shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.08,
                                },
                                pressed && { opacity: 0.85 },
                            ]}
                        >
                            <IconPlus color={activeTheme === 'dark' ? '#02090C' : '#FFFFFF'} size={18} />
                            <Text
                                style={[
                                    styles.uploadCardText,
                                    { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                                ]}
                            >
                                Upload Notes or Code
                            </Text>
                        </Pressable>
                    )}

                    {isNonDiuUser && (
                        <View style={[styles.nonDiuBanner, { backgroundColor: colors.card, borderColor: colors.accent }]}>
                            <IconInfoCircle color={colors.accent} size={18} />
                            <Text style={[styles.nonDiuText, { color: colors.textSecondary }]}>
                                Browsing is open to everyone. Uploading requires a @diu.edu.bd account.
                            </Text>
                        </View>
                    )}

                    {isLoading && !refreshing ? (
                        <BentoLoader text="Fetching latest notes..." />
                    ) : error ? (
                        <TitleCard title="Connection Error" description={error} icon={IconAlertCircle} />
                    ) : manifest && manifest.departments ? (
                        <View style={styles.manifestContainer}>
                            
                            {/* LEVEL 1: DEPARTMENTS */}
                            {manifest.departments.map((dept) => {
                                return (
                                    <View key={dept.id} style={[
                                        styles.deptWrapper, 
                                        { 
                                            backgroundColor: colors.card,
                                            shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05
                                        }
                                    ]}>
                                        <View 
                                            style={styles.deptHeader} 
                                        >
                                            <View style={styles.headerLeft}>
                                                <View style={[
                                                    styles.iconBox, 
                                                    { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF' }
                                                ]}>
                                                    <IconSchool color={colors.accent} size={22} />
                                                </View>
                                                <Mountain title={dept.title} style={styles.titleText} />
                                            </View>
                                        </View>

                                        <View style={[styles.nestedContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
                                                {/* LEVEL 2: YEARS */}
                                                {dept.years.map((year) => (
                                                    <YearAccordion 
                                                        key={year.id}
                                                        year={year}
                                                        deptId={dept.id}
                                                        expandedYear={expandedYear}
                                                        toggleYear={toggleYear}
                                                        expandedSemester={expandedSemester}
                                                        toggleSemester={toggleSemester}
                                                        colors={colors}
                                                        activeTheme={activeTheme}
                                                        router={router}
                                                    />
                                                ))}
                                            </View>
                                    </View>
                                );
                            })}
                        </View>
                    ) : null}


                </ScrollView>
            </View>

            <Header 
                title="Explore the Archives" 
                leftComponent={
                    <Pressable 
                        onPress={() => router.push('/(pages)/Search')}
                        onPressIn={handleSearchPressIn}
                        onPressOut={handleSearchPressOut}
                        style={({ pressed }) => [{ padding: 4 }, pressed && { opacity: 0.8 }]}
                    >
                        <Animated.View style={{ transform: [{ translateY: planeTranslateY }, { translateX: planeTranslateX }, { rotate: planeRotate }, { scale: scaleAnimLeft }] }}>
                            <IconSearch color={colors.textPrimary} size={24} />
                        </Animated.View>
                    </Pressable>
                }
                rightComponent={
                    canUpload ? (
                        <Pressable
                            onPress={() => router.push('/Submit')}
                            onPressIn={handlePlanePressIn}
                            onPressOut={handlePlanePressOut}
                            style={({ pressed }) => [{ padding: 4 }, pressed && { opacity: 0.8 }]}
                        >
                            <Animated.View style={{ transform: [{ translateY: planeTranslateY }, { translateX: planeTranslateX }, { rotate: planeRotate }, { scale: scaleAnim }] }}>
                                <IconUpload color={colors.textPrimary} size={24} />
                            </Animated.View>
                        </Pressable>
                    ) : !user ? (
                        <Pressable
                            onPress={() => router.push('/profile')}
                            style={({ pressed }) => [{ padding: 4 }, pressed && { opacity: 0.7 }]}
                        >
                            <IconUser color={colors.textPrimary} size={24} />
                        </Pressable>
                    ) : null
                }
            />
        </View>
    );
};

export default Notes;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'column',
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
    },
    statusContainer: {
        marginTop: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    manifestContainer: {
        width: '100%',
        marginTop: 10,
    },
    deptWrapper: {
        borderRadius: 20,
        overflow: 'hidden',
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 10,
        elevation: 2,
    },
    deptHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 18,
        paddingHorizontal: 16,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    iconBox: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleText: {
        fontSize: 16,
        marginVertical: 0,
        marginHorizontal: 0,
        flexShrink: 1,
    },
    nestedContainer: {
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    yearBlock: {
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    yearHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
        paddingHorizontal: 20,
    },
    yearTitle: {
        fontSize: 15,
        marginVertical: 0,
        marginHorizontal: 0,
    },
    semestersContainer: {
        // dynamic bg
    },
    semesterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 32,
        gap: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    semesterTitle: {
        fontSize: 14,
        marginVertical: 0,
        marginHorizontal: 0,
    },
    subjectsContainer: {
        paddingVertical: 8,
        paddingLeft: 56,
        paddingRight: 16,
    },
    subjectRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 12,
        gap: 10,
        borderRadius: 12,
    },
    subjectTitle: {
        fontSize: 14,
    },
    emptyText: {
        fontSize: 13,
        fontStyle: 'italic',
        paddingVertical: 10,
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
    nonDiuBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 12,
    },
    nonDiuText: {
        flex: 1,
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Regular',
        lineHeight: 17,
    },
    uploadCardButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 16,
        marginBottom: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 8,
        elevation: 2,
    },
    uploadCardText: {
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Bold',
    },
});