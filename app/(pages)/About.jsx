import {
  IconArrowLeft,
  IconArrowUpRight,
  IconBrandGithub,
  IconHeart,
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
import appConfig from '../../app.json';
import { TopBarPattern } from '../../appDesign/headerPattern';
import { useAppTheme } from '../../logic/ThemeProvider';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const PRIVACY_URL = 'https://www.diunotesbuddy.live/privacy-policy.html';
const GITHUB_URL = 'https://github.com/oceanmallik';
const GITHUB_HANDLE = 'github.com/oceanmallik';
const DEVELOPER_AVATAR_URL = 'https://github.com/oceanmallik.png';
const FEEDBACK_EMAIL_URL = 'mailto:oceanmallik@oceanmallik.com';

const SECRET_TAP_THRESHOLD = 7;
const SECRET_TAP_WINDOW_MS = 1500;

const THANKS = [
  {
    name: 'Hasibul Hasan Hasib',
    avatar: 'https://github.com/Hasib2050.png',
    url: 'https://github.com/Hasib2050',
  },
  {
    name: 'Dhrubo Mitra',
    avatar: 'https://github.com/dhrubo04-oneman.png',
    url: 'https://github.com/dhrubo04-oneman',
  },
];

function AboutHeader({ colors, insets, onBack }) {
  return (
    <View
      style={[
        styles.header,
        {
          height: 56 + insets.top,
          paddingTop: insets.top,
          backgroundColor: colors.surfaceElevated,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <TopBarPattern />
      <View style={styles.headerInner}>
        <Pressable
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.backButton,
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
          <IconArrowLeft size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
          About
        </Text>
      </View>
    </View>
  );
}

function AppIdentity({ appName, appVersion, colors, onSecretTap }) {
  return (
    <View style={styles.identitySection}>
      <Pressable
        onPress={onSecretTap}
        hitSlop={8}
        style={({ pressed }) => [
          styles.appIconFrame,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <Image
          source={require('../../assets/images/icon.png')}
          style={styles.appIcon}
          resizeMode="cover"
        />
      </Pressable>
      <Text style={[styles.appName, { color: colors.textPrimary }]}>{appName}</Text>
      <Text style={[styles.appVersion, { color: colors.textSecondary }]}>
        Version {appVersion}
      </Text>
    </View>
  );
}

function DeveloperCard({ colors, onSecretTap, unlockHintActive, onOpenGithub }) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <View
      style={[
        styles.card,
        styles.developerCardWrap,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.developerTopRow}>
        <Pressable
          onPress={onSecretTap}
          hitSlop={8}
          style={({ pressed }) => [
            styles.developerAvatar,
            {
              borderWidth: 1,
              borderColor: unlockHintActive ? colors.accent : colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          {avatarFailed ? (
            <Text style={[styles.developerInitial, { color: colors.accent }]}>O</Text>
          ) : (
            <Image
              source={{ uri: DEVELOPER_AVATAR_URL }}
              style={styles.developerAvatarImage}
              resizeMode="cover"
              onError={() => setAvatarFailed(true)}
            />
          )}
        </Pressable>

        <View style={styles.developerTextWrap}>
          <Text style={[styles.developerLabel, { color: colors.textSecondary }]}>
            Designed and built by
          </Text>
          <Text style={[styles.developerName, { color: colors.textPrimary }]}>
            Ocean Mallik
          </Text>
        </View>
      </View>

      <Pressable
        onPress={onOpenGithub}
        style={({ pressed }) => [
          styles.githubRow,
          {
            borderTopColor: colors.border,
            backgroundColor: pressed ? colors.cardPressed : 'transparent',
          },
        ]}
      >
        <IconBrandGithub size={16} color={colors.textPrimary} />
        <Text style={[styles.githubText, { color: colors.textSecondary }]} numberOfLines={1}>
          {GITHUB_HANDLE}
        </Text>
        <IconArrowUpRight size={15} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

function ThanksChip({ item, colors }) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const entry = typeof item === 'string' ? { name: item } : item;
  const name = entry?.name ?? '';
  const avatar = typeof entry?.avatar === 'string' ? entry.avatar.trim() : '';
  const url = typeof entry?.url === 'string' ? entry.url.trim() : '';
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const showImage = Boolean(avatar) && !avatarFailed;

  const handlePress = () => {
    if (!url) return;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={!url}
      accessibilityRole={url ? 'link' : undefined}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: pressed && url ? colors.cardPressed : colors.background,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={[styles.chipAvatar, { borderColor: colors.border }]}>
        {showImage ? (
          <Image
            source={{ uri: avatar }}
            style={styles.chipAvatarImage}
            resizeMode="cover"
            onError={() => setAvatarFailed(true)}
          />
        ) : (
          <Text style={[styles.chipAvatarInitial, { color: colors.accent }]}>
            {initial}
          </Text>
        )}
      </View>
      <Text style={[styles.chipText, { color: colors.textPrimary }]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

function ThanksSection({ names, colors, onOpenFeedback }) {
  return (
    <View
      style={[
        styles.card,
        styles.thanksCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.thanksHeader}>
        <IconHeart size={16} color={colors.accent} />
        <Text style={[styles.thanksTitle, { color: colors.textPrimary }]}>
          With thanks
        </Text>
      </View>

      <Text style={[styles.thanksIntro, { color: colors.textSecondary }]}>
        Every app is built with help you don&apos;t always see. These are the people who made this one possible, and I&apos;m grateful to each of them.
      </Text>

      <View style={styles.chipsWrap}>
        {names.map((item, index) => {
          const itemKey = typeof item === 'string' ? item : item?.name;
          return <ThanksChip key={`${itemKey}-${index}`} item={item} colors={colors} />;
        })}
      </View>

      <Text style={[styles.thanksClosing, { color: colors.textSecondary }]}>
        And to everyone not named here: thank you. You&apos;re part of this too.{' '}
        <Text
          onPress={onOpenFeedback}
          accessibilityRole="link"
          style={[styles.feedbackLink, { color: colors.accent }]}
        >
          Help me shape this app
        </Text>
      </Text>
    </View>
  );
}

function AboutFooter({ colors, onOpenPrivacy }) {
  return (
    <View style={styles.footerWrap}>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Pressable
          onPress={onOpenPrivacy}
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed ? 0.65 : 1 }]}
        >
          <Text style={[styles.footerLink, { color: colors.accent }]}>
            Privacy Policy
          </Text>
        </Pressable>
        <Text style={[styles.footerCopyright, { color: colors.textSecondary }]}>
          © 2026 DIU NOTE
        </Text>
      </View>
    </View>
  );
}

export default function AboutScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);
  const [unlockHintActive, setUnlockHintActive] = useState(false);

  const headerHeight = 56 + insets.top;
  const appName = appConfig?.expo?.name ?? Constants.expoConfig?.name ?? 'DIU Notes';
  const appVersion =
    appConfig?.expo?.version ?? Constants.expoConfig?.version ?? '1.0.0';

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
          {
            paddingTop: headerHeight + 24,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContent}>
          <AppIdentity
            appName={appName}
            appVersion={appVersion}
            colors={colors}
            onSecretTap={handleSecretTap}
          />
          <DeveloperCard
            colors={colors}
            onSecretTap={handleSecretTap}
            unlockHintActive={unlockHintActive}
            onOpenGithub={() => Linking.openURL(GITHUB_URL)}
          />
          <ThanksSection
            names={THANKS}
            colors={colors}
            onOpenFeedback={() => Linking.openURL(FEEDBACK_EMAIL_URL).catch(() => {})}
          />
        </View>

        <AboutFooter
          colors={colors}
          onOpenPrivacy={() => Linking.openURL(PRIVACY_URL)}
        />
      </ScrollView>

      <AboutHeader
        colors={colors}
        insets={insets}
        onBack={() => router.back()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    borderBottomWidth: 1,
    overflow: 'hidden',
  },
  headerInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 4,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
  },
  mainContent: {
    gap: 16,
  },
  identitySection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  appIconFrame: {
    width: 72,
    height: 72,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 14,
  },
  appIcon: {
    width: '100%',
    height: '100%',
  },
  appName: {
    fontSize: 20,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    textAlign: 'center',
  },
  appVersion: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    borderRadius: 6,
    borderWidth: 1,
  },
  developerCardWrap: {
    overflow: 'hidden',
  },
  developerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  developerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(62, 207, 142, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  developerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  developerInitial: {
    fontSize: 17,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  developerTextWrap: {
    flex: 1,
  },
  developerLabel: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  developerName: {
    fontSize: 16,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginTop: 2,
  },
  githubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderTopWidth: 1,
    gap: 8,
  },
  githubText: {
    flex: 1,
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
  thanksCard: {
    padding: 16,
  },
  thanksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  thanksTitle: {
    fontSize: 16,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  thanksIntro: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 20,
    marginBottom: 14,
  },
  chipsWrap: {
    flexDirection: 'column',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
    gap: 12,
  },
  chipAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    backgroundColor: 'rgba(62, 207, 142, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipAvatarImage: {
    width: '100%',
    height: '100%',
  },
  chipAvatarInitial: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  chipText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  thanksClosing: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 19,
  },
  feedbackLink: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  footerWrap: {
    marginTop: 'auto',
    paddingTop: 24,
  },
  footer: {
    paddingTop: 16,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLink: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    fontWeight: '500',
  },
  footerCopyright: {
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
});
