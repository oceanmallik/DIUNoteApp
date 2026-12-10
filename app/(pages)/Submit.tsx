import {
    IconAlertCircle,
    IconCheck,
    IconChevronDown,
    IconFileCode,
    IconFileText,
    IconInfoCircle,
    IconSend,
    IconUpload,
    IconUserCheck,
    IconX,
} from '@tabler/icons-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../appDesign/button';
import Header, { useHeaderHeight } from '../../appDesign/header.js';
import { BentoLoader } from '../../appDesign/loader';
import { Mountain, Tree } from '../../appDesign/texts';
import { useAuth } from '../../logic/AuthProvider';
import { useAppTheme } from '../../logic/ThemeProvider';
import {
    fetchSubjectsAndSubmissions,
    formatFileSize,
    getDistinctDepartments,
    invalidateNotesCache,
    isCodeFileType,
    SubjectRow,
} from '../../services/notesService';
import { supabase, WORKER_URL } from '../../services/supabase';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
const SEMESTERS = ['1st Semester', '2nd Semester', '3rd Semester'];
const EXAM_TYPES = ['Midterm', 'Final'] as const;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'c', 'cpp', 'py', 'sql']);
const MAX_CODE_BYTES = 200 * 1024;
const MAX_PDF_BYTES = 15 * 1024 * 1024;

interface PickerOption<T = string> {
    label: string;
    value: T;
}

function getFileExtension(fileName: string): string {
    const idx = fileName.lastIndexOf('.');
    if (idx === -1) return '';
    return fileName.slice(idx + 1).trim().toLowerCase();
}

const DropdownButton = ({
    label,
    value,
    onPress,
    disabled,
    colors,
}: {
    label: string;
    value?: string | null;
    onPress: () => void;
    disabled?: boolean;
    colors: any;
}) => {
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const handlePressIn = () => {
        if (!disabled) Animated.spring(scaleAnim, { toValue: 0.97, useNativeDriver: true }).start();
    };
    const handlePressOut = () => {
        if (!disabled) Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
    };

    return (
        <View style={styles.inputGroup}>
            <Tree title={label} style={[styles.label, { color: colors.textSecondary }]} />
            <AnimatedPressable
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                onPress={disabled ? undefined : onPress}
                style={[
                    styles.dropdownBtn,
                    { backgroundColor: colors.card, borderColor: colors.border, transform: [{ scale: scaleAnim }] },
                    disabled && { opacity: 0.5, backgroundColor: 'transparent' },
                ]}
            >
                <Text style={[styles.dropdownText, { color: value ? colors.textPrimary : colors.textSecondary }]}>
                    {value || `Select ${label}...`}
                </Text>
                <IconChevronDown color={disabled ? colors.textSecondary : colors.textPrimary} size={20} />
            </AnimatedPressable>
        </View>
    );
};

