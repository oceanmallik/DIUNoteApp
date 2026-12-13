import {
  IconArrowUpRight,
  IconBrandGithub,
  IconHeart,
  IconMail,
  IconWorld,
} from '@tabler/icons-react-native';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header, { useHeaderHeight } from '../../appDesign/header.js';
import appConfig from '../../app.json';
import { useAppTheme } from '../../logic/ThemeProvider';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const PROFILE_ROWS = [
  { label: 'Role', value: 'App, Web & Backend' },
  { label: 'Department', value: 'Software Engineering' },
];

const CONTACT_LINKS = [
  {
    label: 'GitHub',
    detail: 'github.com/oceanmallik',
    url: 'https://github.com/oceanmallik',
    Icon: IconBrandGithub,
  },
  {
    label: 'Website',
    detail: 'oceanmallik.com',
    url: 'https://oceanmallik.com/',
    Icon: IconWorld,
  },
  {
    label: 'Email',
    detail: 'oceanmallik@oceanmallik.com',
    url: 'mailto:oceanmallik@oceanmallik.com',
    Icon: IconMail,
  },
];

const SECRET_TAP_THRESHOLD = 7;
const SECRET_TAP_WINDOW_MS = 1500;

export default function AboutUs() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const appVersion = appConfig?.expo?.version ?? Constants.expoConfig?.version;

  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);
  const [unlockHintActive, setUnlockHintActive] = useState(false);

  const handleSecretTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < SECRET_TAP_WINDOW_MS) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
      setUnlockHintActive(false);
    }
    lastTapRef.current = now;

    if (tapCountRef.current >= 4 && tapCountRef.current < SECRET_TAP_THRESHOLD) {
      setUnlockHintActive(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    if (tapCountRef.current >= SECRET_TAP_THRESHOLD) {
      tapCountRef.current = 0;
      setUnlockHintActive(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.push('/(secret)/oceanmallik');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: headerHeight + 20, paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.identityRow}>
            <Pressable
              onPress={handleSecretTap}
              style={({ pressed }) => [pressed && { opacity: 0.9 }]}
            >
              <Image
                source={{ uri: 'https://github.com/oceanmallik.png' }}
                style={[styles.avatar, { borderColor: colors.border, backgroundColor: colors.background }]}
              />
            </Pressable>

            <View style={styles.identityMeta}>
              <Text style={[styles.devName, { color: colors.textPrimary }]} numberOfLines={1}>
                Ocean Mallik
              </Text>
              <View style={styles.handleRow}>
                <Text style={[styles.monoHandle, { color: colors.activeIcon }]}>@oceanmallik</Text>
                <Text style={[styles.dotSep, { color: colors.textMuted }]}>·</Text>
                <Text style={[styles.monoId, { color: colors.textSecondary }]}>253-35-087</Text>
              </View>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.bioWrap}>
            <Text style={[styles.bioText, { color: colors.textSecondary }]}>
              Founder and solo developer of DIU Notes, building a fast, distraction-free study archive for DIU students.
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>PROJECT</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {PROFILE_ROWS.map((row, idx) => (
            <View
              key={row.label}
              style={[
                styles.specRow,
                idx < PROFILE_ROWS.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.specLabel, { color: colors.textSecondary }]}>{row.label}</Text>
              <Text style={[styles.specValue, { color: colors.textPrimary }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>CONNECT</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {CONTACT_LINKS.map(({ label, detail, url, Icon }, idx) => (
            <Pressable
              key={label}
              onPress={() => Linking.openURL(url)}
              style={({ pressed }) => [
                styles.linkRow,
                { backgroundColor: pressed ? colors.cardPressed : 'transparent' },
                idx < CONTACT_LINKS.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.linkIconWrap,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Icon size={17} color={colors.textPrimary} />
              </View>

              <View style={styles.linkTextWrap}>
                <Text style={[styles.linkTitle, { color: colors.textPrimary }]}>{label}</Text>
                <Text style={[styles.linkDetail, { color: colors.textSecondary }]} numberOfLines={1}>
                  {detail}
                </Text>
              </View>

              <IconArrowUpRight size={16} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => router.push('/Support')}
          style={({ pressed }) => [
            styles.supportButton,
            {
              backgroundColor: colors.accent,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <IconHeart size={18} color={colors.accentText} />
          <Text style={[styles.supportButtonText, { color: colors.accentText }]}>
            Support the App
          </Text>
        </Pressable>

        <Pressable
          onPress={handleSecretTap}
          hitSlop={10}
          style={styles.colophonWrap}
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: unlockHintActive ? colors.accent : colors.textMuted },
            ]}
          />
          <Text style={[styles.colophonText, { color: colors.textMuted }]}>
            v{appVersion} · DIU NOTES
          </Text>
        </Pressable>
      </ScrollView>

      <Header title="About" showBack={true} />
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
  card: {
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 6,
    borderWidth: 1,
  },
  identityMeta: {
    flex: 1,
  },
  devName: {
    fontSize: 18,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  handleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  monoHandle: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  dotSep: {
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
  monoId: {
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  bioWrap: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  bioText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
    letterSpacing: 0.8,
    marginTop: 22,
    marginBottom: 8,
    marginLeft: 2,
  },
  specRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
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
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  linkIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTextWrap: {
    flex: 1,
  },
  linkTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  linkDetail: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    marginTop: 2,
  },
  supportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 6,
    marginTop: 22,
  },
  supportButtonText: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  colophonWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 28,
    paddingVertical: 6,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  colophonText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
});
