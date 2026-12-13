import {
  IconAlertCircle,
  IconBrandGooglePlay,
  IconExternalLink,
  IconHeart,
  IconPlayerPlay,
  IconPlus,
  IconShieldLock,
  IconTrash,
} from '@tabler/icons-react-native';
import { Stack } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import useInterstitialAd from '../../hooks/useInterstitialAd';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
  addVerifiedDonation,
  deleteDonation,
  fetchVerifiedDonations,
  VerifiedDonation,
} from '../../services/donationsService';

const SUPPORTKORI_URL = 'PASTE_YOUR_SUPPORTKORI_URL';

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
  const { user, profile } = useAuth();
  const { colors } = useAppTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const { showAd, loaded: adLoaded } = useInterstitialAd();

  const isAdmin = Boolean(user && profile?.role === 'admin');

  const [donations, setDonations] = useState<VerifiedDonation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Admin quick form state
  const [donorName, setDonorName] = useState('');
  const [donorMessage, setDonorMessage] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const handleOpenSupportKori = async () => {
    try {
      await Linking.openURL(SUPPORTKORI_URL);
    } catch {
      Alert.alert(
        'Link Unavailable',
        'SupportKori URL is not configured or could not be opened on this device.'
      );
    }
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

  const handleAddSupporter = async () => {
    if (!isAdmin) return;

    const cleanName = donorName.trim();
    if (!cleanName) {
      Alert.alert('Missing Donor Name', 'Please enter the supporter name.');
      return;
    }

    const trimmedAmount = amountInput.trim();
    let parsedAmount: number | null = null;
    if (trimmedAmount) {
      const numeric = Number(trimmedAmount);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        Alert.alert('Invalid Amount', 'Please enter a valid positive amount in BDT, or leave blank.');
        return;
      }
      parsedAmount = Math.round(numeric);
    }

    setSubmitting(true);
    try {
      const created = await addVerifiedDonation({
        donor_name: cleanName,
        donor_message: donorMessage.trim(),
        amount_bdt: parsedAmount,
      });
      setDonations((prev) => [created, ...prev]);
      setDonorName('');
      setDonorMessage('');
      setAmountInput('');
    } catch (err) {
      Alert.alert(
        'Could Not Add Supporter',
        err instanceof Error ? err.message : 'Failed to insert verified donation.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSupporter = (item: VerifiedDonation) => {
    if (!isAdmin) return;
    const displayName = (item.donor_name || '').trim() || 'Anonymous Supporter';

    Alert.alert(
      'Delete Supporter',
      `Remove "${displayName}" from the Supporter Wall?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(item.id);
            try {
              await deleteDonation(item.id);
              setDonations((prev) => prev.filter((row) => row.id !== item.id));
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err instanceof Error ? err.message : 'Could not delete supporter.'
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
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

      {/* Admin Quick Controls */}
      {isAdmin ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.adminHeaderRow}>
            <IconShieldLock size={16} color={colors.accent} />
            <Text style={[styles.adminTitle, { color: colors.textPrimary }]}>
              Manage Supporters (Admin)
            </Text>
          </View>

          <TextInput
            value={donorName}
            onChangeText={setDonorName}
            placeholder="Donor Name"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />

          <TextInput
            value={donorMessage}
            onChangeText={setDonorMessage}
            placeholder="Message"
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={2}
            style={[
              styles.input,
              styles.messageInput,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />

          <TextInput
            value={amountInput}
            onChangeText={setAmountInput}
            placeholder="Amount (BDT) — optional"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textPrimary,
              },
            ]}
          />

          <Pressable
            onPress={handleAddSupporter}
            disabled={submitting}
            style={({ pressed }) => [
              styles.primaryButton,
              {
                backgroundColor: '#3ecf8e',
                opacity: submitting || pressed ? 0.85 : 1,
                marginTop: 2,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#121212" />
            ) : (
              <>
                <IconPlus size={16} color="#121212" />
                <Text style={styles.primaryButtonText}>Add Supporter</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}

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
    const isDeleting = deletingId === item.id;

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

          <View style={styles.cardHeaderRight}>
            {hasPositiveAmount ? (
              <View style={styles.amountPill}>
                <Text style={[styles.amountText, { color: colors.activeIcon }]}>
                  {item.amount_bdt} BDT
                </Text>
              </View>
            ) : null}

            {isAdmin ? (
              <Pressable
                onPress={() => handleDeleteSupporter(item)}
                disabled={isDeleting}
                hitSlop={8}
                accessibilityLabel={`Delete ${displayName}`}
                style={({ pressed }) => [
                  styles.deleteIconBtn,
                  {
                    backgroundColor: pressed ? colors.cardPressed : colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={colors.destructive} />
                ) : (
                  <IconTrash size={15} color={colors.destructive} />
                )}
              </Pressable>
            ) : null}
          </View>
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

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          data={loading ? [] : donations}
          keyExtractor={(item) => item.id}
          renderItem={renderDonationCard}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
              colors={['#3ecf8e']}
              progressViewOffset={headerHeight}
            />
          }
        />
      </KeyboardAvoidingView>

      <Header title="Support" showBack={true} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flexOne: {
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
  adminHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  adminTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  messageInput: {
    minHeight: 64,
    textAlignVertical: 'top',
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
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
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
  deleteIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
