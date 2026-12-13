import {
  IconCheck,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconFileCode,
  IconFileExport,
  IconFileText,
  IconFolder,
  IconFolderOpen,
  IconPlayerPlay,
  IconTrash,
  IconX,
} from '@tabler/icons-react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../appDesign/button';
import Header, { useHeaderHeight } from '../../appDesign/header';
import { Mountain } from '../../appDesign/texts';
import useRewardedAd from '../../hooks/useRewardedAd';
import { OfflineManager } from '../../logic/OfflineManager';
import { useAppTheme } from '../../logic/ThemeProvider';

const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

const CODE_EXTENSIONS = new Set(['c', 'cpp', 'py', 'sql']);

function getFileExtension(note) {
  const candidate = note?.filename || note?.url || '';
  const clean = candidate.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot === -1) return 'pdf';
  const ext = clean.slice(lastDot + 1).trim().toLowerCase();
  return ext || 'pdf';
}

function formatSavedDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const OfflineFileRow = ({
  note,
  colors,
  isSelectionMode,
  isSelected,
  onToggleSelect,
  onLongPress,
  onPress,
  onDelete,
  onToggleRead,
  onExport,
}) => {
  const ext = getFileExtension(note);
  const isCode = CODE_EXTENSIONS.has(ext);
  const extLabel = ext === 'cpp' ? 'C++' : ext.toUpperCase();
  const savedLabel = formatSavedDate(note.savedAt);

  return (
    <Pressable
      onPress={() => (isSelectionMode ? onToggleSelect() : onPress())}
      onLongPress={onLongPress}
      delayLongPress={280}
      style={({ pressed }) => [
        styles.fileRow,
        {
          backgroundColor: pressed ? colors.cardPressed : colors.background,
          borderColor: isSelected ? colors.accent : colors.border,
          opacity: note.read && !isSelected ? 0.7 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.fileIconBox,
          {
            backgroundColor: isSelected ? 'rgba(62, 207, 142, 0.14)' : colors.card,
            borderColor: isSelected ? colors.accent : colors.border,
          },
        ]}
      >
        {isSelected ? (
          <IconCheck size={16} color={colors.accent} />
        ) : isCode ? (
          <IconFileCode size={17} color={colors.activeIcon} />
        ) : (
          <IconFileText size={17} color={colors.activeIcon} />
        )}
      </View>

      <View style={styles.fileMain}>
        <Text
          style={[
            styles.fileTitle,
            { color: note.read && !isSelected ? colors.textSecondary : colors.textPrimary },
          ]}
          numberOfLines={2}
        >
          {note.title}
        </Text>

        <View style={styles.fileMetaRow}>
          <View style={[styles.extPill, { borderColor: colors.pillBorder }]}>
            <Text style={[styles.extText, { color: colors.textSecondary }]}>.{extLabel.toLowerCase()}</Text>
          </View>

          {savedLabel ? (
            <Text style={[styles.savedDateText, { color: colors.textMuted }]}>{savedLabel}</Text>
          ) : null}

          <Pressable
            onPress={() => {
              if (isSelectionMode) {
                onToggleSelect();
              } else {
                onToggleRead(note.url, !note.read);
              }
            }}
            hitSlop={6}
            style={[
              styles.statusPill,
              {
                backgroundColor: isSelected
                  ? colors.accent
                  : note.read
                  ? 'rgba(62, 207, 142, 0.12)'
                  : colors.card,
                borderColor: isSelected || note.read ? colors.accent : colors.pillBorder,
              },
            ]}
          >
            {isSelected ? (
              <IconCheck size={11} color={colors.accentText} />
            ) : note.read ? (
              <IconEye size={11} color={colors.activeIcon} />
            ) : (
              <IconEyeOff size={11} color={colors.textSecondary} />
            )}
            <Text
              style={[
                styles.statusPillText,
                {
                  color: isSelected
                    ? colors.accentText
                    : note.read
                    ? colors.activeIcon
                    : colors.textSecondary,
                },
              ]}
            >
              {isSelected ? 'SELECTED' : note.read ? 'READ' : 'UNREAD'}
            </Text>
          </Pressable>
        </View>
      </View>

      {!isSelectionMode ? (
        <View style={styles.fileActions}>
          <Pressable
            onPress={() => onExport(note)}
            hitSlop={6}
            accessibilityLabel={`Export ${note.title}`}
            style={({ pressed }) => [
              styles.iconActionBtn,
              {
                backgroundColor: pressed ? colors.cardPressed : colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <IconFileExport size={15} color={colors.activeIcon} />
          </Pressable>

          <Pressable
            onPress={() => onDelete(note.url)}
            hitSlop={6}
            accessibilityLabel={`Delete ${note.title}`}
            style={({ pressed }) => [
              styles.iconActionBtn,
              {
                backgroundColor: pressed ? colors.cardPressed : colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <IconTrash size={15} color={colors.destructive} />
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
};

const SubjectFolderSection = ({
  subject,
  subjectNotes,
  isOpen,
  onToggle,
  colors,
  isSelectionMode,
  selectedNotes,
  onToggleSelect,
  onSelectNote,
  onOpenNote,
  onDeleteNote,
  onToggleRead,
  onExportNote,
}) => {
  const rotation = useRef(new Animated.Value(isOpen ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(rotation, {
      toValue: isOpen ? 1 : 0,
      duration: 160,
      useNativeDriver: true,
    }).start();
  }, [isOpen, rotation]);

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  const unreadCount = subjectNotes.filter((n) => !n.read).length;

  return (
    <View
      style={[
        styles.folderCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [
          styles.folderHeader,
          pressed && { backgroundColor: colors.cardPressed },
        ]}
      >
        <View
          style={[
            styles.folderIconBox,
            {
              backgroundColor: isOpen ? 'rgba(62, 207, 142, 0.14)' : colors.background,
              borderColor: isOpen ? colors.accent : colors.border,
            },
          ]}
        >
          {isOpen ? (
            <IconFolderOpen size={18} color={colors.activeIcon} />
          ) : (
            <IconFolder size={18} color={colors.textSecondary} />
          )}
        </View>

        <View style={styles.folderTitleWrap}>
          <Text
            style={[
              styles.folderTitle,
              { color: isOpen ? colors.textPrimary : colors.textPrimary },
            ]}
            numberOfLines={1}
          >
            {subject}
          </Text>
          <Text style={[styles.folderMeta, { color: colors.textSecondary }]}>
            {subjectNotes.length} {subjectNotes.length === 1 ? 'file' : 'files'}
            {unreadCount > 0 ? ` · ${unreadCount} unread` : ''}
          </Text>
        </View>

        <View style={[styles.folderCountBadge, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.folderCountText, { color: colors.textSecondary }]}>
            {subjectNotes.length}
          </Text>
        </View>

        <Animated.View style={{ transform: [{ rotate }] }}>
          <IconChevronRight size={18} color={isOpen ? colors.activeIcon : colors.textSecondary} />
        </Animated.View>
      </Pressable>

      {isOpen ? (
        <View style={[styles.folderBody, { borderTopColor: colors.border }]}>
          {subjectNotes.map((note) => (
            <OfflineFileRow
              key={note.id}
              note={note}
              colors={colors}
              isSelectionMode={isSelectionMode}
              isSelected={selectedNotes.includes(note.url)}
              onToggleSelect={() => onToggleSelect(note.url)}
              onLongPress={() => onSelectNote(note.url)}
              onPress={() => onOpenNote(note)}
              onDelete={onDeleteNote}
              onToggleRead={onToggleRead}
              onExport={onExportNote}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default function SavedNotes() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = 100;

  const [activeTab, setActiveTab] = useState('All');
  const [notes, setNotes] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [openFolders, setOpenFolders] = useState({});
  const [selectedNotes, setSelectedNotes] = useState([]);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState(null);
  const [exportConfirmTarget, setExportConfirmTarget] = useState(null);
  const [exportSuccessVisible, setExportSuccessVisible] = useState(false);
  const initializedFoldersRef = useRef(false);

  const isSelectionMode = selectedNotes.length > 0;
  const { showAd, loaded: adLoaded } = useRewardedAd();

  const loadNotes = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await OfflineManager.getSavedNotes();
      data.sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
      setNotes(data);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadNotes(false);
    }, [loadNotes])
  );

  const counts = useMemo(() => {
    let read = 0;
    let unread = 0;
    for (const n of notes) {
      if (n.read) read += 1;
      else unread += 1;
    }
    return { all: notes.length, read, unread };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      if (activeTab === 'Read') return note.read;
      if (activeTab === 'Unread') return !note.read;
      return true;
    });
  }, [activeTab, notes]);

  const subjectFolders = useMemo(() => {
    const groups = {};
    for (const note of filteredNotes) {
      const subject =
        note.subject && note.subject !== 'Uncategorized' ? note.subject : 'Other Notes';
      if (!groups[subject]) groups[subject] = [];
      groups[subject].push(note);
    }
    return Object.entries(groups).sort(([a], [b]) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [filteredNotes]);

  useEffect(() => {
    if (subjectFolders.length > 0 && !initializedFoldersRef.current) {
      initializedFoldersRef.current = true;
      setOpenFolders({ [subjectFolders[0][0]]: true });
    }
  }, [subjectFolders]);

  const toggleFolder = (subject) => {
    setOpenFolders((prev) => ({
      ...prev,
      [subject]: !prev[subject],
    }));
  };

  const toggleNoteSelection = (url) => {
    setSelectedNotes((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleSelectNote = (url) => {
    setSelectedNotes((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const markSelectedAsRead = async (isRead) => {
    await OfflineManager.toggleReadStatus(selectedNotes, isRead);
    setSelectedNotes([]);
    loadNotes(false);
  };

  const toggleRead = async (url, isRead) => {
    await OfflineManager.toggleReadStatus([url], isRead);
    loadNotes(false);
  };

  const confirmDelete = async () => {
    if (deleteConfirmTarget === 'bulk') {
      for (const url of selectedNotes) {
        await OfflineManager.deleteNote(url);
      }
      setSelectedNotes([]);
    } else if (deleteConfirmTarget) {
      await OfflineManager.deleteNote(deleteConfirmTarget);
    }
    setDeleteConfirmTarget(null);
    loadNotes(false);
  };

  const handleExportConfirm = () => {
    if (!exportConfirmTarget) return;
    const target = exportConfirmTarget;
    setExportConfirmTarget(null);

    showAd(async () => {
      if (Platform.OS === 'android') {
        try {
          const permissions =
            await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
          if (permissions.granted) {
            const fileContent = await FileSystem.readAsStringAsync(target.localUri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const newFileUri = await FileSystem.StorageAccessFramework.createFileAsync(
              permissions.directoryUri,
              target.filename || 'export.pdf',
              'application/pdf'
            );
            await FileSystem.writeAsStringAsync(newFileUri, fileContent, {
              encoding: FileSystem.EncodingType.Base64,
            });
            setExportSuccessVisible(true);
          } else {
            Alert.alert('Permission Denied', 'Folder permission is required to save the file.');
          }
        } catch (e) {
          Alert.alert('Error', 'Failed to save the file to the selected folder.');
          console.error(e);
        }
      } else {
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(target.localUri, {
            dialogTitle: 'Export PDF to File Manager',
            UTI: 'com.adobe.pdf',
            mimeType: 'application/pdf',
          });
        } else {
          Alert.alert('Error', 'Sharing is not available on your device');
        }
      }
    });
  };

  const tabs = [
    { key: 'All', label: `All (${counts.all})` },
    { key: 'Unread', label: `Unread (${counts.unread})` },
    { key: 'Read', label: `Read (${counts.read})` },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header title="Offline Library" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: headerHeight + 14, paddingBottom: tabBarHeight + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadNotes(true)}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.card}
            progressViewOffset={headerHeight}
          />
        }
      >
        {/* Segmented Filter Switcher */}
        <View
          style={[
            styles.segmentedTrack,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {tabs.map(({ key, label }) => {
            const isActive = activeTab === key;
            return (
              <Pressable
                key={key}
                onPress={() => setActiveTab(key)}
                style={[
                  styles.segmentButton,
                  { backgroundColor: isActive ? colors.accent : 'transparent' },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color: isActive ? colors.accentText : colors.textSecondary,
                      fontFamily: isActive ? 'SpaceGrotesk-Bold' : 'SpaceGrotesk-Regular',
                      fontWeight: isActive ? '600' : '500',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {notes.length > 0 ? (
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: colors.textMuted }]}>
              {subjectFolders.length} {subjectFolders.length === 1 ? 'FOLDER' : 'FOLDERS'} ·{' '}
              {filteredNotes.length} {filteredNotes.length === 1 ? 'FILE' : 'FILES'}
            </Text>
            {subjectFolders.length > 1 ? (
              <Pressable
                onPress={() => {
                  const anyOpen = subjectFolders.some(([subj]) => openFolders[subj]);
                  if (anyOpen) {
                    setOpenFolders({});
                  } else {
                    const next = {};
                    subjectFolders.forEach(([subj]) => {
                      next[subj] = true;
                    });
                    setOpenFolders(next);
                  }
                }}
              >
                <Text style={[styles.expandAllText, { color: colors.activeIcon }]}>
                  {subjectFolders.some(([subj]) => openFolders[subj])
                    ? 'Collapse all'
                    : 'Expand all'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {notes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <IconFolder size={34} color={colors.textSecondary} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No offline notes yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Download PDFs from any subject to read them offline, organized here by subject folder.
            </Text>
          </View>
        ) : subjectFolders.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <IconFileText size={30} color={colors.textSecondary} />
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
              No {activeTab.toLowerCase()} notes
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Switch the filter above to see your other saved files.
            </Text>
          </View>
        ) : (
          <>
            {subjectFolders.map(([subject, subjectNotes]) => (
              <SubjectFolderSection
                key={subject}
                subject={subject}
                subjectNotes={subjectNotes}
                isOpen={Boolean(openFolders[subject])}
                onToggle={() => toggleFolder(subject)}
                colors={colors}
                isSelectionMode={isSelectionMode}
                selectedNotes={selectedNotes}
                onToggleSelect={toggleNoteSelection}
                onSelectNote={handleSelectNote}
                onOpenNote={(note) =>
                  router.push(
                    `/Viewer?url=${encodeURIComponent(note.url)}&title=${encodeURIComponent(
                      note.title
                    )}&subject=${encodeURIComponent(note.subject || 'Saved Note')}`
                  )
                }
                onDeleteNote={(url) => setDeleteConfirmTarget(url)}
                onToggleRead={toggleRead}
                onExportNote={(noteData) => setExportConfirmTarget(noteData)}
              />
            ))}

            {isSelectionMode ? (
              <View
                style={[
                  styles.selectionCard,
                  { backgroundColor: colors.card, borderColor: colors.accent },
                ]}
              >
                <Text style={[styles.selectionTitle, { color: colors.textPrimary }]}>
                  {selectedNotes.length} {selectedNotes.length === 1 ? 'Note' : 'Notes'} Selected
                </Text>

                <View style={styles.selectionRow}>
                  <View style={styles.flexOne}>
                    <AppButton
                      title="Mark Read"
                      icon={IconEye}
                      variant="primary"
                      onPress={() => markSelectedAsRead(true)}
                      style={{ width: '100%', backgroundColor: colors.accent }}
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <AppButton
                      title="Mark Unread"
                      icon={IconEyeOff}
                      variant="secondary"
                      onPress={() => markSelectedAsRead(false)}
                      style={{ width: '100%' }}
                    />
                  </View>
                </View>

                <View style={styles.selectionRow}>
                  <View style={styles.flexOne}>
                    <AppButton
                      title="Delete"
                      icon={IconTrash}
                      variant="destructive"
                      onPress={() => setDeleteConfirmTarget('bulk')}
                      style={{ width: '100%' }}
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <AppButton
                      title="Cancel"
                      icon={IconX}
                      variant="secondary"
                      onPress={() => setSelectedNotes([])}
                      style={{ width: '100%' }}
                    />
                  </View>
                </View>
              </View>
            ) : (
              <Text style={[styles.tipText, { color: colors.textMuted }]}>
                Long press a file for bulk read/delete actions
              </Text>
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={deleteConfirmTarget !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDeleteConfirmTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.innerGlowCard,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
            ]}
          >
            <View
              style={[
                styles.modalIconWrap,
                { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <IconTrash size={28} color={colors.destructive} />
            </View>
            <Mountain
              title="Delete Note?"
              style={[styles.modalTitleConfirm, { color: colors.textPrimary }]}
            />
            <Text style={[styles.modalTextConfirm, { color: colors.textSecondary }]}>
              {deleteConfirmTarget === 'bulk'
                ? `Are you sure you want to delete these ${selectedNotes.length} notes?`
                : 'Are you sure you want to delete this note?'}
            </Text>
            <View style={styles.actionGridInner}>
              <AppButton
                title="Yes, Delete it"
                icon={IconTrash}
                variant="destructive"
                onPress={confirmDelete}
                style={styles.fullWidthButton}
              />
              <AppButton
                title="Cancel"
                icon={IconX}
                variant="secondary"
                onPress={() => setDeleteConfirmTarget(null)}
                style={styles.fullWidthButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={exportConfirmTarget !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setExportConfirmTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.innerGlowCard,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
            ]}
          >
            <View
              style={[
                styles.modalIconWrap,
                { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <IconFileExport size={28} color={colors.activeIcon} />
            </View>
            <Mountain
              title="Export File"
              style={[styles.modalTitleConfirm, { color: colors.textPrimary }]}
            />
            <Text style={[styles.modalTextConfirm, { color: colors.textSecondary }]}>
              A short video ad will play to support the app. After it finishes, you can save the PDF
              to your device.
            </Text>
            <View style={styles.actionGridInner}>
              <AppButton
                title={adLoaded ? 'Watch Ad & Export' : 'Loading Ad...'}
                icon={IconPlayerPlay}
                onPress={handleExportConfirm}
                disabled={!adLoaded}
                style={styles.fullWidthButton}
              />
              <AppButton
                title="Cancel"
                icon={IconX}
                variant="secondary"
                onPress={() => setExportConfirmTarget(null)}
                style={styles.fullWidthButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={exportSuccessVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setExportSuccessVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.innerGlowCard,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderWidth: 1 },
            ]}
          >
            <View
              style={[
                styles.modalIconWrap,
                { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <IconCheck size={28} color={colors.activeIcon} />
            </View>
            <Mountain
              title="Export Successful!"
              style={[styles.modalTitleConfirm, { color: colors.textPrimary }]}
            />
            <Text style={[styles.modalTextConfirm, { color: colors.textSecondary }]}>
              Your PDF file has been safely exported to your device&apos;s folder.
            </Text>
            <View style={styles.actionGridInner}>
              <AppButton
                title="Awesome"
                icon={IconCheck}
                onPress={() => setExportSuccessVisible(false)}
                style={styles.fullWidthButton}
              />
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
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexGrow: 1,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 6,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  summaryText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 0.4,
  },
  expandAllText: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  folderCard: {
    borderWidth: 1,
    borderRadius: 6,
    marginBottom: 12,
    overflow: 'hidden',
  },
  folderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  folderIconBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  folderTitle: {
    fontSize: 15,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  folderMeta: {
    fontSize: 12,
    fontFamily: 'SpaceGrotesk-Regular',
    marginTop: 1,
  },
  folderCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  folderCountText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  folderBody: {
    borderTopWidth: 1,
    padding: 10,
    gap: 8,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderRadius: 6,
    gap: 10,
  },
  fileIconBox: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileMain: {
    flex: 1,
    minWidth: 0,
  },
  fileTitle: {
    fontSize: 14,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
    lineHeight: 19,
    marginBottom: 5,
  },
  fileMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  extPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  extText: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  savedDateText: {
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '600',
  },
  fileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    marginTop: 12,
    paddingVertical: 36,
    paddingHorizontal: 22,
    borderWidth: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'SpaceGrotesk-Bold',
    fontWeight: '600',
  },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: 'SpaceGrotesk-Regular',
    textAlign: 'center',
    lineHeight: 19,
  },
  selectionCard: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 14,
    marginTop: 8,
    gap: 10,
  },
  selectionTitle: {
    fontFamily: 'SpaceGrotesk-Bold',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  selectionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tipText: {
    fontFamily: 'SpaceGrotesk-Regular',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  innerGlowCard: {
    width: '100%',
    borderRadius: 6,
    padding: 24,
    alignItems: 'center',
  },
  modalIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitleConfirm: {
    fontFamily: 'SpaceGrotesk-Bold',
    fontSize: 22,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalTextConfirm: {
    fontFamily: 'SpaceGrotesk-Regular',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  actionGridInner: {
    width: '100%',
    gap: 12,
  },
  fullWidthButton: {
    width: '100%',
  },
});
