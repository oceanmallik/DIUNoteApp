import {
    IconArrowLeft,
    IconCalendarStats,
    IconClock,
    IconInfoCircle,
    IconLogout,
    IconPlus,
    IconShieldLock,
    IconTrophy,
    IconUser,
} from '@tabler/icons-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';

export default function ProfilePage() {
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
    const { colors, activeTheme } = useAppTheme();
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

    if (!user) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <LinearGradient
                    colors={
                        activeTheme === 'dark'
                            ? [colors.accent + '25', 'transparent']
                            : [colors.accent + '15', 'transparent']
                    }
                    style={StyleSheet.absoluteFillObject}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 0.4 }}
                />
                <View style={styles.header}>
                    <Pressable onPress={() => router.back()} style={styles.backButton}>
                        <IconArrowLeft size={24} color={colors.textPrimary} />
                    </Pressable>
                    <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Profile</Text>
                    <View style={{ width: 24 }} />
                </View>

                <View style={styles.loggedOutContent}>
                    <View
                        style={[
                            styles.loggedOutCard,
                            {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                                shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.loggedOutIcon,
                                { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF' },
                            ]}
                        >
                            <IconUser size={34} color={colors.accent} />
                        </View>
                        <Text style={[styles.loggedOutTitle, { color: colors.textPrimary }]}>
                            Sign in to DIU Notes
                        </Text>
                        <Text style={[styles.loggedOutDesc, { color: colors.textSecondary }]}>
                            Browsing and downloading notes is open to everyone. Sign in with your Google account to
                            upvote notes, or use your @diu.edu.bd email to upload PDFs and code.
                        </Text>

                        <Pressable
                            onPress={handleGoogleSignIn}
                            disabled={authLoading}
                            style={({ pressed }) => [
                                styles.googleButton,
                                {
                                    backgroundColor: colors.background,
                                    borderColor: colors.border,
                                    opacity: pressed || authLoading ? 0.75 : 1,
                                },
                            ]}
                        >
                            {authLoading ? (
                                <ActivityIndicator size="small" color={colors.accent} />
                            ) : (
                                <Svg width={20} height={20} viewBox="0 0 24 24">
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
                            )}
                            <Text style={[styles.googleButtonText, { color: colors.textPrimary }]}>
                                {authLoading ? 'Signing in...' : 'Sign in with Google'}
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        );
    }

    const email = profile?.email || user.email || '';
    const avatarUrl = profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture;
    const initial = email.charAt(0)?.toUpperCase() || '?';
    const name = profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || 'DIU Student';
    const roleLabel = profile?.role === 'admin' ? 'Admin' : 'Student';
    const points = profile?.points ?? 0;

    const createdAt = user?.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
          })
        : 'Unknown';

    const lastSignIn = user?.last_sign_in_at
        ? new Date(user.last_sign_in_at).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : 'Unknown';

    const renderAvatar = () => {
        const inner = avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={[styles.avatarImage, { marginRight: 0 }]} />
        ) : (
            <View
                style={[
                    styles.avatarCircle,
                    { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF', marginRight: 0 },
                ]}
            >
                <Text style={[styles.avatarText, { color: colors.accent }]}>{initial}</Text>
            </View>
        );

        return (
            <View
                style={{
                    width: 65,
                    height: 65,
                    borderRadius: 32.5,
                    overflow: 'hidden',
                    marginRight: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <View style={{ position: 'absolute', top: 0, left: 0, width: 33, height: 33, backgroundColor: '#EA4335' }} />
                <View style={{ position: 'absolute', top: 0, right: 0, width: 33, height: 33, backgroundColor: '#4285F4' }} />
                <View style={{ position: 'absolute', bottom: 0, left: 0, width: 33, height: 33, backgroundColor: '#FBBC05' }} />
                <View style={{ position: 'absolute', bottom: 0, right: 0, width: 33, height: 33, backgroundColor: '#34A853' }} />
                {inner}
            </View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <LinearGradient
                colors={
                    activeTheme === 'dark'
                        ? [colors.accent + '25', 'transparent']
                        : [colors.accent + '15', 'transparent']
                }
                style={StyleSheet.absoluteFillObject}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 0.4 }}
            />
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backButton}>
                    <IconArrowLeft size={24} color={colors.textPrimary} />
                </Pressable>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Profile</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <View
                    style={[
                        styles.profileCard,
                        {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05,
                        },
                    ]}
                >
                    {renderAvatar()}

                    <View style={styles.infoContainer}>
                        <Text style={[styles.nameText, { color: colors.textPrimary }]} numberOfLines={2}>
                            {name}
                        </Text>
                        <Text style={[styles.emailText, { color: colors.textSecondary }]} numberOfLines={1}>
                            {email}
                        </Text>

                        <View style={styles.badgesRow}>
                            <View
                                style={[
                                    styles.typeBadge,
                                    {
                                        backgroundColor:
                                            roleLabel === 'Admin'
                                                ? 'rgba(255, 68, 68, 0.12)'
                                                : colors.accent + '20',
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.typeText,
                                        { color: roleLabel === 'Admin' ? '#FF4444' : colors.accent },
                                    ]}
                                >
                                    {roleLabel}
                                </Text>
                            </View>

                            <View style={[styles.typeBadge, { backgroundColor: '#FFA00020' }]}>
                                <IconTrophy size={13} color="#FFA000" />
                                <Text style={[styles.typeText, { color: '#FFA000' }]}>{points} pts</Text>
                            </View>
                        </View>
                    </View>
                </View>

                {isNonDiuUser && (
                    <View
                        style={[
                            styles.noticeCard,
                            { backgroundColor: colors.card, borderColor: colors.accent },
                        ]}
                    >
                        <IconInfoCircle size={20} color={colors.accent} />
                        <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                            Browsing and downloading are open to everyone. Uploading notes requires a @diu.edu.bd
                            Google account.
                        </Text>
                    </View>
                )}

                <View style={styles.detailsContainer}>
                    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Account Details</Text>

                    <View
                        style={[
                            styles.detailsGroup,
                            {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                                shadowOpacity: activeTheme === 'dark' ? 0.2 : 0.04,
                            },
                        ]}
                    >
                        <View style={[styles.detailRowGrouped, { borderBottomColor: colors.border }]}>
                            <View
                                style={[
                                    styles.detailIconWrap,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(255,255,255,0.05)'
                                                : 'rgba(0,0,0,0.03)',
                                    },
                                ]}
                            >
                                <IconShieldLock size={20} color={colors.accent} />
                            </View>
                            <View style={styles.detailTextContainer}>
                                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Role</Text>
                                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                                    {roleLabel}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.detailRowGrouped, { borderBottomColor: colors.border }]}>
                            <View
                                style={[
                                    styles.detailIconWrap,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(255,255,255,0.05)'
                                                : 'rgba(0,0,0,0.03)',
                                    },
                                ]}
                            >
                                <IconTrophy size={20} color="#FFA000" />
                            </View>
                            <View style={styles.detailTextContainer}>
                                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                                    Contribution Points
                                </Text>
                                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                                    {points}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.detailRowGrouped, { borderBottomColor: colors.border }]}>
                            <View
                                style={[
                                    styles.detailIconWrap,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(255,255,255,0.05)'
                                                : 'rgba(0,0,0,0.03)',
                                    },
                                ]}
                            >
                                <IconCalendarStats size={20} color={colors.accent} />
                            </View>
                            <View style={styles.detailTextContainer}>
                                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                                    Member Since
                                </Text>
                                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                                    {createdAt}
                                </Text>
                            </View>
                        </View>

                        <View style={[styles.detailRowGrouped, { borderBottomWidth: 0 }]}>
                            <View
                                style={[
                                    styles.detailIconWrap,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(255,255,255,0.05)'
                                                : 'rgba(0,0,0,0.03)',
                                    },
                                ]}
                            >
                                <IconClock size={20} color={colors.accent} />
                            </View>
                            <View style={styles.detailTextContainer}>
                                <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>
                                    Last Sign In
                                </Text>
                                <Text style={[styles.detailValue, { color: colors.textPrimary }]}>
                                    {lastSignIn}
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>

                <View style={styles.actionsContainer}>
                    {canUpload && (
                        <Pressable
                            onPress={() => router.push('/Submit')}
                            style={({ pressed }) => [
                                styles.actionButton,
                                {
                                    backgroundColor: colors.accent,
                                    borderColor: colors.accent,
                                    marginBottom: 12,
                                    opacity: pressed ? 0.85 : 1,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.iconWrap,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(2, 9, 12, 0.2)'
                                                : 'rgba(255, 255, 255, 0.2)',
                                    },
                                ]}
                            >
                                <IconPlus size={20} color={activeTheme === 'dark' ? '#02090C' : '#FFFFFF'} />
                            </View>
                            <Text
                                style={[
                                    styles.actionText,
                                    { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                                ]}
                            >
                                + Upload Note or Code
                            </Text>
                        </Pressable>
                    )}

                    <Pressable
                        onPress={() => setLogoutModalVisible(true)}
                        style={({ pressed }) => [
                            styles.actionButton,
                            { backgroundColor: colors.card, borderColor: colors.border },
                            pressed && {
                                backgroundColor:
                                    activeTheme === 'dark'
                                        ? 'rgba(255, 255, 255, 0.1)'
                                        : 'rgba(0, 0, 0, 0.05)',
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.iconWrap,
                                {
                                    backgroundColor:
                                        activeTheme === 'dark' ? 'rgba(255,255,255,0.1)' : '#F2F2F7',
                                },
                            ]}
                        >
                            <IconLogout size={20} color={colors.destructive} />
                        </View>
                        <Text style={[styles.actionText, { color: colors.destructive }]}>Sign out</Text>
                    </Pressable>
                </View>
            </ScrollView>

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
                            { backgroundColor: colors.card, shadowOpacity: activeTheme === 'dark' ? 0.5 : 0.2 },
                        ]}
                    >
                        <View
                            style={[
                                styles.modalIconWrap,
                                {
                                    backgroundColor:
                                        activeTheme === 'dark'
                                            ? 'rgba(255,255,255,0.05)'
                                            : 'rgba(0,0,0,0.03)',
                                },
                            ]}
                        >
                            <IconLogout size={32} color={colors.accent} />
                        </View>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Sign out?</Text>
                        <Text style={[styles.modalText, { color: colors.textSecondary }]}>
                            You can still browse and download notes while signed out.
                        </Text>
                        <View style={styles.modalActions}>
                            <Pressable
                                style={[
                                    styles.modalButton,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark'
                                                ? 'rgba(255,255,255,0.05)'
                                                : 'rgba(0,0,0,0.05)',
                                    },
                                ]}
                                onPress={() => setLogoutModalVisible(false)}
                            >
                                <Text style={[styles.modalButtonText, { color: colors.textPrimary }]}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                style={[styles.modalButton, { backgroundColor: colors.accent }]}
                                onPress={confirmLogout}
                            >
                                <Text
                                    style={[
                                        styles.modalButtonTextDestructive,
                                        { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                                    ]}
                                >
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
    },
    backButton: {
        padding: 8,
        marginLeft: -8,
    },
    headerTitle: {
        fontSize: 20,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    loggedOutContent: {
        flex: 1,
        justifyContent: 'center',
        padding: 20,
        paddingBottom: 60,
    },
    loggedOutCard: {
        borderRadius: 24,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowRadius: 24,
        elevation: 4,
    },
    loggedOutIcon: {
        width: 68,
        height: 68,
        borderRadius: 34,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    loggedOutTitle: {
        fontSize: 22,
        fontFamily: 'SpaceGrotesk-Bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    loggedOutDesc: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Regular',
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 24,
    },
    googleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        width: '100%',
        paddingVertical: 14,
        paddingHorizontal: 20,
        borderRadius: 16,
        borderWidth: 1,
    },
    googleButtonText: {
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    content: {
        padding: 16,
        paddingBottom: 40,
    },
    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowRadius: 24,
        elevation: 4,
        marginBottom: 16,
    },
    noticeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        marginBottom: 20,
    },
    noticeText: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'SpaceGrotesk-Regular',
        lineHeight: 18,
    },
    avatarImage: {
        width: 60,
        height: 60,
        borderRadius: 30,
        marginRight: 16,
    },
    avatarCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    avatarText: {
        fontSize: 24,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    infoContainer: {
        flex: 1,
        alignItems: 'flex-start',
    },
    nameText: {
        fontSize: 18,
        fontFamily: 'SpaceGrotesk-Bold',
        marginBottom: 2,
    },
    emailText: {
        fontSize: 13,
        marginBottom: 8,
    },
    badgesRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
    },
    typeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 16,
    },
    typeText: {
        fontSize: 12,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    detailsContainer: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontFamily: 'SpaceGrotesk-Bold',
        marginBottom: 12,
        marginLeft: 4,
    },
    detailsGroup: {
        borderRadius: 16,
        borderWidth: StyleSheet.hairlineWidth,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowRadius: 12,
        elevation: 2,
    },
    detailRowGrouped: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    detailIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    detailTextContainer: {
        flex: 1,
    },
    detailLabel: {
        fontSize: 13,
        marginBottom: 4,
    },
    detailValue: {
        fontSize: 16,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    actionsContainer: {
        marginTop: 4,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
    },
    iconWrap: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    actionText: {
        fontSize: 16,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        width: '100%',
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowRadius: 20,
        elevation: 10,
    },
    modalIconWrap: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: 'SpaceGrotesk-Bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    modalText: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 24,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    modalButton: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalButtonText: {
        fontFamily: 'SpaceGrotesk-Bold',
        fontSize: 15,
    },
    modalButtonTextDestructive: {
        fontFamily: 'SpaceGrotesk-Bold',
        fontSize: 15,
    },
});
