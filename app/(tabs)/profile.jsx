import {
    IconChevronRight,
    IconExternalLink,
    IconFileText,
    IconHeart,
    IconInfoCircle,
    IconLogout,
    IconShieldCheck,
    IconTrophy,
    IconUser,
} from '@tabler/icons-react-native';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Header, { useHeaderHeight } from '../../appDesign/header.js';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
const PRIVACY_URL = 'https://diunotesbuddy.live/privacy/privacy.html';

const GoogleMark = () => (
    <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
        />
        <Path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
        />
        <Path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            fill="#FBBC05"
        />
        <Path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
        />
    </Svg>
);

const MenuRow = ({ icon: Icon, title, subtitle, onPress, colors, isLast = false, external = false }) => (
    <Pressable
        onPress={onPress}
        style={({ pressed }) => [
            styles.menuRow,
            { backgroundColor: pressed ? colors.cardPressed : 'transparent' },
            !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
        ]}
    >
        <View
            style={[
                styles.menuIconWrap,
                { backgroundColor: colors.background, borderColor: colors.border },
            ]}
        >
            <Icon size={17} color={colors.activeIcon} />
        </View>

        <View style={styles.menuTextWrap}>
            <Text style={[styles.menuTitle, { color: colors.textPrimary }]}>{title}</Text>
            {subtitle ? (
                <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                    {subtitle}
                </Text>
            ) : null}
        </View>

        {external ? (
            <IconExternalLink size={15} color={colors.textMuted} />
        ) : (
            <IconChevronRight size={16} color={colors.textMuted} />
        )}
    </Pressable>
);