export default function SubmitScreen() {
    const router = useRouter();
    const headerHeight = useHeaderHeight();
    const insets = useSafeAreaInsets();
    const { colors, activeTheme } = useAppTheme();
    const { user, session, initialized, canUpload, isNonDiuUser, signInWithGoogle, refreshProfile, authLoading } =
        useAuth();

    const [subjectsList, setSubjectsList] = useState<SubjectRow[]>([]);
    const [isFetchingData, setIsFetchingData] = useState(true);
    const [isUploading, setIsUploading] = useState(false);

    const [department, setDepartment] = useState<string>('');
    const [year, setYear] = useState<string>('');
    const [semester, setSemester] = useState<string>('');
    const [selectedSubject, setSelectedSubject] = useState<SubjectRow | null>(null);
    const [examType, setExamType] = useState<'Midterm' | 'Final'>('Midterm');
    const [topic, setTopic] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [selectedFile, setSelectedFile] = useState<{
        uri: string;
        name: string;
        size: number;
        ext: string;
    } | null>(null);

    const [modalVisible, setModalVisible] = useState(false);
    const [infoModalVisible, setInfoModalVisible] = useState(false);
    const [modalTitle, setModalTitle] = useState('');
    const [modalData, setModalData] = useState<PickerOption<any>[]>([]);
    const [onSelectCallback, setOnSelectCallback] = useState<(opt: PickerOption<any>) => void>(() => () => {});

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                const { subjects } = await fetchSubjectsAndSubmissions();
                if (mounted) setSubjectsList(subjects);
            } catch {
                Alert.alert('Connection Error', 'Could not load subjects from Supabase.');
            } finally {
                if (mounted) setIsFetchingData(false);
            }
        };
        load();
        return () => {
            mounted = false;
        };
    }, []);

    const departmentOptions = useMemo(() => {
        return getDistinctDepartments(subjectsList).map((d) => ({ label: d, value: d }));
    }, [subjectsList]);

    const filteredSubjects = useMemo(() => {
        if (!department || !year || !semester) return [];
        return subjectsList.filter(
            (s) =>
                s.department.trim().toLowerCase() === department.trim().toLowerCase() &&
                s.year.trim().toLowerCase() === year.trim().toLowerCase() &&
                s.semester.trim().toLowerCase() === semester.trim().toLowerCase()
        );
    }, [subjectsList, department, year, semester]);

    const openPicker = <T,>(pickerTitle: string, options: PickerOption<T>[], onSelect: (opt: PickerOption<T>) => void) => {
        setModalTitle(pickerTitle);
        setModalData(options);
        setOnSelectCallback(() => (item: PickerOption<T>) => {
            onSelect(item);
            setModalVisible(false);
        });
        setModalVisible(true);
    };

    const openDepartmentPicker = () => {
        openPicker('Select Department', departmentOptions, (opt) => {
            setDepartment(opt.value);
            setYear('');
            setSemester('');
            setSelectedSubject(null);
        });
    };

    const openYearPicker = () => {
        if (!department) return Alert.alert('Hold on', 'Please select a department first.');
        openPicker(
            'Select Year',
            YEARS.map((y) => ({ label: y, value: y })),
            (opt) => {
                setYear(opt.value);
                setSemester('');
                setSelectedSubject(null);
            }
        );
    };

    const openSemesterPicker = () => {
        if (!year) return Alert.alert('Hold on', 'Please select a year first.');
        openPicker(
            'Select Semester',
            SEMESTERS.map((s) => ({ label: s, value: s })),
            (opt) => {
                setSemester(opt.value);
                setSelectedSubject(null);
            }
        );
    };

    const openSubjectPicker = () => {
        if (!semester) return Alert.alert('Hold on', 'Please select a semester first.');
        if (filteredSubjects.length === 0) {
            return Alert.alert('No Subjects', `No subjects found for ${department} • ${year} • ${semester}.`);
        }
        const options: PickerOption<SubjectRow>[] = filteredSubjects.map((sub) => ({
            label: `${sub.course_code}: ${sub.subject_name}`,
            value: sub,
        }));
        openPicker('Select Subject', options, (opt) => {
            setSelectedSubject(opt.value);
        });
    };

    const pickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                copyToCacheDirectory: true,
                type: ['application/pdf', 'text/*', '*/*'],
            });

            if (result.canceled || !result.assets || result.assets.length === 0) return;

            const asset = result.assets[0];
            const ext = getFileExtension(asset.name);
            if (!ALLOWED_EXTENSIONS.has(ext)) {
                Alert.alert('Unsupported File', 'Please select a .pdf, .c, .cpp, .py, or .sql file.');
                return;
            }

            let resolvedSize = asset.size ?? 0;
            if (!resolvedSize) {
                const info = await FileSystem.getInfoAsync(asset.uri);
                if (info.exists && 'size' in info && typeof info.size === 'number') {
                    resolvedSize = info.size;
                }
            }

            if (ext === 'pdf' && resolvedSize > MAX_PDF_BYTES) {
                Alert.alert('File Too Large', 'PDF files must be 15 MB or smaller.');
                return;
            }
            if (isCodeFileType(ext) && resolvedSize > MAX_CODE_BYTES) {
                Alert.alert('File Too Large', 'Source code files (.c, .cpp, .py, .sql) must be 200 KB or smaller.');
                return;
            }

            setSelectedFile({
                uri: asset.uri,
                name: asset.name,
                size: resolvedSize,
                ext,
            });
        } catch (err: any) {
            Alert.alert('File Selection Failed', err?.message || 'Could not select the file.');
        }
    };

    const handleUpload = async () => {
        if (!session?.user?.id || !session.access_token) {
            Alert.alert('Authentication Required', 'Please sign in with your @diu.edu.bd Google account.');
            return;
        }
        if (!canUpload) {
            Alert.alert('Restricted', 'Uploading requires a @diu.edu.bd account.');
            return;
        }
        if (!department || !year || !semester || !selectedSubject || !examType || !topic.trim() || !title.trim() || !selectedFile) {
            Alert.alert('Missing Fields', 'Please complete all required fields and attach a supported file.');
            return;
        }

        const ext = selectedFile.ext;
        if (!ALLOWED_EXTENSIONS.has(ext)) {
            Alert.alert('Unsupported File', 'Only .pdf, .c, .cpp, .py, and .sql files are allowed.');
            return;
        }

        setIsUploading(true);
        try {
            const cleanTopic = topic.trim();
            const cleanTitle = title.trim();
            const cleanDescription = description.trim() || null;

            if (isCodeFileType(ext)) {
                // Path A: Code files (.c, .cpp, .py, .sql)
                if (selectedFile.size > MAX_CODE_BYTES) {
                    throw new Error('Code files cannot exceed 200 KB.');
                }

                const codeContent = await FileSystem.readAsStringAsync(selectedFile.uri, {
                    encoding: FileSystem.EncodingType.UTF8,
                });

                const { error: insertError } = await supabase.from('submissions').insert({
                    user_id: session.user.id,
                    title: cleanTitle,
                    course_code: selectedSubject.course_code,
                    description: cleanDescription,
                    file_type: ext,
                    code_content: codeContent,
                    file_size_bytes: selectedFile.size,
                    department,
                    year,
                    semester,
                    subject: selectedSubject.subject_name,
                    exam_type: examType,
                    topic: cleanTopic,
                });

                if (insertError) throw new Error(insertError.message);
            } else {
                // Path B: PDF files (.pdf) via Gatekeeper Worker -> Cloudflare R2 -> Supabase
                if (selectedFile.size > MAX_PDF_BYTES) {
                    throw new Error('PDF files cannot exceed 15 MB.');
                }

                const gatekeeperRes = await fetch(WORKER_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({
                        fileName: selectedFile.name,
                        fileSize: selectedFile.size,
                        department,
                        year,
                        semester,
                        subject: selectedSubject.subject_name,
                        examType,
                        topic: cleanTopic,
                    }),
                });

                const gatekeeperJson = await gatekeeperRes.json().catch(() => ({}));
                if (gatekeeperRes.status !== 200) {
                    throw new Error(gatekeeperJson?.error || `Upload authorization failed (${gatekeeperRes.status}).`);
                }

                const { uploadUrl, r2Key } = gatekeeperJson;
                if (!uploadUrl || !r2Key) {
                    throw new Error('Invalid upload response from gatekeeper.');
                }

                const uploadResult = await FileSystem.uploadAsync(uploadUrl, selectedFile.uri, {
                    httpMethod: 'PUT',
                    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
                    headers: {
                        'Content-Type': 'application/pdf',
                    },
                });

                if (uploadResult.status !== 200 && uploadResult.status !== 204) {
                    throw new Error(`PDF upload failed with status ${uploadResult.status}.`);
                }

                const { error: insertError } = await supabase.from('submissions').insert({
                    user_id: session.user.id,
                    title: cleanTitle,
                    course_code: selectedSubject.course_code,
                    description: cleanDescription,
                    file_type: 'pdf',
                    r2_key: r2Key,
                    file_size_bytes: selectedFile.size,
                    department,
                    year,
                    semester,
                    subject: selectedSubject.subject_name,
                    exam_type: examType,
                    topic: cleanTopic,
                });

                if (insertError) throw new Error(insertError.message);
            }

            invalidateNotesCache();
            await Promise.all([fetchSubjectsAndSubmissions(true).catch(() => {}), refreshProfile()]);

            Alert.alert('Upload Successful', 'Your resource is now live for students to browse!', [
                {
                    text: 'Done',
                    onPress: () => router.back(),
                },
            ]);
        } catch (err: any) {
            Alert.alert('Upload Failed', err?.message || 'An unexpected error occurred.');
        } finally {
            setIsUploading(false);
        }
    };

    const showForm = Boolean(initialized && user && !isNonDiuUser && !isFetchingData);
    const isReady =
        Boolean(department && year && semester && selectedSubject && examType && topic.trim() && title.trim() && selectedFile) &&
        !isUploading;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <Stack.Screen options={{ headerShown: false }} />

            <KeyboardAvoidingView
                style={styles.flexOne}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={[
                        styles.scrollContent,
                        { paddingTop: headerHeight + 12, paddingBottom: Math.max(insets.bottom + 110, 120) },
                    ]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                <Mountain title="Upload Resource" style={[styles.pageTitle, { color: colors.textPrimary }]} />
                <Tree
                    title="Share PDFs or source code (.c, .cpp, .py, .sql) with DIU students."
                    style={[styles.subtitle, { color: colors.textSecondary }]}
                />

                {!initialized ? (
                    <BentoLoader text="Checking session..." />
                ) : !user ? (
                    <View style={[styles.noticeBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <IconAlertCircle color={colors.accent} size={40} />
                        <Mountain title="Sign in Required" style={{ color: colors.textPrimary, marginTop: 10, textAlign: 'center' }} />
                        <Tree
                            title="Browsing is open to everyone, while uploading requires a @diu.edu.bd Google account."
                            style={{ textAlign: 'center', marginTop: 5, color: colors.textSecondary }}
                        />
                        <AppButton
                            link={undefined}
                            icon={IconUserCheck}
                            title={authLoading ? 'Signing in...' : 'Sign in with Google'}
                            onPress={() =>
                                signInWithGoogle().catch((e) => Alert.alert('Login Failed', e?.message || 'Error'))
                            }
                            style={{ marginTop: 20, borderRadius: 16, width: '100%' }}
                        />
                    </View>
                ) : isNonDiuUser ? (
                    <View style={[styles.noticeBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <IconAlertCircle color="#FF4444" size={40} />
                        <Mountain title="DIU Email Required" style={{ color: '#FF4444', marginTop: 10, textAlign: 'center' }} />
                        <Tree
                            title="Browsing is open to everyone, while uploading requires a @diu.edu.bd Google account."
                            style={{ textAlign: 'center', marginTop: 5, color: colors.textSecondary }}
                        />
                        <AppButton
                            link={undefined}
                            icon={undefined}
                            title="Go Back"
                            variant="secondary"
                            onPress={() => router.back()}
                            style={{ marginTop: 20, borderRadius: 16, width: '100%' }}
                        />
                    </View>
                ) : isFetchingData ? (
                    <BentoLoader text="Loading curriculum..." />
                ) : (
                    <View style={styles.formContainer}>
                        <DropdownButton label="Department" value={department} onPress={openDepartmentPicker} colors={colors} />
                        <DropdownButton
                            label="Year"
                            value={year}
                            onPress={openYearPicker}
                            disabled={!department}
                            colors={colors}
                        />
                        <DropdownButton
                            label="Semester"
                            value={semester}
                            onPress={openSemesterPicker}
                            disabled={!year}
                            colors={colors}
                        />
                        <DropdownButton
                            label="Subject"
                            value={selectedSubject ? `${selectedSubject.course_code}: ${selectedSubject.subject_name}` : null}
                            onPress={openSubjectPicker}
                            disabled={!semester}
                            colors={colors}
                        />

                        <View style={styles.inputGroup}>
                            <Tree title="Exam Type" style={[styles.label, { color: colors.textSecondary }]} />
                            <View style={[styles.segmentedContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                {EXAM_TYPES.map((opt) => {
                                    const active = examType === opt;
                                    return (
                                        <Pressable
                                            key={opt}
                                            style={({ pressed }) => [
                                                styles.segmentBtn,
                                                active && { backgroundColor: colors.accent },
                                                pressed && { opacity: 0.75 },
                                            ]}
                                            onPress={() => setExamType(opt)}
                                        >
                                            <Text
                                                style={[
                                                    styles.segmentText,
                                                    {
                                                        color: active
                                                            ? activeTheme === 'dark'
                                                                ? '#02090C'
                                                                : '#FFFFFF'
                                                            : colors.textPrimary,
                                                    },
                                                ]}
                                            >
                                                {opt}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>

                        <View style={styles.inputGroup}>
                            <Tree title="Topic *" style={[styles.label, { color: colors.textSecondary }]} />
                            <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <TextInput
                                    style={[styles.textInput, { color: colors.textPrimary }]}
                                    value={topic}
                                    onChangeText={setTopic}
                                    placeholder="e.g., Booth's Algorithm"
                                    placeholderTextColor={colors.textSecondary}
                                    selectionColor={colors.accent}
                                />
                            </View>
                        </View>

                        <View style={styles.inputGroup}>
                            <Tree title="Title *" style={[styles.label, { color: colors.textSecondary }]} />
                            <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <TextInput
                                    style={[styles.textInput, { color: colors.textPrimary }]}
                                    value={title}
                                    onChangeText={setTitle}
                                    placeholder="e.g., Booth's Algorithm Lecture Notes"
                                    placeholderTextColor={colors.textSecondary}
                                    selectionColor={colors.accent}
                                />
                            </View>
                        </View>

                        <View style={styles.inputGroup}>
                            <Tree title="Description (Optional)" style={[styles.label, { color: colors.textSecondary }]} />
                            <View style={[styles.inputBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <TextInput
                                    style={[styles.textInput, { color: colors.textPrimary, minHeight: 68 }]}
                                    value={description}
                                    onChangeText={setDescription}
                                    placeholder="Brief notes about this file..."
                                    placeholderTextColor={colors.textSecondary}
                                    selectionColor={colors.accent}
                                    multiline={true}
                                    textAlignVertical="top"
                                />
                            </View>
                        </View>

                        <View style={styles.inputGroup}>
                            <Tree title="Select File *" style={[styles.label, { color: colors.textSecondary }]} />
                            <Pressable
                                style={({ pressed }) => [
                                    styles.fileBox,
                                    {
                                        backgroundColor:
                                            activeTheme === 'dark' ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                                        borderColor: selectedFile ? colors.accent : colors.border,
                                        borderStyle: selectedFile ? 'solid' : 'dashed',
                                    },
                                    pressed && { opacity: 0.85 },
                                ]}
                                onPress={pickDocument}
                            >
                                {selectedFile ? (
                                    <View style={styles.fileBoxInner}>
                                        <View style={[styles.fileIconWrapper, { backgroundColor: colors.accent }]}>
                                            {isCodeFileType(selectedFile.ext) ? (
                                                <IconFileCode color={activeTheme === 'dark' ? '#02090C' : '#FFF'} size={26} />
                                            ) : (
                                                <IconFileText color={activeTheme === 'dark' ? '#02090C' : '#FFF'} size={26} />
                                            )}
                                        </View>
                                        <View style={styles.fileTextContainer}>
                                            <Text
                                                style={[styles.fileName, { color: colors.textPrimary }]}
                                                numberOfLines={1}
                                            >
                                                {selectedFile.name}
                                            </Text>
                                            <Tree
                                                title={`${selectedFile.ext.toUpperCase()} • ${
                                                    formatFileSize(selectedFile.size) || `${selectedFile.size} B`
                                                } • Tap to change`}
                                                style={[styles.fileSize, { color: colors.accent }]}
                                            />
                                        </View>
                                        <Pressable onPress={() => setSelectedFile(null)} style={styles.clearFileBtn}>
                                            <IconX color="#FF4444" size={20} />
                                        </Pressable>
                                    </View>
                                ) : (
                                    <View style={styles.fileBoxInnerCenter}>
                                        <View
                                            style={[
                                                styles.uploadIconCircle,
                                                { backgroundColor: colors.card, borderColor: colors.border },
                                            ]}
                                        >
                                            <IconUpload color={colors.accent} size={30} />
                                        </View>
                                        <Mountain title="Tap to choose a file" style={[styles.browseText, { color: colors.textPrimary }]} />
                                        <Tree
                                            title="PDF (max 15 MB) or .c, .cpp, .py, .sql (max 200 KB)"
                                            style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2, textAlign: 'center' }}
                                        />
                                    </View>
                                )}
                            </Pressable>
                        </View>
                    </View>
                )}
            </ScrollView>

            {showForm && (
                <View
                    style={[
                        styles.footerBar,
                        {
                            backgroundColor: colors.background,
                            borderTopColor: colors.border,
                            paddingBottom: Math.max(insets.bottom + 12, 18),
                        },
                    ]}
                >
                    <Pressable
                        style={({ pressed }) => [
                            styles.submitButton,
                            {
                                backgroundColor: isReady
                                    ? colors.accent
                                    : activeTheme === 'dark'
                                    ? '#132A31'
                                    : '#D8D4CD',
                                opacity: pressed ? 0.85 : 1,
                            },
                        ]}
                        onPress={handleUpload}
                        disabled={isUploading}
                    >
                        {isUploading ? (
                            <View style={styles.uploadingRow}>
                                <ActivityIndicator color={activeTheme === 'dark' ? '#02090C' : '#FFFFFF'} size="small" />
                                <Text
                                    style={[
                                        styles.submitButtonText,
                                        { color: activeTheme === 'dark' ? '#02090C' : '#FFFFFF' },
                                    ]}
                                >
                                    Uploading...
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.uploadingRow}>
                                <IconUpload
                                    color={
                                        isReady
                                            ? activeTheme === 'dark'
                                                ? '#02090C'
                                                : '#FFFFFF'
                                            : colors.textSecondary
                                    }
                                    size={18}
                                />
                                <Text
                                    style={[
                                        styles.submitButtonText,
                                        {
                                            color: isReady
                                                ? activeTheme === 'dark'
                                                    ? '#02090C'
                                                    : '#FFFFFF'
                                                : colors.textSecondary,
                                        },
                                    ]}
                                >
                                    Submit & Publish
                                </Text>
                            </View>
                        )}
                    </Pressable>
                </View>
            )}
            </KeyboardAvoidingView>

            <Modal visible={modalVisible} transparent={true} animationType="slide" onRequestClose={() => setModalVisible(false)}>
                <Pressable style={styles.modalOverlay} onPress={() => setModalVisible(false)}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                            <Mountain title={modalTitle} style={[styles.modalTitleText, { color: colors.textPrimary }]} />
                            <Pressable onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                                <IconX color={colors.textSecondary} size={24} />
                            </Pressable>
                        </View>
                        <FlatList
                            data={modalData}
                            keyExtractor={(_, index) => index.toString()}
                            renderItem={({ item }) => (
                                <Pressable
                                    style={[styles.modalItem, { borderBottomColor: colors.border }]}
                                    onPress={() => onSelectCallback(item)}
                                >
                                    <Text style={[styles.modalItemText, { color: colors.textPrimary }]}>{item.label}</Text>
                                </Pressable>
                            )}
                            contentContainerStyle={{ paddingBottom: 40 }}
                            showsVerticalScrollIndicator={false}
                        />
                    </View>
                </Pressable>
            </Modal>

            <Modal visible={infoModalVisible} transparent={true} animationType="fade" onRequestClose={() => setInfoModalVisible(false)}>
                <Pressable style={styles.modalOverlayCenter} onPress={() => setInfoModalVisible(false)}>
                    <Pressable style={[styles.infoModalBox, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
                        <View style={styles.infoModalHeader}>
                            <Mountain title="Upload Guidelines" style={[styles.infoModalTitle, { color: colors.textPrimary }]} />
                            <Pressable onPress={() => setInfoModalVisible(false)} style={styles.modalCloseBtn}>
                                <IconX color={colors.textSecondary} size={24} />
                            </Pressable>
                        </View>

                        <View style={styles.stepRow}>
                            <IconUserCheck size={24} color={colors.accent} />
                            <Tree
                                title="1. Sign in with your @diu.edu.bd Google account."
                                style={[styles.stepText, { color: colors.textSecondary }]}
                            />
                        </View>
                        <View style={styles.stepRow}>
                            <IconUpload size={24} color={colors.accent} />
                            <Tree
                                title="2. PDFs upload securely to Cloudflare R2 (15 MB max). Source code (.c, .cpp, .py, .sql) saves directly (200 KB max)."
                                style={[styles.stepText, { color: colors.textSecondary }]}
                            />
                        </View>
                        <View style={styles.stepRow}>
                            <IconSend size={24} color={colors.accent} />
                            <Tree
                                title="3. Published notes appear immediately under their subject and earn contribution points!"
                                style={[styles.stepText, { color: colors.textSecondary }]}
                            />
                        </View>

                        <AppButton
                            link={undefined}
                            title="Got it"
                            icon={IconCheck}
                            onPress={() => setInfoModalVisible(false)}
                            style={{ marginTop: 12, width: '100%', borderRadius: 12 }}
                        />
                    </Pressable>
                </Pressable>
            </Modal>

            <Header
                title="Upload Notes"
                showBack={true}
                rightComponent={
                    <Pressable onPress={() => setInfoModalVisible(true)} style={({ pressed }) => [styles.infoBtn, pressed && { opacity: 0.6 }]}>
                        <IconInfoCircle color={colors.textPrimary} size={24} />
                    </Pressable>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    flexOne: { flex: 1 },
    scrollView: { flex: 1 },
    footerBar: {
        paddingHorizontal: 16,
        paddingTop: 12,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 60,
    },
    pageTitle: {
        fontSize: 24,
        textAlign: 'center',
        marginTop: 10,
    },
    infoBtn: { padding: 4 },
    subtitle: {
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 24,
        paddingHorizontal: 16,
    },
    formContainer: {
        marginTop: 6,
    },
    stepRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        gap: 12,
    },
    stepText: {
        flex: 1,
        fontSize: 14,
        marginHorizontal: 0,
        marginVertical: 0,
    },
    inputGroup: {
        marginBottom: 18,
    },
    label: {
        fontSize: 14,
        marginBottom: 8,
        marginLeft: 4,
        marginHorizontal: 0,
        marginVertical: 0,
    },
    dropdownBtn: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    dropdownText: {
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Regular',
        flex: 1,
        paddingRight: 8,
    },
    inputBox: {
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    textInput: {
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Regular',
        padding: 0,
    },
    segmentedContainer: {
        flexDirection: 'row',
        borderRadius: 16,
        borderWidth: 1,
        padding: 6,
        gap: 6,
    },
    segmentBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    segmentText: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    fileBox: {
        borderWidth: 2,
        borderRadius: 20,
        padding: 20,
    },
    fileBoxInnerCenter: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    uploadIconCircle: {
        width: 58,
        height: 58,
        borderRadius: 29,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
        borderWidth: 1,
    },
    fileIconWrapper: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fileBoxInner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    fileTextContainer: {
        flex: 1,
    },
    fileName: {
        fontSize: 14,
        fontFamily: 'SpaceGrotesk-Bold',
        marginHorizontal: 0,
        marginVertical: 0,
    },
    fileSize: {
        fontSize: 12,
        marginTop: 4,
        marginHorizontal: 0,
        marginVertical: 0,
    },
    browseText: {
        fontSize: 16,
        marginHorizontal: 0,
        marginVertical: 0,
    },
    clearFileBtn: {
        padding: 8,
        backgroundColor: 'rgba(255, 68, 68, 0.1)',
        borderRadius: 20,
    },
    submitButton: {
        paddingVertical: 15,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    uploadingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    submitButtonText: {
        fontSize: 17,
        fontFamily: 'SpaceGrotesk-Bold',
    },
    noticeBox: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        borderRadius: 20,
        borderWidth: 1,
        marginTop: 16,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    modalOverlayCenter: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    infoModalBox: {
        width: '100%',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
    },
    infoModalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    infoModalTitle: {
        fontSize: 20,
        marginHorizontal: 0,
    },
    modalContent: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '60%',
        padding: 24,
        borderWidth: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
        paddingBottom: 14,
    },
    modalTitleText: {
        fontSize: 18,
        marginHorizontal: 0,
    },
    modalCloseBtn: {
        padding: 4,
    },
    modalItem: {
        paddingVertical: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    modalItemText: {
        fontSize: 15,
        fontFamily: 'SpaceGrotesk-Regular',
    },
});
