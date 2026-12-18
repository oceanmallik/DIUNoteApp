import {
  IconAlertCircle,
  IconArrowBigUp,
  IconDownload,
  IconFileCode,
  IconFileText,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import { useArchiveTaxonomy } from '../../logic/ArchiveTaxonomyProvider';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
  deleteSubmission,
  fetchUserSubmissions,
  formatFileSize,
  getFileTypeLabel,
  isCodeFileType,
  mapSubmissionToMaterial,
  NoteMaterialItem,
} from '../../services/notesService';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export default function MyNotesScreen() {
  const router = useRouter();
  const { user, session, canUpload, refreshProfile } = useAuth();
  const { invalidateAndRefresh } = useArchiveTaxonomy();
  const { colors } = useAppTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  const [notes, setNotes] = useState<NoteMaterialItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMyNotes = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) {
        setNotes([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        setError(null);
        const rows = await fetchUserSubmissions(user.id);
        setNotes(rows.map(mapSubmissionToMaterial));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load your notes.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id]
  );

  useFocusEffect(
    useCallback(() => {
      loadMyNotes(false);
    }, [loadMyNotes])
  );

  const handleOpenNote = (item: NoteMaterialItem) => {
    if (isCodeFileType(item.fileType)) {
      router.push({
        pathname: '/CodeViewer' as any,
        params: {
          id: item.id,
          title: item.title,
          subject: item.subjectTitle,
        },
      });
      return;
    }

    if (!item.url) return;
    router.push({
      pathname: '/Viewer' as any,
      params: {
        url: item.url,
        title: item.filename,
        subject: item.subjectTitle,
        submissionId: item.id,
      },
    });
  };

  const handleDelete = (item: NoteMaterialItem) => {
    if (!session?.access_token) return;
    Alert.alert(
      'Delete Note',
      `Are you sure you want to delete "${item.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(item.id);
            try {
              await deleteSubmission({
                submissionId: item.id,
                fileType: item.fileType,
                r2Key: item.r2Key,
                accessToken: session.access_token,
              });
              setNotes((prev) => prev.filter((n) => n.id !== item.id));
              void invalidateAndRefresh({
                department: item.department,
                year: item.year,
                semester: item.semester,
                subject: item.subjectTitle,
                courseCode: item.courseCode,
                examType: item.examType,
                topic: item.topic,
              });
              refreshProfile();
            } catch (err) {
              Alert.alert(
                'Delete Failed',
                err instanceof Error ? err.message : 'Could not delete note.'
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: NoteMaterialItem }) => {
    const isCode = isCodeFileType(item.fileType);
    const typeLabel = getFileTypeLabel(item.fileType);
    const sizeLabel = formatFileSize(item.fileSizeBytes);
    const isDeleting = deletingId === item.id;

    const contextParts = [
      item.courseCode || item.subjectTitle,
      item.courseCode && item.subjectTitle ? item.subjectTitle : null,
      item.examType,
      item.topic,
    ].filter(Boolean);

    return (
      <View
        style={[
          styles.noteCard,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => handleOpenNote(item)}
          style={({ pressed }) => [
            styles.notePressable,
            pressed && { backgroundColor: colors.cardPressed },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            {isCode ? (
              <IconFileCode size={20} color={colors.activeIcon} />
            ) : (
              <IconFileText size={20} color={colors.activeIcon} />
            )}
          </View>

          <View style={styles.noteBody}>
            <Text style={[styles.noteTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {item.title}
            </Text>

            {contextParts.length > 0 ? (
              <Text
                style={[styles.noteContext, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {contextParts.join(' · ')}
              </Text>
            ) : null}

            <View style={styles.metaRow}>
              <View style={[styles.badge, { borderColor: colors.pillBorder }]}>
                <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
                  {typeLabel}
                </Text>
              </View>

              {sizeLabel ? (
                <Text style={[styles.statText, { color: colors.textMuted }]}>{sizeLabel}</Text>
              ) : null}

              <View style={styles.statPair}>
                <IconArrowBigUp size={13} color={colors.textSecondary} />
                <Text style={[styles.statText, { color: colors.textSecondary }]}>
                  {item.upvotesCount}
                </Text>
              </View>

              <View style={styles.statPair}>
                <IconDownload size={12} color={colors.textSecondary} />
                <Text style={[styles.statText, { color: colors.textSecondary }]}>
                  {item.downloadsCount}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>

        <Pressable
          onPress={() => handleDelete(item)}
          disabled={isDeleting}
          accessibilityLabel={`Delete ${item.title}`}
          style={({ pressed }) => [
            styles.deleteButton,
            {
              backgroundColor: pressed ? colors.cardPressed : colors.background,
              borderColor: colors.border,
              opacity: isDeleting ? 0.65 : 1,
            },
          ]}
        >
          {isDeleting ? (
            <ActivityIndicator size="small" color={colors.destructive} />
          ) : (
            <IconTrash size={16} color={colors.destructive} />
          )}
        </Pressable>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) {
      return <BentoLoader text="Loading your notes..." />;
    }

    if (error) {
      return (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <IconAlertCircle size={28} color={colors.destructive} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Could not load notes
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>{error}</Text>
          <Pressable
            onPress={() => loadMyNotes(false)}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    if (!user) {
      return (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <IconFileText size={28} color={colors.textSecondary} />
          <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
            Sign in required
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Sign in with Google on your Profile to view and manage your uploaded notes.
          </Text>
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
        <IconFileText size={28} color={colors.textSecondary} />
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          No uploaded notes yet
        </Text>
        <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
          Notes you submit will appear here so you can view or delete them anytime.
        </Text>
        {canUpload ? (
          <Pressable
            onPress={() => router.push('/Submit' as any)}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <IconUpload size={16} color={colors.accentText} />
            <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>
              Upload Note
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <FlatList
        data={loading ? [] : notes}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + 16,
            paddingBottom: Math.max(insets.bottom + 24, 32),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadMyNotes(true)}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
            progressViewOffset={headerHeight}
          />
        }
      />

      <Header
        title="My Notes"
        showBack={true}
        rightComponent={
          canUpload ? (
            <Pressable
              onPress={() => router.push('/Submit' as any)}
              hitSlop={8}
              style={{ padding: 4 }}
            >
              <IconUpload size={20} color={colors.activeIcon} />
            </Pressable>
          ) : null
        }
      />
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
  noteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    marginBottom: 10,
    paddingRight: 12,
    overflow: 'hidden',
  },
  notePressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteBody: {
    flex: 1,
    minWidth: 0,
  },
  noteTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    lineHeight: 19,
    marginBottom: 3,
  },
  noteContext: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  statPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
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
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
  },
  primaryBtnText: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
});
