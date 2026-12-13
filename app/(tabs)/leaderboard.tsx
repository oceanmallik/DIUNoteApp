import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { BentoLoader } from '../../appDesign/loader';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
  AllTimeLeaderboardEntry,
  fetchAllTimeLeaderboard,
  fetchMonthlyLeaderboard,
  MonthlyLeaderboardEntry,
} from '../../services/notesService';

type LeaderboardScope = 'monthly' | 'all_time';

interface NormalizedLeaderboardItem {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  points: number;
  uploadsCount: number;
  upvotesCount: number | null;
}

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const TAB_BAR_HEIGHT = 100;

function getInitials(name: string | null | undefined): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function formatStat(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function getCurrentMonthYearLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function LeaderboardAvatar({
  uri,
  name,
  size,
}: {
  uri: string | null;
  name: string;
  size: number;
}) {
  const { colors } = useAppTheme();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [uri]);

  if (uri && !imgFailed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setImgFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.background,
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: size >= 44 ? 15 : 13,
          fontFamily: 'SpaceGrotesk-Bold',
          color: colors.activeIcon,
        }}
      >
        {getInitials(name)}
      </Text>
    </View>
  );
}

export default function LeaderboardScreen() {
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const headerHeight = useHeaderHeight();

  const [scope, setScope] = useState<LeaderboardScope>('monthly');
  const [monthlyEntries, setMonthlyEntries] = useState<MonthlyLeaderboardEntry[]>([]);
  const [allTimeEntries, setAllTimeEntries] = useState<AllTimeLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboards = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      setError(null);
      const [monthlyData, allTimeData] = await Promise.all([
        fetchMonthlyLeaderboard(25),
        fetchAllTimeLeaderboard(25),
      ]);
      setMonthlyEntries(monthlyData);
      setAllTimeEntries(allTimeData);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load leaderboard rankings right now.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboards(false);
  }, [loadLeaderboards]);

  const activeItems = useMemo<NormalizedLeaderboardItem[]>(() => {
    if (scope === 'monthly') {
      return monthlyEntries.map((entry) => ({
        id: entry.id,
        fullName: (entry.full_name || '').trim() || 'DIU Contributor',
        avatarUrl: entry.avatar_url,
        points: entry.monthly_points,
        uploadsCount: entry.uploads_count,
        upvotesCount: entry.upvotes_count,
      }));
    }

    return allTimeEntries.map((entry) => ({
      id: entry.id,
      fullName: (entry.full_name || '').trim() || 'DIU Contributor',
      avatarUrl: entry.avatar_url,
      points: entry.all_time_points,
      uploadsCount: entry.uploads_count,
      upvotesCount: null,
    }));
  }, [allTimeEntries, monthlyEntries, scope]);

  const scopeSubtitle =
    scope === 'monthly' ? getCurrentMonthYearLabel() : 'Cumulative contributor rankings';

  const renderListHeader = () => (
    <View style={styles.controlsContainer}>
      <View
        style={[
          styles.segmentedTrack,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => setScope('monthly')}
          accessibilityRole="tab"
          accessibilityState={{ selected: scope === 'monthly' }}
          style={[
            styles.segmentButton,
            {
              backgroundColor: scope === 'monthly' ? '#3ecf8e' : 'transparent',
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              {
                color: scope === 'monthly' ? '#121212' : colors.textSecondary,
                fontFamily: scope === 'monthly' ? 'SpaceGrotesk-Bold' : 'SpaceGrotesk-Regular',
                fontWeight: scope === 'monthly' ? '600' : '500',
              },
            ]}
          >
            Monthly
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setScope('all_time')}
          accessibilityRole="tab"
          accessibilityState={{ selected: scope === 'all_time' }}
          style={[
            styles.segmentButton,
            {
              backgroundColor: scope === 'all_time' ? '#3ecf8e' : 'transparent',
            },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              {
                color: scope === 'all_time' ? '#121212' : colors.textSecondary,
                fontFamily: scope === 'all_time' ? 'SpaceGrotesk-Bold' : 'SpaceGrotesk-Regular',
                fontWeight: scope === 'all_time' ? '600' : '500',
              },
            ]}
          >
            All Time
          </Text>
        </Pressable>
      </View>

      <View style={styles.subtitleRow}>
        <Text style={[styles.scopeSubtitle, { color: colors.textSecondary }]}>
          {scopeSubtitle}
        </Text>
        {activeItems.length > 0 ? (
          <Text style={[styles.countSubtitle, { color: colors.textMuted }]}>
            TOP {activeItems.length}
          </Text>
        ) : null}
      </View>
    </View>
  );

  const renderLeaderboardRow = ({
    item,
    index,
  }: {
    item: NormalizedLeaderboardItem;
    index: number;
  }) => {
    const rank = index + 1;
    const isTopThree = rank <= 3;
    const isFirst = rank === 1;
    const isCurrentUser = Boolean(user?.id && item.id === user.id);
    const hasAccentBorder = isFirst || isCurrentUser;

    const statsText =
      item.upvotesCount !== null
        ? `${formatStat(item.uploadsCount, 'upload')} · ${formatStat(item.upvotesCount, 'upvote')}`
        : formatStat(item.uploadsCount, 'upload');

    const rankElement = isTopThree ? (
      <View
        style={[
          styles.topRankBadge,
          isFirst
            ? { backgroundColor: '#3ecf8e', borderColor: '#3ecf8e' }
            : { backgroundColor: colors.background, borderColor: colors.pillBorder },
        ]}
      >
        <Text
          style={[
            styles.topRankText,
            { color: isFirst ? '#121212' : colors.textPrimary },
          ]}
        >
          #{rank}
        </Text>
      </View>
    ) : (
      <Text style={[styles.rowRankText, { color: colors.textSecondary }]}>#{rank}</Text>
    );

    return (
      <View
        style={[
          isTopThree ? styles.topCard : styles.rowCard,
          {
            backgroundColor: colors.card,
            borderColor: hasAccentBorder ? '#3ecf8e' : colors.border,
          },
        ]}
      >
        {rankElement}

        <LeaderboardAvatar
          uri={item.avatarUrl}
          name={item.fullName}
          size={isTopThree ? 40 : 34}
        />

        <View style={styles.rowBody}>
          <View style={styles.headerLine}>
            <Text
              style={[
                isTopThree ? styles.topNameText : styles.rowNameText,
                { color: colors.textPrimary },
              ]}
            >
              {item.fullName}
            </Text>

            <View
              style={[
                styles.pointsPill,
                {
                  backgroundColor: isFirst ? '#3ecf8e' : colors.background,
                  borderColor: isFirst ? '#3ecf8e' : colors.pillBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.pointsPillText,
                  { color: isFirst ? '#121212' : colors.textPrimary },
                ]}
              >
                {item.points} pts
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.statsText, { color: colors.textSecondary }]}>
              {statsText}
            </Text>

            {isCurrentUser ? (
              <View
                style={[
                  styles.metaBadge,
                  { backgroundColor: '#3ecf8e', borderColor: '#3ecf8e' },
                ]}
              >
                <Text style={[styles.metaBadgeText, { color: '#121212' }]}>You</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyComponent = () => {
    if (loading) {
      return <BentoLoader text="Loading leaderboard..." />;
    }

    if (error && activeItems.length === 0) {
      return (
        <View
          style={[
            styles.emptyCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={28} color={colors.destructive} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Could not load rankings
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>{error}</Text>
          <Pressable
            onPress={() => loadLeaderboards(false)}
            style={({ pressed }) => [
              styles.retryButton,
              {
                backgroundColor: '#3ecf8e',
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.emptyCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <Ionicons name="trophy-outline" size={28} color={colors.textSecondary} />
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          No contributions recorded for this period yet
        </Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={loading ? [] : activeItems}
        keyExtractor={(item) => `${scope}-${item.id}`}
        renderItem={renderLeaderboardRow}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyComponent}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + 16,
            paddingBottom: TAB_BAR_HEIGHT + 24,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLeaderboards(true)}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
            progressViewOffset={headerHeight}
          />
        }
      />

      <Header title="Leaderboard" />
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
  controlsContainer: {
    marginBottom: 14,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 6,
    padding: 4,
    gap: 4,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 2,
  },
  scopeSubtitle: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  countSubtitle: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 0.4,
  },
  topCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    borderRadius: 6,
    marginBottom: 10,
    gap: 9,
  },
  topRankBadge: {
    minWidth: 32,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRankText: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    fontWeight: '700',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 6,
    marginBottom: 8,
    gap: 9,
  },
  rowRankText: {
    width: 26,
    fontSize: 12,
    fontFamily: MONO_FONT,
    fontWeight: '600',
    textAlign: 'center',
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  headerLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  topNameText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  rowNameText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  metaBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
  },
  metaBadgeText: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '700',
  },
  statsText: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
  },
  pointsPill: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  pointsPillText: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  emptyCard: {
    marginTop: 12,
    paddingVertical: 32,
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
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  retryButton: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 6,
  },
  retryButtonText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    color: '#121212',
  },
});
