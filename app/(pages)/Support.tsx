import {
  IconAlertCircle,
  IconBrandGooglePlay,
  IconExternalLink,
  IconHeart,
  IconPlayerPlay,
} from '@tabler/icons-react-native';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import useInterstitialAd from '../../hooks/useInterstitialAd';
import { useAppTheme } from '../../logic/ThemeProvider';
import { fetchVerifiedDonations, VerifiedDonation } from '../../services/donationsService';

const SUPPORTKORI_URL = 'https://www.supportkori.com/oceanmallik';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

function getInitials(name: string | null | undefined): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function formatDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function SupportScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const { showAd, loaded: adLoaded } = useInterstitialAd();

  const [donations, setDonations] = useState<VerifiedDonation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadDonations = useCallback(async (isRefresh = false) => {
    if (isRefresh && isFetchingRef.current) {
      return;
    }

    const reqId = ++fetchSeqRef.current;
    isFetchingRef.current = true;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      setError(null);
      const rows = await fetchVerifiedDonations();
      if (!isMountedRef.current || reqId !== fetchSeqRef.current) return;
      setDonations(rows);
    } catch (err) {
      if (!isMountedRef.current || reqId !== fetchSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load supporter messages.');
    } finally {
      if (isMountedRef.current && reqId === fetchSeqRef.current) {
        isFetchingRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDonations(false);
  }, [loadDonations]);

  const handleOpenSupportKori = () => {
    router.push({
      pathname: '/browser' as any,
      params: {
        url: SUPPORTKORI_URL,
        title: 'SupportKori',
      },
    });
  };

  const handleRateApp = async () => {
    const marketUrl = 'market://details?id=com.oceanmallik.diunote';
    const webStoreUrl = 'https://play.google.com/store/apps/details?id=com.oceanmallik.diunote';
    try {
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : webStoreUrl);
    } catch {
      Linking.openURL(webStoreUrl).catch(() => {});
    }
  };

  const renderHeader = () => (
    <View style={styles.headerSections}>
      {/* SupportKori Action Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardTopRow}>
          <View
            style={[
              styles.iconBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <IconHeart size={20} color={colors.accent} />
          </View>
          <View style={styles.cardTitleWrap}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              Support DIU Notes
            </Text>
            <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
              Support DIU Notes to help cover server and storage costs
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleOpenSupportKori}
          style={({ pressed }) => [
            styles.primaryButton,
            {
              backgroundColor: '#3ecf8e',
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <IconHeart size={17} color="#121212" />
          <Text style={styles.primaryButtonText}>Support on SupportKori</Text>
          <IconExternalLink size={15} color="#121212" />
        </Pressable>

        <Text style={[styles.captionText, { color: colors.textSecondary }]}>
          Supporters who include their name and message on SupportKori appear automatically on the
          Supporter Wall below.
        </Text>

        <View style={styles.secondaryActionsRow}>
          <Pressable
            onPress={() => (adLoaded ? showAd() : null)}
            disabled={!adLoaded}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: pressed ? colors.cardPressed : colors.background,
                borderColor: colors.border,
                opacity: adLoaded ? 1 : 0.6,
              },
            ]}
          >
            <IconPlayerPlay size={15} color={colors.activeIcon} />
            <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
              {adLoaded ? 'Watch Ad' : 'Ad Loading...'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleRateApp}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                backgroundColor: pressed ? colors.cardPressed : colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <IconBrandGooglePlay size={15} color={colors.activeIcon} />
            <Text style={[styles.secondaryBtnText, { color: colors.textPrimary }]}>
              Rate App
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Supporter Wall Section Header */}
      <View style={styles.wallHeaderRow}>
        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>SUPPORTER WALL</Text>
        {donations.length > 0 ? (
          <Text style={[styles.countLabel, { color: colors.textMuted }]}>
            {donations.length} {donations.length === 1 ? 'SUPPORTER' : 'SUPPORTERS'}
          </Text>
        ) : null}
      </View>
    </View>
  );

  const renderDonationCard = ({ item }: { item: VerifiedDonation }) => {
    const displayName = (item.donor_name || '').trim() || 'Anonymous Supporter';
    const messageText = (item.donor_message || '').trim();
    const formattedDate = formatDate(item.created_at);
    const hasPositiveAmount = typeof item.amount_bdt === 'number' && item.amount_bdt > 0;

    return (
      <View
        style={[
          styles.supporterCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.supporterTopRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
          </View>

          <View style={styles.supporterMeta}>
            <Text style={[styles.donorName, { color: colors.textPrimary }]}>
              {displayName}
            </Text>

            {formattedDate ? (
              <Text style={[styles.dateText, { color: colors.textSecondary }]}>
                {formattedDate}
              </Text>
            ) : null}
          </View>

          {hasPositiveAmount ? (
            <View style={styles.amountPill}>
              <Text style={[styles.amountText, { color: colors.activeIcon }]}>
                {item.amount_bdt} BDT
              </Text>
            </View>
          ) : null}
        </View>

        {messageText ? (
          <View
            style={[
              styles.messageBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.donorMessage, { color: colors.textPrimary }]}>
              {messageText}
            </Text>
          </View>
        ) : null}
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading && !refreshing) {
      return <BentoLoader text="Loading supporter wall..." />;
    }

    if (error) {
      return (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <IconAlertCircle size={26} color={colors.destructive} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Could not load supporters
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>{error}</Text>
          <Pressable
            onPress={() => loadDonations(false)}
            style={({ pressed }) => [
              styles.retryBtn,
              { backgroundColor: '#3ecf8e', opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={styles.primaryButtonText}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <IconHeart size={26} color={colors.textSecondary} />
        <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
          No supporter messages yet. Be the first to support DIU Notes!
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <FlatList
        data={loading ? [] : donations}
        keyExtractor={(item) => item.id}
        renderItem={renderDonationCard}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + 16,
            paddingBottom: Math.max(insets.bottom + 28, 36),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && !loading}
            onRefresh={() => loadDonations(true)}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
            progressViewOffset={headerHeight}
          />
        }
      />

      <Header title="Support" showBack={true} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    flexGrow: 1,
  },
  headerSections: {
    gap: 14,
    marginBottom: 10,
  },
  card: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 18,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  primaryButtonText: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    color: '#121212',
  },
  captionText: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 17,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  wallHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  countLabel: {
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  supporterCard: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
    gap: 12,
  },
  supporterTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(62, 207, 142, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '700',
    color: '#3ecf8e',
  },
  supporterMeta: {
    flex: 1,
    minWidth: 0,
  },
  donorName: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '700',
  },
  amountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3ecf8e',
    backgroundColor: 'rgba(62, 207, 142, 0.12)',
  },
  amountText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
    marginTop: 2,
  },
  messageBox: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  donorMessage: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Regular',
    lineHeight: 20,
  },
  emptyCard: {
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 6,
  },
});
