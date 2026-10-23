import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    LayoutAnimation,
    Modal,
    Platform,
    Text,
    TextInput,
    TouchableOpacity,
    UIManager,
    View,
} from 'react-native';
import { NavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import Icon from 'react-native-vector-icons/Feather';
import Hero from '../../../components/Hero';
import ReportCardSkeleton from '../../../components/ReportCardSkeleton';
import ReportPhoto from '../../../components/ReportPhoto';
import { useAuth } from '../../../hooks/useAuth';
import { getIssueMediaUrl, MyReport, MyReportStatus, useMyReports } from '../../../hooks/useIssue';
import { appString } from '../../../utility/constants/appString';
import { navigationString } from '../../../utility/constants/navigationString';
import { themeColors } from '../../../utility/constants/themeColors';
import { formatDateTime } from '../../../utility/helper/date';
import styles from './styles';

type StatusMeta = { badgeStyle: object; textStyle: object; label: string };

// Only REPORTED has been observed from the API so far; the rest are
// inferred from assigned_at/eta_date/resolved_at/rejection_reason existing
// on the response shape. getStatusMeta() falls back to a neutral style for
// any status string not listed here, so an unmapped value never crashes.
const STATUS_META: Partial<Record<string, StatusMeta>> = {
    REPORTED: {
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusTextAssigned,
        label: appString.historyScreen.statusReported,
    },
    ASSIGNED: {
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusTextAssigned,
        label: appString.historyScreen.statusAssigned,
    },
    IN_PROGRESS: {
        badgeStyle: styles.statusBadgeInProgress,
        textStyle: styles.statusTextInProgress,
        label: appString.historyScreen.statusInProgress,
    },
    RESOLVED: {
        badgeStyle: styles.statusBadgeCompleted,
        textStyle: styles.statusTextCompleted,
        label: appString.historyScreen.statusCompleted,
    },
    REJECTED: {
        badgeStyle: styles.statusBadgeRejected,
        textStyle: styles.statusTextRejected,
        label: appString.historyScreen.statusRejected,
    },
};

const getStatusMeta = (status: string): StatusMeta =>
    STATUS_META[status] ?? {
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusTextAssigned,
        label: status,
    };

// The work-progress filter pills shown under the search bar when the filter
// button is toggled on. "Assigned" buckets both REPORTED (freshly submitted,
// not yet accepted) and ASSIGNED together since STATUS_META already
// displays both under the "Assigned" label.
type WorkFilter = 'ALL' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED';

const WORK_FILTERS: {
    key: WorkFilter;
    label: string;
    statuses: MyReportStatus[] | null;
    activeStyle: object;
    activeTextStyle: object;
}[] = [
    { key: 'ALL', label: appString.historyScreen.filterAll, statuses: null, activeStyle: styles.filterPillAllActive, activeTextStyle: styles.filterPillAllActiveText },
    { key: 'ASSIGNED', label: appString.historyScreen.statusAssigned, statuses: ['REPORTED', 'ASSIGNED'], activeStyle: styles.filterPillAssignedActive, activeTextStyle: styles.filterPillAssignedActiveText },
    { key: 'IN_PROGRESS', label: appString.historyScreen.statusInProgress, statuses: ['IN_PROGRESS'], activeStyle: styles.filterPillInProgressActive, activeTextStyle: styles.filterPillInProgressActiveText },
    { key: 'COMPLETED', label: appString.historyScreen.statusCompleted, statuses: ['RESOLVED'], activeStyle: styles.filterPillCompletedActive, activeTextStyle: styles.filterPillCompletedActiveText },
];

// Number of placeholder cards shown while the first load is in flight —
// enough to fill the screen below the header on a typical phone.
const SKELETON_CARD_COUNT = 4;
const SKELETON_CARDS = Array.from({ length: SKELETON_CARD_COUNT }, (_, index) => (
    <ReportCardSkeleton key={index} index={index} />
));

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function HistoryScreen() {
    const navigation = useNavigation<NavigationProp<Record<string, object | undefined>>>();
    const { accessToken } = useAuth();
    const {
        data: myReportsData,
        isFetching: isFetchingMyReports,
        error: myReportsError,
        refetch: refetchMyReports,
    } = useMyReports();
    const myReports = useMemo(() => myReportsData ?? [], [myReportsData]);
    // "Fetching with nothing to show yet" rather than isPending, so tapping
    // retry after an error brings the skeleton cards back too.
    const isLoadingMyReports = isFetchingMyReports && !myReportsData;
    // Tracks only user-initiated pull-to-refresh, so background refetches
    // (tab focus, cache invalidation after a new report) update the list
    // silently instead of flashing the refresh spinner.
    const [isPullRefreshing, setIsPullRefreshing] = useState(false);
    const hasFocusedOnceRef = useRef(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [workFilter, setWorkFilter] = useState<WorkFilter>('ALL');
    const [isWorkProgressVisible, setIsWorkProgressVisible] = useState(false);
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [viewingPhotoUri, setViewingPhotoUri] = useState<string | null>(null);
    const [isViewingPhotoLoading, setIsViewingPhotoLoading] = useState(false);
    const authHeader = accessToken ? `Bearer ${accessToken}` : undefined;

    const openPhotoViewer = (uri: string) => {
        setIsViewingPhotoLoading(true);
        setViewingPhotoUri(uri);
    };

    const toggleWorkProgress = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsWorkProgressVisible(visible => !visible);
    };

    const handleSearchFocus = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsSearchFocused(true);
    };

    const handleSearchBlur = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsSearchFocused(false);
    };

    const handlePullRefresh = async () => {
        setIsPullRefreshing(true);
        try {
            await refetchMyReports();
        } finally {
            setIsPullRefreshing(false);
        }
    };

    // Refetch whenever the tab regains focus so status changes made by field
    // staff show up without a manual refresh. The first focus is skipped —
    // the query already fetches on mount. (A report filed from the Report
    // Issue tab is covered separately: that mutation invalidates this query.)
    useFocusEffect(
        useCallback(() => {
            if (!hasFocusedOnceRef.current) {
                hasFocusedOnceRef.current = true;
                return;
            }
            refetchMyReports();
        }, [refetchMyReports]),
    );

    const filteredReports = useMemo(() => {
        const activeFilter = WORK_FILTERS.find(filter => filter.key === workFilter);
        const query = searchQuery.trim().toLowerCase();

        return myReports.filter(report => {
            if (activeFilter?.statuses && !activeFilter.statuses.includes(report.status)) {
                return false;
            }
            if (!query) {
                return true;
            }
            return (
                report.categoryName.toLowerCase().includes(query) ||
                report.address?.toLowerCase().includes(query)
            );
        });
    }, [myReports, searchQuery, workFilter]);

    const renderReportCard = ({ item: report }: { item: MyReport }) => {
        const statusMeta = getStatusMeta(report.status);
        const locationText = report.address ?? `${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}`;

        return (
            <TouchableOpacity
                style={styles.reportCard}
                activeOpacity={0.8}
                onPress={() =>
                    navigation.navigate(navigationString.IssueStatusScreen, { report })
                }>
                <View style={styles.reportCardBody}>
                    <ReportPhoto
                        uri={getIssueMediaUrl(report.id, 'before')}
                        authHeader={authHeader}
                        style={styles.reportThumb}
                    />
                    <View style={styles.reportInfo}>
                        <View style={styles.reportTopRow}>
                            <Text style={styles.reportTitle}>{report.categoryName}</Text>
                            <View style={[styles.statusBadge, statusMeta.badgeStyle]}>
                                <Text style={[styles.statusBadgeText, statusMeta.textStyle]}>
                                    {statusMeta.label}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.reportMetaRow}>
                            <Icon
                                name="map-pin"
                                size={12}
                                color={themeColors.subtitle}
                                style={styles.reportMetaIcon}
                            />
                            <Text style={styles.reportMetaText}>{locationText}</Text>
                        </View>

                        <View style={styles.reportMetaRow}>
                            <Icon
                                name="calendar"
                                size={12}
                                color={themeColors.subtitle}
                                style={styles.reportMetaIcon}
                            />
                            <Text style={styles.reportMetaText}>
                                {appString.historyScreen.reportedOnPrefix}
                                {formatDateTime(report.createdAt)}
                            </Text>
                        </View>
                    </View>
                    <Icon
                        name="chevron-right"
                        size={18}
                        color={themeColors.subtitle}
                        style={styles.reportChevron}
                    />
                </View>

                {report.status === 'RESOLVED' && report.resolvedAt ? (
                    <View style={styles.completedRow}>
                        <Icon
                            name="check-circle"
                            size={14}
                            color={themeColors.success}
                            style={styles.completedRowIcon}
                        />
                        <Text style={styles.completedText}>
                            {appString.historyScreen.completedOnPrefix}
                            {formatDateTime(report.resolvedAt)}
                        </Text>
                        <TouchableOpacity
                            style={styles.viewPhotoButton}
                            activeOpacity={0.8}
                            onPress={() => openPhotoViewer(getIssueMediaUrl(report.id, 'after'))}>
                            <ReportPhoto
                                uri={getIssueMediaUrl(report.id, 'after')}
                                authHeader={authHeader}
                                style={styles.completedThumb}
                            />
                            <Text style={styles.viewPhotoText}>
                                {appString.historyScreen.viewPhotoLink}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : null}

                {report.status === 'REJECTED' && report.rejectionReason ? (
                    <View style={styles.completedRow}>
                        <Icon
                            name="x-circle"
                            size={14}
                            color={themeColors.danger}
                            style={styles.completedRowIcon}
                        />
                        <Text style={styles.rejectedText}>{report.rejectionReason}</Text>
                    </View>
                ) : null}
            </TouchableOpacity>
        );
    };

    return (
        <View style={styles.container}>
            <FlatList
                data={filteredReports}
                keyExtractor={report => report.id}
                renderItem={renderReportCard}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshing={isPullRefreshing}
                onRefresh={handlePullRefresh}
                ListHeaderComponent={
                    <>
                        {isSearchFocused ? null : <Hero />}
                        <View style={styles.content}>
                            <Text style={styles.title}>{appString.historyScreen.title}</Text>
                            <Text style={styles.subtitle}>{appString.historyScreen.subtitle}</Text>

                            <View style={styles.searchRow}>
                                <View style={styles.searchInputRow}>
                                    <Icon
                                        name="search"
                                        size={16}
                                        color={themeColors.subtitle}
                                        style={styles.searchIcon}
                                    />
                                    <TextInput
                                        style={styles.searchInput}
                                        placeholder={appString.historyScreen.searchPlaceholder}
                                        placeholderTextColor={themeColors.placeholder}
                                        value={searchQuery}
                                        onChangeText={setSearchQuery}
                                        onFocus={handleSearchFocus}
                                        onBlur={handleSearchBlur}
                                        returnKeyType="search"
                                    />
                                </View>
                                <TouchableOpacity
                                    style={[
                                        styles.filterButton,
                                        isWorkProgressVisible && styles.filterButtonActive,
                                    ]}
                                    activeOpacity={0.8}
                                    onPress={toggleWorkProgress}>
                                    <Icon
                                        name="filter"
                                        size={16}
                                        color={isWorkProgressVisible ? themeColors.white : themeColors.primary}
                                    />
                                </TouchableOpacity>
                            </View>

                            {isWorkProgressVisible ? (
                                <View style={styles.workProgressCard}>
                                    {WORK_FILTERS.map(filter => {
                                        const isActive = workFilter === filter.key;
                                        return (
                                            <TouchableOpacity
                                                key={filter.key}
                                                style={[styles.filterPill, isActive && filter.activeStyle]}
                                                activeOpacity={0.8}
                                                onPress={() => setWorkFilter(filter.key)}
                                            >
                                                <Text
                                                    style={[
                                                        styles.filterPillText,
                                                        isActive && filter.activeTextStyle,
                                                    ]}
                                                >
                                                    {filter.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            ) : null}
                        </View>
                    </>
                }
                ListEmptyComponent={
                    // First load (no cached data yet) shows card-shaped
                    // placeholders; later refetches keep the existing cards
                    // on screen while they run.
                    isLoadingMyReports ? (
                        <>{SKELETON_CARDS}</>
                    ) : myReportsError ? (
                        <TouchableOpacity style={styles.centerState} onPress={() => refetchMyReports()}>
                            <Icon name="alert-triangle" size={20} color={themeColors.danger} />
                            <Text style={[styles.centerStateText, styles.centerStateErrorText]}>
                                {myReportsError.message}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.centerState}>
                            <Icon name="clipboard" size={20} color={themeColors.subtitle} />
                            <Text style={styles.centerStateText}>
                                {appString.historyScreen.emptyStateMessage}
                            </Text>
                        </View>
                    )
                }
                ListFooterComponent={
                    filteredReports.length > 0 ? (
                        <View style={styles.footerRow}>
                            <View style={styles.footerDivider} />
                            <Text style={styles.footerText}>
                                {appString.historyScreen.noMoreIssues}
                            </Text>
                            <View style={styles.footerDivider} />
                        </View>
                    ) : null
                }
            />

            <Modal
                visible={Boolean(viewingPhotoUri)}
                transparent
                animationType="fade"
                onRequestClose={() => setViewingPhotoUri(null)}>
                <View style={styles.photoViewerBackdrop}>
                    <TouchableOpacity
                        style={styles.photoViewerCloseButton}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                        onPress={() => setViewingPhotoUri(null)}>
                        <Icon name="x" size={26} color={themeColors.white} />
                    </TouchableOpacity>
                    {viewingPhotoUri ? (
                        <FastImage
                            source={{
                                uri: viewingPhotoUri,
                                headers: authHeader ? { Authorization: authHeader } : undefined,
                                cache: FastImage.cacheControl.immutable,
                            }}
                            style={styles.photoViewerImage}
                            resizeMode={FastImage.resizeMode.contain}
                            onLoadEnd={() => setIsViewingPhotoLoading(false)}
                        />
                    ) : null}
                    {isViewingPhotoLoading ? (
                        <ActivityIndicator
                            size="large"
                            color={themeColors.white}
                            style={styles.photoViewerLoader}
                        />
                    ) : null}
                </View>
            </Modal>
        </View>
    );
}
