import appLogo from "@/assets/images/android-icon-foreground.png";

import {
  IconArrowRight,
  IconBook,
  IconClock,
  IconDownload,
  IconFileCode,
  IconFileText,
  IconHeart,
  IconLogout,
  IconMoon,
  IconPin,
  IconPinFilled,
  IconSearch,
  IconSun,
  IconTrophy,
  IconUser,
  IconX,
} from '@tabler/icons-react-native';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import SpInAppUpdates, { IAUUpdateKind } from 'sp-react-native-in-app-updates';
import FocusTimer from '../../appDesign/focusTimer.js';
import { TopBarPattern } from '../../appDesign/headerPattern';
import { Tree } from '../../appDesign/texts.js';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
  buildR2Url,
  fetchUserPinnedNotes,
  incrementDownloads,
  isCodeFileType,
  togglePinNote,
} from '../../services/notesService';

const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const GoogleLogo = () => (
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

const App = () => {
  const { user, session, profile, authLoading, signInWithGoogle, signOut } = useAuth();
  const tabBarHeight = 100;
  const { activeTheme, toggleTheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const avatarScale = useRef(new Animated.Value(1)).current;
  const themeScale = useRef(new Animated.Value(1)).current;
  const themeSpin = useRef(new Animated.Value(0)).current;

  const [pinnedNotes, setPinnedNotes] = useState([]);
  const [loadingPinned, setLoadingPinned] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isTimerOpen, setIsTimerOpen] = useState(false);
  const [loginModalVisible, setLoginModalVisible] = useState(false);

  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateOptions, setUpdateOptions] = useState(null);

  useEffect(() => {
    try {
      const inAppUpdates = new SpInAppUpdates(false);
      inAppUpdates
        .checkNeedsUpdate()
        .then((result) => {
          if (result.shouldUpdate) {
            setUpdateAvailable(true);
            if (Platform.OS === 'android') {
              setUpdateOptions({
                updateType: IAUUpdateKind.FLEXIBLE,
              });
            }
          }
        })
        .catch((err) => console.log('Error checking updates:', err));
    } catch (err) {
      console.log('Update check error:', err);
    }
  }, []);

  const handleUpdate = () => {
    try {
      const inAppUpdates = new SpInAppUpdates(false);
      if (updateOptions) {
        inAppUpdates.startUpdate(updateOptions);
      }
    } catch (e) {
      console.log('Update start error:', e);
    }
    setUpdateAvailable(false);
  };

  const loadPinned = useCallback(
    async (isRefresh = false) => {
      const uid = session?.user?.id;
      if (!uid) {
        setPinnedNotes([]);
        setLoadingPinned(false);
        if (isRefresh) setRefreshing(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      try {
        const rows = await fetchUserPinnedNotes(uid);
        setPinnedNotes(rows);
      } catch (err) {
        console.error('Failed to fetch pinned notes:', err);
      } finally {
        setLoadingPinned(false);
        if (isRefresh) setRefreshing(false);
      }
    },
    [session?.user?.id]
  );

  const handleUnpin = async (item) => {
    const uid = session?.user?.id;
    if (!uid) return;
    const previous = pinnedNotes;
    setPinnedNotes((prev) => prev.filter((n) => n.id !== item.id));
    try {
      await togglePinNote(uid, item.id, true);
    } catch (err) {
      setPinnedNotes(previous);
      Alert.alert('Unpin Failed', err?.message || 'Could not unpin note.');
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadPinned(false);
    }, [loadPinned])
  );

  const handleOpenPinned = (item) => {
    const fileType = (item.file_type || 'pdf').toLowerCase();
    const subjectLabel = item.subject || item.course_code || 'Notes';

    if (isCodeFileType(fileType)) {
      incrementDownloads(item.id);
      router.push({
        pathname: '/CodeViewer',
        params: {
          id: item.id,
          title: item.title,
          subject: subjectLabel,
        },
      });
      return;
    }

    const pdfUrl = buildR2Url(item.r2_key);
    if (!pdfUrl) return;
    router.push({
      pathname: '/Viewer',
      params: {
        url: pdfUrl,
        title: item.title,
        subject: subjectLabel,
        submissionId: item.id,
      },
    });
  };

  const handleGoogleSignIn = async () => {
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        setLoginModalVisible(false);
      }
    } catch (err) {
      Alert.alert('Sign In Failed', err?.message || 'Could not sign in with Google.');
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await signOut();
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        setLoginModalVisible(false);
      }
    } catch (err) {
      Alert.alert('Account Switch Failed', err?.message || 'Could not switch Google account.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setLoginModalVisible(false);
    } catch (err) {
      Alert.alert('Sign Out Failed', err?.message || 'Could not sign out.');
    }
  };

  const handleToggleTheme = () => {
    toggleTheme();
    themeSpin.setValue(0);
    Animated.spring(themeSpin, {
      toValue: 1,
      friction: 6,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  const spin = themeSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['-180deg', '0deg'],
  });

  const effectiveEmail = profile?.email || user?.email;
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const initial = effectiveEmail?.charAt(0)?.toUpperCase() ?? '?';

  const renderAvatarInner = () => {
    if (avatarUrl) {
      return <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />;
    }
    return (
      <View style={[styles.avatarCircle, { backgroundColor: colors.background }]}>
        <Text style={[styles.avatarText, { color: colors.activeIcon }]}>{initial}</Text>
      </View>
    );
  };

  const renderAvatar = () => {
    if (!user) {
      return (
        <View style={[styles.avatarCircle, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
          <IconUser size={18} color={colors.textPrimary} />
        </View>
      );
    }

    return (
      <View style={{ borderRadius: 6, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
        {renderAvatarInner()}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.bg}>
        <View style={{ flex: 1 }}>
          {/* Top header */}
          <View
            style={[
              styles.topBar,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
                marginTop: insets.top + 10,
              },
            ]}
          >
            <TopBarPattern />
            <View style={[styles.logoWrapper, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
              <Image source={appLogo} style={styles.logo} />
            </View>

            <View style={styles.titleWrap}>
              <Text style={[styles.titleText, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
                DIU <Text style={{ color: colors.activeIcon }}>Notes</Text>
              </Text>
              <Tree
                title="Your Ultimate Study Buddy"
                style={{
                  textAlign: 'left',
                  fontSize: 10,
                  marginVertical: 2,
                  marginHorizontal: 0,
                  color: colors.textSecondary,
                }}
                numberOfLines={1}
                adjustsFontSizeToFit
              />
            </View>

            {/* Theme Toggle */}
            <AnimatedPressable
              onPress={handleToggleTheme}
              onPressIn={() => Animated.spring(themeScale, { toValue: 0.8, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(themeScale, { toValue: 1, useNativeDriver: true }).start()}
              style={[
                styles.themeButton,
                {
                  transform: [{ scale: themeScale }],
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                {activeTheme === 'dark' ? (
                  <IconSun size={18} color={colors.textPrimary} strokeWidth={2} />
                ) : (
                  <IconMoon size={18} color={colors.textPrimary} strokeWidth={2} />
                )}
              </Animated.View>
            </AnimatedPressable>

            {/* Account control */}
            <AnimatedPressable
              onPress={() => setLoginModalVisible(true)}
              onPressIn={() => Animated.spring(avatarScale, { toValue: 0.9, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(avatarScale, { toValue: 1, useNativeDriver: true }).start()}
              style={[
                styles.avatarButton,
                {
                  transform: [{ scale: avatarScale }],
                  backgroundColor: 'transparent',
                },
              ]}
            >
              {renderAvatar()}
            </AnimatedPressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 6, paddingBottom: tabBarHeight + 25 }}
            style={{ flex: 1 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadPinned(true)}
                tintColor={colors.accent}
                colors={[colors.accent]}
                progressBackgroundColor={colors.card}
              />
            }
          >
            {/* Pinned Notes Section */}
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeaderRow}>
                <IconPin size={16} color={colors.activeIcon} />
                <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Pinned Notes</Text>
              </View>

              {!session?.user?.id ? (
                <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.emptyText, { color: colors.textSecondary, textAlign: 'center' }]}>
                    Sign in to pin notes for quick access
                  </Text>
                  <Pressable
                    onPress={() => router.push('/profile')}
                    style={({ pressed }) => [
                      styles.signInButton,
                      { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
                    ]}
                  >
                    <Text style={[styles.signInButtonText, { color: colors.accentText }]}>Sign in</Text>
                  </Pressable>
                </View>
              ) : loadingPinned && !refreshing ? (
                <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <ActivityIndicator size="small" color={colors.activeIcon} />
                </View>
              ) : pinnedNotes.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No pinned notes yet</Text>
                </View>
              ) : (
                <View style={styles.pinnedList}>
                  {pinnedNotes.map((item) => {
                    const fileType = (item.file_type || 'pdf').toLowerCase();
                    const isCode = isCodeFileType(fileType);
                    const fileBadge = fileType.toUpperCase();
                    const authorName = item.profiles?.full_name;
                    const subtitleParts = [item.course_code, item.subject, item.exam_type, authorName].filter(Boolean);

                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => handleOpenPinned(item)}
                        style={({ pressed }) => [
                          styles.pinnedCard,
                          {
                            backgroundColor: pressed ? colors.cardPressed : colors.card,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.pinnedIconWrap,
                            { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 },
                          ]}
                        >
                          {isCode ? (
                            <IconFileCode size={18} color={colors.activeIcon} />
                          ) : (
                            <IconFileText size={18} color={colors.activeIcon} />
                          )}
                        </View>

                        <View style={styles.pinnedInfo}>
                          <Text style={[styles.pinnedTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                          {subtitleParts.length > 0 && (
                            <Text style={[styles.pinnedMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                              {subtitleParts.join(' • ')}
                            </Text>
                          )}
                        </View>

                        <View style={[styles.fileTypeBadge, { borderColor: colors.pillBorder }]}>
                          <Text style={[styles.fileTypeText, { color: colors.textSecondary }]}>{fileBadge}</Text>
                        </View>

                        <Pressable
                          onPress={() => handleUnpin(item)}
                          hitSlop={6}
                          style={({ pressed }) => [
                            styles.unpinButton,
                            {
                              backgroundColor: pressed ? colors.cardPressed : colors.background,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <IconPinFilled size={15} color={colors.activeIcon} />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Quick Actions */}
            <View style={styles.quickActionsGrid}>
              {[
                {
                  key: 'explore',
                  label: 'Explore Notes',
                  Icon: IconBook,
                  active: false,
                  primary: true,
                  fullWidth: true,
                  onPress: () => router.push('/(tabs)/notes'),
                },
                {
                  key: 'timer',
                  label: 'Timer',
                  Icon: IconClock,
                  active: isTimerOpen,
                  primary: false,
                  fullWidth: false,
                  onPress: () => setIsTimerOpen((prev) => !prev),
                },
                {
                  key: 'leaderboard',
                  label: 'Leaderboard',
                  Icon: IconTrophy,
                  active: false,
                  primary: false,
                  fullWidth: false,
                  onPress: () => router.push('/(tabs)/leaderboard'),
                },
                {
                  key: 'support',
                  label: 'Support Us',
                  Icon: IconHeart,
                  active: false,
                  primary: false,
                  fullWidth: false,
                  onPress: () => router.push('/Support'),
                },
                {
                  key: 'search',
                  label: 'Search',
                  Icon: IconSearch,
                  active: false,
                  primary: false,
                  fullWidth: false,
                  onPress: () => router.push('/(pages)/Search'),
                },
              ].map(({ key, label, Icon, active, primary, fullWidth, onPress }) => (
                <Pressable
                  key={key}
                  onPress={onPress}
                  style={({ pressed }) => [
                    styles.quickActionButton,
                    fullWidth && styles.quickActionFullWidth,
                    primary && styles.quickActionPrimary,
                    {
                      backgroundColor: primary
                        ? colors.accent
                        : active
                        ? 'rgba(62, 207, 142, 0.14)'
                        : pressed
                        ? colors.cardPressed
                        : colors.card,
                      borderColor: primary || active ? colors.accent : colors.border,
                      opacity: primary && pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Icon
                    size={primary ? 18 : 17}
                    color={primary ? colors.accentText : active ? colors.accent : colors.activeIcon}
                  />
                  <Text
                    style={[
                      styles.quickActionText,
                      primary && styles.quickActionPrimaryText,
                      {
                        color: primary
                          ? colors.accentText
                          : active
                          ? colors.accent
                          : colors.textPrimary,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                  {primary ? <IconArrowRight size={16} color={colors.accentText} /> : null}
                </Pressable>
              ))}
            </View>

            {/* Collapsible Timer Section */}
            {isTimerOpen ? (
              <FocusTimer onClose={() => setIsTimerOpen(false)} />
            ) : null}
          </ScrollView>
        </View>

        <Modal visible={updateAvailable} transparent={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 }]}>
              <View style={[styles.iconWrapper, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]}>
                <IconDownload size={28} color={colors.activeIcon} />
              </View>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Update Available!</Text>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                A new version of DIU Notes is available. Update now to get the latest features and improvements.
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  style={[styles.modalButton, styles.modalButtonSecondary, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => setUpdateAvailable(false)}
                >
                  <Text style={[styles.modalButtonText, { color: colors.textPrimary }]}>Later</Text>
                </Pressable>

                <Pressable style={[styles.modalButton, { backgroundColor: colors.accent }]} onPress={handleUpdate}>
                  <Text style={[styles.modalButtonText, { color: colors.accentText }]}>Update Now</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <Modal
          visible={loginModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setLoginModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.loginModalContent,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <View style={styles.loginModalHeader}>
                <Text style={[styles.loginModalTitle, { color: colors.textPrimary }]}>
                  {user ? 'Account & Logins' : 'Available Logins'}
                </Text>
                <Pressable
                  onPress={() => setLoginModalVisible(false)}
                  hitSlop={8}
                  style={[
                    styles.closeIconBtn,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <IconX size={16} color={colors.textSecondary} />
                </Pressable>
              </View>

              {user ? (
                <View style={styles.loginSection}>
                  <View
                    style={[
                      styles.signedInBanner,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    {renderAvatar()}
                    <View style={styles.signedInTextWrap}>
                      <Text style={[styles.signedInName, { color: colors.textPrimary }]} numberOfLines={1}>
                        {profile?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || 'DIU Student'}
                      </Text>
                      <Text style={[styles.signedInEmail, { color: colors.textSecondary }]} numberOfLines={1}>
                        {effectiveEmail}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={handleSwitchAccount}
                    disabled={authLoading}
                    style={({ pressed }) => [
                      styles.googleOptionButton,
                      {
                        backgroundColor: colors.accent,
                        opacity: authLoading || pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.googleLogoBox, { backgroundColor: '#ffffff' }]}>
                      {authLoading ? (
                        <ActivityIndicator size="small" color={colors.accentText} />
                      ) : (
                        <GoogleLogo />
                      )}
                    </View>
                    <View style={styles.googleOptionTextWrap}>
                      <Text style={[styles.googleOptionTitle, { color: colors.accentText }]}>
                        {authLoading ? 'Switching...' : 'Switch Google Account'}
                      </Text>
                      <Text style={[styles.googleOptionHint, { color: colors.accentText, opacity: 0.75 }]}>
                        Choose from available Google logins
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={handleSignOut}
                    disabled={authLoading}
                    style={({ pressed }) => [
                      styles.secondaryModalBtn,
                      {
                        backgroundColor: pressed ? colors.cardPressed : colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <IconLogout size={16} color={colors.destructive} />
                    <Text style={[styles.secondaryModalBtnText, { color: colors.destructive }]}>
                      Sign out
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.loginSection}>
                  <Text style={[styles.loginModalDesc, { color: colors.textSecondary }]}>
                    Sign in to pin notes, upvote resources, or upload with a @diu.edu.bd account.
                  </Text>

                  <Pressable
                    onPress={handleGoogleSignIn}
                    disabled={authLoading}
                    style={({ pressed }) => [
                      styles.googleOptionButton,
                      {
                        backgroundColor: colors.accent,
                        opacity: authLoading || pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.googleLogoBox, { backgroundColor: '#ffffff' }]}>
                      {authLoading ? (
                        <ActivityIndicator size="small" color={colors.accentText} />
                      ) : (
                        <GoogleLogo />
                      )}
                    </View>
                    <View style={styles.googleOptionTextWrap}>
                      <Text style={[styles.googleOptionTitle, { color: colors.accentText }]}>
                        {authLoading ? 'Signing in...' : 'Sign in with Google'}
                      </Text>
                      <Text style={[styles.googleOptionHint, { color: colors.accentText, opacity: 0.75 }]}>
                        Uploading requires @diu.edu.bd
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setLoginModalVisible(false)}
                    style={({ pressed }) => [
                      styles.secondaryModalBtn,
                      {
                        backgroundColor: pressed ? colors.cardPressed : colors.card,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.secondaryModalBtnText, { color: colors.textPrimary }]}>
                      Continue as guest
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
};

export default App;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  bg: {
    width: '100%',
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    marginBottom: 10,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  logoWrapper: {
    borderRadius: 6,
    padding: 3,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 4,
  },
  titleWrap: {
    flex: 1,
    marginLeft: 12,
  },
  titleText: {
    fontSize: 19,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  themeButton: {
    marginRight: 8,
    padding: 8,
    borderRadius: 6,
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 34,
    height: 34,
    borderRadius: 5,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
  },
  sectionContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingLeft: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  pinnedList: {
    gap: 8,
  },
  pinnedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    gap: 10,
  },
  pinnedIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedInfo: {
    flex: 1,
  },
  pinnedTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 2,
  },
  pinnedMeta: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  fileTypeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  fileTypeText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  unpinButton: {
    padding: 7,
    borderRadius: 6,
    borderWidth: 1,
  },
  signInButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 6,
  },
  signInButtonText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  emptyCard: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 16,
  },
  quickActionButton: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  quickActionFullWidth: {
    flexBasis: '100%',
  },
  quickActionPrimary: {
    paddingVertical: 15,
  },
  quickActionText: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  quickActionPrimaryText: {
    fontSize: 15,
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
  iconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Regular',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonSecondary: {
    borderWidth: 1,
  },
  modalButtonText: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  loginModalContent: {
    width: '100%',
    borderRadius: 6,
    padding: 18,
  },
  loginModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  loginModalTitle: {
    fontSize: 17,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  closeIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginSection: {
    gap: 10,
  },
  loginModalDesc: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 19,
    marginBottom: 4,
  },
  signedInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  signedInTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  signedInName: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  signedInEmail: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  googleOptionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 6,
  },
  googleLogoBox: {
    width: 32,
    height: 32,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleOptionTextWrap: {
    flex: 1,
  },
  googleOptionTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 1,
  },
  googleOptionHint: {
    fontSize: 11,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  secondaryModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 6,
    borderWidth: 1,
  },
  secondaryModalBtnText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
});