export default function ProfileTab() {
    const {
        user,
        profile,
        canUpload,
        isNonDiuUser,
        authLoading,
        signInWithGoogle,
        signOut,
        refreshProfile,
    } = useAuth();
    const { colors } = useAppTheme();
    const headerHeight = useHeaderHeight();
    const tabBarHeight = 100;
    const [logoutModalVisible, setLogoutModalVisible] = useState(false);

    useFocusEffect(
        useCallback(() => {
            if (user?.id) {
                refreshProfile();
            }
        }, [user?.id, refreshProfile])
    );

    const handleGoogleSignIn = async () => {
        try {
            await signInWithGoogle();
        } catch (err) {
            Alert.alert('Sign In Failed', err?.message || 'Could not sign in with Google.');
        }
    };

    const confirmLogout = async () => {
        setLogoutModalVisible(false);
        try {
            await signOut();
        } catch (err) {
            Alert.alert('Logout Error', err?.message || 'Could not sign out.');
        }
    };

    const renderResourcesSection = () => (
        <View style={styles.sectionBlock}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>RESOURCES</Text>
            <View
                style={[
                    styles.groupCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                ]}
            >
                <MenuRow
                    icon={IconHeart}
                    title="Support Us"
                    subtitle="SupportKori & live supporter wall"
                    onPress={() => router.push('/Support')}
                    colors={colors}
                />
                <MenuRow
                    icon={IconInfoCircle}
                    title="About DIU Notes"
                    subtitle="Developer info, stack & links"
                    onPress={() => router.push('/About')}
                    colors={colors}
                />
                <MenuRow
                    icon={IconShieldCheck}
                    title="Privacy Policy"
                    subtitle="diunotesbuddy.live/privacy"
                    onPress={() => Linking.openURL(PRIVACY_URL)}
                    colors={colors}
                    external={true}
                    isLast={true}
                />
            </View>
        </View>
    );

    if (!user) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <ScrollView
                    contentContainerStyle={[
                        styles.scrollContent,
                        { paddingTop: headerHeight + 20, paddingBottom: tabBarHeight + 24 },
                    ]}
                    showsVerticalScrollIndicator={false}
                >
                    <View
                        style={[
                            styles.loggedOutCard,
                            { backgroundColor: colors.card, borderColor: colors.border },
                        ]}
                    >
                        <View style={styles.loggedOutIcon}>
                            <IconUser size={28} color="#3ecf8e" />
                        </View>
                        <Text style={[styles.loggedOutTitle, { color: colors.textPrimary }]}>
                            Sign in to DIU Notes
                        </Text>
                        <Text style={[styles.loggedOutDesc, { color: colors.textSecondary }]}>
                            Browsing and downloading notes is open to everyone. Sign in with Google to upvote or
                            pin notes, or use @diu.edu.bd to upload.
                        </Text>

                        <Pressable
                            onPress={handleGoogleSignIn}
                            disabled={authLoading}
                            style={({ pressed }) => [
                                styles.googleButton,
                                {
                                    backgroundColor: colors.accent,
                                    opacity: pressed || authLoading ? 0.85 : 1,
                                },
                            ]}
                        >
                            <View style={styles.googleIconBox}>
                                {authLoading ? (
                                    <ActivityIndicator size="small" color={colors.accentText} />
                                ) : (
                                    <GoogleMark />
                                )}
                            </View>
                            <Text style={[styles.googleButtonText, { color: colors.accentText }]}>
                                {authLoading ? 'Signing in...' : 'Sign in with Google'}
                            </Text>
                        </Pressable>
                    </View>

                    {renderResourcesSection()}
                </ScrollView>

                <Header title="Profile" />
            </View>
        );
    }

    const email = profile?.email || user.email || '';
    const avatarUrl = profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture;
    const name = profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || 'DIU Student';
    const initial = (name.trim().charAt(0) || email.charAt(0) || '?').toUpperCase();
    const roleLabel = profile?.role === 'admin' ? 'Admin' : 'Student';
    const points = profile?.points ?? 0;

    const createdAt = user?.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
          })
        : 'Unknown';

    const lastSignIn = user?.last_sign_in_at
        ? new Date(user.last_sign_in_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : 'Unknown';

    const accountSpecs = [
        {
            label: 'Upload Access',
            value: canUpload ? 'Enabled (@diu.edu.bd)' : 'Read-only',
            accent: canUpload,
        },
        {
            label: 'Member Since',
            value: createdAt,
            accent: false,
        },
        {
            label: 'Last Sign In',
            value: lastSignIn,
            accent: false,
        },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingTop: headerHeight + 16, paddingBottom: tabBarHeight + 24 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                {/* Identity Hero Card */}
                <View
                    style={[
                        styles.heroCard,
                        { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                >
                    <View style={styles.heroTopRow}>
                        {avatarUrl ? (
                            <Image
                                source={{ uri: avatarUrl }}
                                style={[styles.avatarImage, { borderColor: colors.border }]}
                            />
                        ) : (
                            <View style={styles.avatarFallback}>
                                <Text style={styles.avatarFallbackText}>{initial}</Text>
                            </View>
                        )}

                        <View style={styles.heroInfo}>
                            <Text style={[styles.nameText, { color: colors.textPrimary }]} numberOfLines={2}>
                                {name}
                            </Text>
                            <Text style={[styles.emailText, { color: colors.textSecondary }]} numberOfLines={1}>
                                {email}
                            </Text>

                            <View style={styles.badgesRow}>
                                <View
                                    style={[
                                        styles.statusBadge,
                                        canUpload
                                            ? {
                                                  borderColor: '#3ecf8e',
                                                  backgroundColor: 'rgba(62, 207, 142, 0.12)',
                                              }
                                            : {
                                                  borderColor: colors.pillBorder,
                                                  backgroundColor: colors.background,
                                              },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.statusDot,
                                            { backgroundColor: canUpload ? '#3ecf8e' : colors.textMuted },
                                        ]}
                                    />
                                    <Text
                                        style={[
                                            styles.statusBadgeText,
                                            { color: canUpload ? colors.activeIcon : colors.textSecondary },
                                        ]}
                                    >
                                        {canUpload ? 'DIU VERIFIED' : 'READ ONLY'}
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.statusBadge,
                                        { borderColor: colors.pillBorder, backgroundColor: colors.background },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.statusBadgeText,
                                            {
                                                color:
                                                    roleLabel === 'Admin'
                                                        ? colors.destructive
                                                        : colors.textSecondary,
                                            },
                                        ]}
                                    >
                                        {roleLabel.toUpperCase()}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.statsStrip, { borderTopColor: colors.border }]}>
                        <View style={styles.statCell}>
                            <Text style={[styles.statValue, { color: colors.textPrimary }]}>
                                {points}
                            </Text>
                            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                                CONTRIBUTION PTS
                            </Text>
                        </View>

                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

                        <View style={styles.statCell}>
                            <Text style={[styles.statValue, { color: colors.activeIcon }]}>
                                {roleLabel}
                            </Text>
                            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                                ACCOUNT ROLE
                            </Text>
                        </View>
                    </View>
                </View>

                {isNonDiuUser ? (
                    <View
                        style={[
                            styles.noticeCard,
                            { backgroundColor: colors.card, borderColor: colors.border },
                        ]}
                    >
                        <IconInfoCircle size={18} color={colors.activeIcon} />
                        <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                            Browsing is open to everyone. Uploading requires a @diu.edu.bd account.
                        </Text>
                    </View>
                ) : null}

                {/* Workspace Navigation */}
                <View style={styles.sectionBlock}>
                    <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>WORKSPACE</Text>
                    <View
                        style={[
                            styles.groupCard,
                            { backgroundColor: colors.card, borderColor: colors.border },
                        ]}
                    >
                        <MenuRow
                            icon={IconFileText}
                            title="View My Notes"
                            subtitle="Manage or delete your uploaded notes"
                            onPress={() => router.push('/MyNotes')}
                            colors={colors}
                        />
                        <MenuRow
                            icon={IconTrophy}
                            title="Leaderboard"
                            subtitle="Monthly & all-time contributor ranks"
                            onPress={() => router.push('/(tabs)/leaderboard')}
                            colors={colors}
                            isLast={true}
                        />
                    </View>
                </View>

                {/* Account Specifications */}
                <View style={styles.sectionBlock}>
                    <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>ACCOUNT DETAILS</Text>
                    <View
                        style={[
                            styles.groupCard,
                            { backgroundColor: colors.card, borderColor: colors.border },
                        ]}
                    >
                        {accountSpecs.map((spec, idx) => (
                            <View
                                key={spec.label}
                                style={[
                                    styles.specRow,
                                    idx < accountSpecs.length - 1 && {
                                        borderBottomWidth: 1,
                                        borderBottomColor: colors.border,
                                    },
                                ]}
                            >
                                <Text style={[styles.specLabel, { color: colors.textSecondary }]}>
                                    {spec.label}
                                </Text>
                                <Text
                                    style={[
                                        styles.specValue,
                                        { color: spec.accent ? colors.activeIcon : colors.textPrimary },
                                    ]}
                                    numberOfLines={1}
                                >
                                    {spec.value}
                                </Text>
                            </View>
                        ))}
                    </View>
                </View>

                {renderResourcesSection()}

                {/* Sign Out */}
                <Pressable
                    onPress={() => setLogoutModalVisible(true)}
                    style={({ pressed }) => [
                        styles.signOutButton,
                        {
                            backgroundColor: pressed ? colors.cardPressed : colors.card,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <IconLogout size={17} color={colors.destructive} />
                    <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign out</Text>
                </Pressable>
            </ScrollView>

            <Header title="Profile" />

            <Modal
                transparent={true}
                visible={logoutModalVisible}
                animationType="fade"
                onRequestClose={() => setLogoutModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalContent,
                            { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
                        ]}
                    >
                        <View
                            style={[
                                styles.modalIconWrap,
                                { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 },
                            ]}
                        >
                            <IconLogout size={26} color={colors.destructive} />
                        </View>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Sign out?</Text>
                        <Text style={[styles.modalText, { color: colors.textSecondary }]}>
                            You can still browse and download notes while signed out.
                        </Text>
                        <View style={styles.modalActions}>
                            <Pressable
                                style={[
                                    styles.modalButton,
                                    { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
                                ]}
                                onPress={() => setLogoutModalVisible(false)}
                            >
                                <Text style={[styles.modalButtonText, { color: colors.textPrimary }]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style={[styles.modalButton, { backgroundColor: colors.accent }]}
                                onPress={confirmLogout}
                            >
                                <Text style={[styles.modalButtonText, { color: colors.accentText }]}>
                                    Sign out
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        flexGrow: 1,
    },
    loggedOutCard: {
        borderRadius: 6,
        borderWidth: 1,
        padding: 24,
        alignItems: 'center',
        marginBottom: 6,
    },
    loggedOutIcon: {
        width: 56,
        height: 56,
        borderRadius: 6,
        backgroundColor: 'rgba(62, 207, 142, 0.14)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    loggedOutTitle: {
        fontSize: 20,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
        marginBottom: 8,
        textAlign: 'center',
    },
    loggedOutDesc: {
        fontSize: 13,
        fontFamily: 'SpaceGrotesk-Regular',
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 20,
    },
    googleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        width: '100%',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 6,
    },
    googleIconBox: {
        width: 26,
        height: 26,
        borderRadius: 4,
        backgroundColor: '#ffffff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    googleButtonText: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    heroCard: {
        borderRadius: 6,
        borderWidth: 1,
        overflow: 'hidden',
        marginBottom: 12,
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        gap: 14,
    },
    avatarImage: {
        width: 60,
        height: 60,
        borderRadius: 6,
        borderWidth: 1,
    },
    avatarFallback: {
        width: 60,
        height: 60,
        borderRadius: 6,
        backgroundColor: 'rgba(62, 207, 142, 0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarFallbackText: {
        fontSize: 22,
        fontFamily: 'SpaceGrotesk-Bold',
        color: '#3ecf8e',
    },
    heroInfo: {
        flex: 1,
        minWidth: 0,
    },
    nameText: {
        fontSize: 18,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
        lineHeight: 23,
    },
    emailText: {
        fontSize: 12,
        fontFamily: MONO_FONT,
        marginTop: 2,
        marginBottom: 8,
    },
    badgesRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
        borderWidth: 1,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusBadgeText: {
        fontSize: 10,
        fontFamily: MONO_FONT,
        fontWeight: '600',
    },
    statsStrip: {
        flexDirection: 'row',
        borderTopWidth: 1,
    },
    statCell: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statDivider: {
        width: 1,
        height: '100%',
    },
    statValue: {
        fontSize: 18,
        fontFamily: MONO_FONT,
        fontWeight: '700',
    },
    statLabel: {
        fontSize: 10,
        fontFamily: MONO_FONT,
        letterSpacing: 0.6,
        marginTop: 3,
    },
    noticeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 6,
        borderWidth: 1,
        marginBottom: 4,
    },
    noticeText: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'SpaceGrotesk-Regular',
        lineHeight: 18,
    },
    sectionBlock: {
        marginTop: 18,
    },
    sectionLabel: {
        fontSize: 11,
        fontFamily: MONO_FONT,
        fontWeight: '600',
        letterSpacing: 0.8,
        marginBottom: 8,
        marginLeft: 2,
    },
    groupCard: {
        borderRadius: 6,
        borderWidth: 1,
        overflow: 'hidden',
    },
    menuRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 12,
    },
    menuIconWrap: {
        width: 34,
        height: 34,
        borderRadius: 6,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    menuTextWrap: {
        flex: 1,
        minWidth: 0,
    },
    menuTitle: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    menuSubtitle: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Regular',
        marginTop: 1,
    },
    specRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 13,
        gap: 12,
    },
    specLabel: {
        fontSize: 13,
        fontFamily: 'SpaceGrotesk-Regular',
    },
    specValue: {
        fontSize: 12,
        fontFamily: MONO_FONT,
        fontWeight: '600',
        flexShrink: 1,
        textAlign: 'right',
    },
    signOutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 13,
        borderRadius: 6,
        borderWidth: 1,
        marginTop: 20,
    },
    signOutText: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        width: '100%',
        borderRadius: 6,
        padding: 24,
        alignItems: 'center',
    },
    modalIconWrap: {
        width: 52,
        height: 52,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 18,
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
        marginBottom: 8,
        textAlign: 'center',
    },
    modalText: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 22,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
    },
    modalButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalButtonText: {
        fontFamily: 'SpaceGrotesk-Bold',
        fontWeight: '600',
        fontSize: 14,
    },
});
