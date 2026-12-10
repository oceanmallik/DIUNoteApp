import appLogo from "@/assets/images/android-icon-foreground.png";

import Ionicons from '@expo/vector-icons/Ionicons';
import {
  IconClock,
  IconDownload,
  IconFileCode,
  IconFileText,
  IconMoon,
  IconPin,
  IconSun,
  IconUser,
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
import SpInAppUpdates, { IAUUpdateKind } from 'sp-react-native-in-app-updates';
import FocusTimer from '../../appDesign/focusTimer.js';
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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const App = () => {
  const { user, session, profile } = useAuth();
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

  const provider = user?.app_metadata?.provider || 'Email';
  const prov = provider.toLowerCase();
  const isGoogle = prov === 'google' || effectiveEmail?.endsWith('@diu.edu.bd');
  const isGithub = prov === 'github';

  const renderAvatarInner = () => {
    if (avatarUrl) {
      return <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />;
    }
    return (
      <View style={[styles.avatarCircle, { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF' }]}>
        <Text style={[styles.avatarText, { color: colors.accent }]}>{initial}</Text>
      </View>
    );
  };

  const renderAvatar = () => {
    if (!user) {
      return (
        <View style={[styles.avatarCircle, { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF' }]}>
          <IconUser size={20} color={colors.accent} />
        </View>
      );
    }
    if (isGoogle) {
      return (
        <View
          style={{
            width: 41,
            height: 41,
            borderRadius: 20.5,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ position: 'absolute', top: 0, left: 0, width: 21, height: 21, backgroundColor: '#EA4335' }} />
          <View style={{ position: 'absolute', top: 0, right: 0, width: 21, height: 21, backgroundColor: '#4285F4' }} />
          <View style={{ position: 'absolute', bottom: 0, left: 0, width: 21, height: 21, backgroundColor: '#FBBC05' }} />
          <View style={{ position: 'absolute', bottom: 0, right: 0, width: 21, height: 21, backgroundColor: '#34A853' }} />
          {renderAvatarInner()}
        </View>
      );
    }

    const githubRing = isGithub ? { borderWidth: 2, borderColor: activeTheme === 'dark' ? '#FFFFFF' : '#24292E' } : {};

    return (
      <View style={[githubRing, { borderRadius: 18, padding: isGithub ? 2 : 0 }]}>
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
                backgroundColor: colors.card,
                shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05,
                marginTop: insets.top + 10,
              },
            ]}
          >
            <View style={[styles.logoWrapper, { backgroundColor: colors.background }]}>
              <Image source={appLogo} style={styles.logo} />
            </View>

            <View style={styles.titleWrap}>
              <Text style={[styles.titleText, { color: colors.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
                DIU <Text style={[styles.titleAccent, { color: colors.accent }]}>Notes</Text>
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
              style={[styles.themeButton, { transform: [{ scale: themeScale }] }]}
            >
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                {activeTheme === 'dark' ? (
                  <IconSun size={22} color={colors.accent} strokeWidth={2} />
                ) : (
                  <IconMoon size={22} color={colors.accent} strokeWidth={2} />
                )}
              </Animated.View>
            </AnimatedPressable>

            {/* Account control */}
            <AnimatedPressable
              onPress={() => router.push('/profile')}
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
                <IconPin size={18} color={colors.accent} />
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
                    <Text
                      style={[
                        styles.signInButtonText,
                        { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                      ]}
                    >
                      Sign in
                    </Text>
                  </Pressable>
                </View>
              ) : loadingPinned && !refreshing ? (
                <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <ActivityIndicator size="small" color={colors.accent} />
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
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.05,
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.pinnedIconWrap,
                            { backgroundColor: activeTheme === 'dark' ? '#1A3340' : '#F0F8FF' },
                          ]}
                        >
                          {isCode ? (
                            <IconFileCode size={20} color={colors.accent} />
                          ) : (
                            <IconFileText size={20} color={colors.accent} />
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

                        <View style={[styles.fileTypeBadge, { backgroundColor: colors.accent + '20' }]}>
                          <Text style={[styles.fileTypeText, { color: colors.accent }]}>{fileBadge}</Text>
                        </View>

                        <Pressable
                          onPress={() => handleUnpin(item)}
                          hitSlop={6}
                          style={[
                            styles.unpinButton,
                            { backgroundColor: colors.accent + '20' },
                          ]}
                        >
                          <Ionicons name="pin" size={16} color={colors.accent} />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Collapsible Timer Section */}
            {isTimerOpen ? (
              <FocusTimer onClose={() => setIsTimerOpen(false)} />
            ) : (
              <View style={styles.timerButtonWrap}>
                <Pressable
                  onPress={() => setIsTimerOpen(true)}
                  style={({ pressed }) => [
                    styles.setTimerButton,
                    {
                      backgroundColor: colors.accent,
                      shadowOpacity: activeTheme === 'dark' ? 0.3 : 0.12,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <IconClock size={20} color={activeTheme === 'dark' ? '#02090C' : '#FFFFFF'} />
                  <Text
                    style={[
                      styles.setTimerButtonText,
                      { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                    ]}
                  >
                    Set a timer
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>

        <Modal visible={updateAvailable} transparent={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
              <View style={[styles.iconWrapper, { backgroundColor: colors.background }]}>
                <IconDownload size={32} color={colors.accent} />
              </View>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Update Available!</Text>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                A new version of DIU Notes is available. Update now to get the latest features and improvements.
              </Text>

              <View style={styles.modalActions}>
                <Pressable
                  style={[styles.modalButton, styles.modalButtonSecondary, { backgroundColor: colors.background }]}
                  onPress={() => setUpdateAvailable(false)}
                >
                  <Text style={[styles.modalButtonText, { color: colors.textSecondary }]}>Later</Text>
                </Pressable>

                <Pressable style={[styles.modalButton, { backgroundColor: colors.accent }]} onPress={handleUpdate}>
                  <Text style={[styles.modalButtonText, { color: '#FFF' }]}>Update Now</Text>
                </Pressable>
              </View>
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
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 2,
  },
  logoWrapper: {
    borderRadius: 16,
    padding: 4,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  titleWrap: {
    flex: 1,
    marginLeft: 12,
  },
  titleText: {
    fontSize: 20,
    fontFamily: 'SpaceGrotesk-Bold',
  },
  titleAccent: {},
  themeButton: {
    marginRight: 10,
    padding: 8,
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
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
    fontSize: 16,
    fontFamily: 'SpaceGrotesk-Bold',
  },
  pinnedList: {
    gap: 10,
  },
  pinnedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 2,
    gap: 10,
  },
  pinnedIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinnedInfo: {
    flex: 1,
  },
  pinnedTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    marginBottom: 2,
  },
  pinnedMeta: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  fileTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  fileTypeText: {
    fontSize: 11,
    fontFamily: 'SpaceGrotesk-Bold',
  },
  unpinButton: {
    padding: 7,
    borderRadius: 10,
  },
  signInButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 14,
  },
  signInButtonText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
  },
  emptyCard: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  timerButtonWrap: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  setTimerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 3,
  },
  setTimerButtonText: {
    fontSize: 15,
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
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'SpaceGrotesk-Bold',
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
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonSecondary: {
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  modalButtonText: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
  },
});
