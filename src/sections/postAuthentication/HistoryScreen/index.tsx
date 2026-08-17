import React, { useCallback, useMemo, useState } from 'react';
import {
    FlatList,
    Image,
    ImageStyle,
    StyleProp,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import Hero from '../../../components/Hero';
import { useAuth } from '../../../hooks/useAuth';
import { getIssueMediaUrl, MyReport, useIssue } from '../../../hooks/useIssue';
import { appString } from '../../../utility/constants/appString';
import { themeColors } from '../../../utility/constants/themeColors';
import styles from './styles';

// Wraps the /media/{issue_id}/{type} image with a fallback: that endpoint
// 404s until a photo of that type actually exists (e.g. "after" before the
// issue is resolved), so a load failure falls back to a placeholder icon
// rather than a broken image box.
type ReportPhotoProps = {
    uri: string;
    authHeader?: string;
    style: StyleProp<ImageStyle>;
};

const ReportPhoto = ({ uri, authHeader, style }: ReportPhotoProps) => {
    const [failed, setFailed] = useState(false);

    if (failed) {
        return (
            <View style={[style, styles.reportPhotoFallback]}>
                <Icon name="image" size={18} color={themeColors.subtitle} />
            </View>
        );
    }

    return (
        <Image
            source={{ uri, headers: authHeader ? { Authorization: authHeader } : undefined }}
            style={style}
            resizeMode="cover"
            onError={() => setFailed(true)}
        />
    );
};

const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const formatDate = (iso: string) => {
    const date = new Date(iso);
    return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
};

const formatDateTime = (iso: string) => {
    const date = new Date(iso);
    const hours24 = date.getHours();
    const hours = hours24 % 12 || 12;
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const period = hours24 >= 12 ? 'PM' : 'AM';
    return `${formatDate(iso)}, ${hours}:${minutes} ${period}`;
};

type StatusMeta = { badgeStyle: object; textStyle: object; label: string };

// Only REPORTED has been observed from the API so far; the rest are
// inferred from accepted_at/eta_date/resolved_at/rejection_reason existing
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

export default function HistoryScreen() {
    const { accessToken } = useAuth();
    const { myReports, isLoadingMyReports, myReportsError, loadMyReports } = useIssue();
    const [searchQuery, setSearchQuery] = useState('');
    const authHeader = accessToken ? `Bearer ${accessToken}` : undefined;

    // Refetch every time this tab gains focus (not just on first mount) so a
    // report just filed from the Report Issue tab shows up immediately.
    useFocusEffect(
        useCallback(() => {
            loadMyReports();
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []),
    );

    const filteredReports = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) {
            return myReports;
        }
        return myReports.filter(
            report =>
                report.categoryName.toLowerCase().includes(query) ||
                report.address?.toLowerCase().includes(query),
        );
    }, [myReports, searchQuery]);

    const renderReportCard = ({ item: report }: { item: MyReport }) => {
        const statusMeta = getStatusMeta(report.status);
        const locationText = report.address ?? `${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}`;
        const isResolved = report.status === 'RESOLVED';

        return (
            <View style={styles.reportCard}>
                {isResolved ? (
                    <View style={styles.photoCompareRow}>
                        <View style={styles.photoCompareColumn}>
                            <Text style={styles.photoCompareLabel}>
                                {appString.historyScreen.beforePhotoLabel}
                            </Text>
                            <ReportPhoto
                                uri={getIssueMediaUrl(report.id, 'before')}
                                authHeader={authHeader}
                                style={styles.photoCompareImage}
                            />
                        </View>
                        <View style={styles.photoCompareColumn}>
                            <Text style={styles.photoCompareLabel}>
                                {appString.historyScreen.afterPhotoLabel}
                            </Text>
                            <View style={styles.photoCompareImageWrapper}>
                                <ReportPhoto
                                    uri={getIssueMediaUrl(report.id, 'after')}
                                    authHeader={authHeader}
                                    style={styles.photoCompareImage}
                                />
                                <View style={styles.photoExpandBadge}>
                                    <Icon name="maximize-2" size={10} color={themeColors.white} />
                                </View>
                            </View>
                        </View>
                    </View>
                ) : null}

                <View style={styles.reportCardBody}>
                    {!isResolved ? (
                        <ReportPhoto
                            uri={getIssueMediaUrl(report.id, 'before')}
                            authHeader={authHeader}
                            style={styles.reportThumb}
                        />
                    ) : null}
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
                            <Text style={styles.reportMetaText}>{report.address ?? locationText}</Text>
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

                        {report.status === 'RESOLVED' && report.resolvedAt ? (
                            <View style={styles.reportMetaRow}>
                                <Icon
                                    name="check-circle"
                                    size={12}
                                    color={themeColors.success}
                                    style={styles.reportMetaIcon}
                                />
                                <Text style={styles.completedText}>
                                    {appString.historyScreen.completedOnPrefix}
                                    {formatDateTime(report.resolvedAt)}
                                </Text>
                            </View>
                        ) : null}

                        {report.status === 'IN_PROGRESS' && report.etaDate ? (
                            <View style={styles.reportMetaRow}>
                                <Icon
                                    name="clock"
                                    size={12}
                                    color={themeColors.warning}
                                    style={styles.reportMetaIcon}
                                />
                                <Text style={styles.expectedCompletionText}>
                                    {appString.historyScreen.expectedCompletionPrefix}
                                    {formatDate(report.etaDate)}
                                </Text>
                            </View>
                        ) : null}

                        {report.status === 'REJECTED' && report.rejectionReason ? (
                            <View style={styles.reportMetaRow}>
                                <Icon
                                    name="x-circle"
                                    size={12}
                                    color={themeColors.danger}
                                    style={styles.reportMetaIcon}
                                />
                                <Text style={styles.rejectedText}>{report.rejectionReason}</Text>
                            </View>
                        ) : null}
                    </View>
                    {!isResolved ? (
                        <Icon
                            name="chevron-right"
                            size={18}
                            color={themeColors.subtitle}
                            style={styles.reportChevron}
                        />
                    ) : null}
                </View>
            </View>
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
                refreshing={isLoadingMyReports}
                onRefresh={loadMyReports}
                ListHeaderComponent={
                    <>
                        <Hero />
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
                                        returnKeyType="search"
                                    />
                                </View>
                                <TouchableOpacity style={styles.filterButton} activeOpacity={0.8}>
                                    <Icon
                                        name="filter"
                                        size={14}
                                        color={themeColors.primary}
                                        style={styles.filterButtonIcon}
                                    />
                                    <Text style={styles.filterButtonText}>
                                        {appString.historyScreen.filterButton}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </>
                }
                ListEmptyComponent={
                    // While loading (initial fetch or pull-to-refresh), the
                    // FlatList's own `refreshing` spinner already covers it —
                    // avoid showing a second, redundant one here.
                    isLoadingMyReports ? null : myReportsError ? (
                        <TouchableOpacity style={styles.centerState} onPress={loadMyReports}>
                            <Icon name="alert-triangle" size={20} color={themeColors.danger} />
                            <Text style={[styles.centerStateText, styles.centerStateErrorText]}>
                                {myReportsError}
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
                            <Icon name="clipboard" size={16} color={themeColors.subtitle} />
                            <Text style={styles.footerText}>
                                {appString.historyScreen.noMoreIssues}
                            </Text>
                        </View>
                    ) : null
                }
            />
        </View>
    );
}
