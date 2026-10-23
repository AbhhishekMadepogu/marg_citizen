import React, { useState } from 'react';
import {
    ActivityIndicator,
    Linking,
    Modal,
    Platform,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import FastImage from '@d11/react-native-fast-image';
import Icon from 'react-native-vector-icons/Feather';
import ReportPhoto from '../../../components/ReportPhoto';
import { useAuth } from '../../../hooks/useAuth';
import { getIssueMediaUrl, MyReport, MyReportStatus } from '../../../hooks/useIssue';
import { appString } from '../../../utility/constants/appString';
import { themeColors } from '../../../utility/constants/themeColors';
import { formatDateTime } from '../../../utility/helper/date';
import styles from './styles';

type IssueStatusRouteParams = { report: MyReport };

type StatusMeta = { badgeStyle: object; textStyle: object; label: string };

const STATUS_META: Partial<Record<string, StatusMeta>> = {
    REPORTED: {
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusTextAssigned,
        label: appString.issueStatusScreen.statusReported,
    },
    ASSIGNED: {
        badgeStyle: styles.statusBadgeAssigned,
        textStyle: styles.statusTextAssigned,
        label: appString.issueStatusScreen.statusAssigned,
    },
    IN_PROGRESS: {
        badgeStyle: styles.statusBadgeInProgress,
        textStyle: styles.statusTextInProgress,
        label: appString.issueStatusScreen.statusInProgress,
    },
    RESOLVED: {
        badgeStyle: styles.statusBadgeCompleted,
        textStyle: styles.statusTextCompleted,
        label: appString.issueStatusScreen.statusCompleted,
    },
    REJECTED: {
        badgeStyle: styles.statusBadgeRejected,
        textStyle: styles.statusTextRejected,
        label: appString.issueStatusScreen.statusRejected,
    },
};

// Progression order for the four non-terminal-failure statuses. REJECTED is
// handled separately below since it can happen from any point in the flow
// and the API doesn't expose which of these steps it happened after.
const STATUS_ORDER: MyReportStatus[] = ['REPORTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];

type StepState = 'done' | 'active' | 'pending' | 'rejected';

type Step = {
    key: string;
    title: string;
    description: string;
    date: string | null;
    state: StepState;
};

const buildSteps = (report: MyReport): Step[] => {
    if (report.status === 'REJECTED') {
        return [
            {
                key: 'REPORTED',
                title: appString.issueStatusScreen.statusReported,
                description: appString.issueStatusScreen.reportedBySelf,
                date: report.createdAt,
                state: 'done',
            },
            {
                key: 'REJECTED',
                title: appString.issueStatusScreen.statusRejected,
                description: report.rejectionReason ?? appString.issueStatusScreen.rejectedDescription,
                date: report.updatedAt,
                state: 'rejected',
            },
        ];
    }

    const currentIndex = STATUS_ORDER.indexOf(report.status);
    const isResolved = report.status === 'RESOLVED';
    const workerLabel = report.workerName ?? undefined;

    const stateAt = (index: number): StepState => {
        if (isResolved || index < currentIndex) {
            return 'done';
        }
        return index === currentIndex ? 'active' : 'pending';
    };

    const assignedState = stateAt(1);
    const inProgressState = stateAt(2);
    const completedState = stateAt(3);

    return [
        {
            key: 'REPORTED',
            title: appString.issueStatusScreen.statusReported,
            description: appString.issueStatusScreen.reportedBySelf,
            date: report.createdAt,
            state: stateAt(0),
        },
        {
            key: 'ASSIGNED',
            title: appString.issueStatusScreen.statusAssigned,
            description:
                assignedState === 'pending'
                    ? appString.issueStatusScreen.pendingAssignmentDescription
                    : appString.issueStatusScreen.assignedToWorkerPrefix +
                    (workerLabel ?? appString.issueStatusScreen.assignedToFallback),
            date: report.assignedAt,
            state: assignedState,
        },
        {
            key: 'IN_PROGRESS',
            title: appString.issueStatusScreen.statusInProgress,
            description:
                inProgressState === 'pending'
                    ? appString.issueStatusScreen.pendingProgressDescription
                    : appString.issueStatusScreen.workStartedByWorkerPrefix +
                    (workerLabel ?? appString.issueStatusScreen.workStartedFallback),
            date: report.inProgressAt,
            state: inProgressState,
        },
        {
            key: 'COMPLETED',
            title: appString.issueStatusScreen.statusCompleted,
            description:
                completedState === 'pending'
                    ? appString.issueStatusScreen.pendingCompletionDescription
                    : appString.issueStatusScreen.completedDescription,
            date: report.resolvedAt,
            state: completedState,
        },
    ];
};

const stepIcon = (state: StepState) => {
    switch (state) {
        case 'done':
            return (
                <View style={styles.stepIconDone}>
                    <Icon name="check" size={16} color={themeColors.white} />
                </View>
            );
        case 'rejected':
            return (
                <View style={styles.stepIconRejected}>
                    <Icon name="x" size={16} color={themeColors.white} />
                </View>
            );
        case 'active':
            return (
                <View style={styles.stepIconActiveOuter}>
                    <View style={styles.stepIconActiveInner} />
                </View>
            );
        default:
            return <View style={styles.stepIconPending} />;
    }
};

const stepCardStyle = (state: StepState) => {
    switch (state) {
        case 'done':
            return styles.stepCardDone;
        case 'active':
            return styles.stepCardActive;
        case 'rejected':
            return styles.stepCardRejected;
        default:
            return styles.stepCardPending;
    }
};

const stepTitleStyle = (state: StepState) => {
    switch (state) {
        case 'done':
            return styles.stepTitleDone;
        case 'active':
            return styles.stepTitleActive;
        case 'rejected':
            return styles.stepTitleRejected;
        default:
            return styles.stepTitlePending;
    }
};

type BannerVariant = 'completed' | 'active' | 'pending' | 'rejected';

const getBanner = (report: MyReport): { variant: BannerVariant; icon: string; text: string } => {
    switch (report.status) {
        case 'RESOLVED':
            return {
                variant: 'completed',
                icon: 'check-circle',
                text: appString.issueStatusScreen.bannerCompleted,
            };
        case 'IN_PROGRESS':
            return { variant: 'active', icon: 'clock', text: appString.issueStatusScreen.bannerInProgress };
        case 'ASSIGNED':
            return { variant: 'active', icon: 'user-check', text: appString.issueStatusScreen.bannerAssigned };
        case 'REJECTED':
            return { variant: 'rejected', icon: 'x-circle', text: appString.issueStatusScreen.bannerRejected };
        default:
            return { variant: 'pending', icon: 'inbox', text: appString.issueStatusScreen.bannerReported };
    }
};

const BANNER_STYLE: Record<BannerVariant, { container: object; text: object; iconColor: string }> = {
    completed: {
        container: styles.bannerCompleted,
        text: styles.bannerTextCompleted,
        iconColor: themeColors.success,
    },
    active: {
        container: styles.bannerActive,
        text: styles.bannerTextActive,
        iconColor: themeColors.primary,
    },
    pending: {
        container: styles.bannerPending,
        text: styles.bannerTextPending,
        iconColor: themeColors.subtitle,
    },
    rejected: {
        container: styles.bannerRejected,
        text: styles.bannerTextRejected,
        iconColor: themeColors.danger,
    },
};

export default function IssueStatusScreen() {
    const navigation = useNavigation<NavigationProp<Record<string, object | undefined>>>();
    const route = useRoute<RouteProp<Record<string, IssueStatusRouteParams>, string>>();
    const { accessToken } = useAuth();
    const { report } = route.params;

    const insets = useSafeAreaInsets();
    const [viewingPhotoUri, setViewingPhotoUri] = useState<string | null>(null);
    const [isViewingPhotoLoading, setIsViewingPhotoLoading] = useState(false);

    const authHeader = accessToken ? `Bearer ${accessToken}` : undefined;
    const statusMeta = STATUS_META[report.status];
    const coordinatesText = `${report.lat.toFixed(5)}, ${report.lng.toFixed(5)}`;
    const steps = buildSteps(report);
    const banner = getBanner(report);
    const bannerStyle = BANNER_STYLE[banner.variant];
    const beforePhotoUri = getIssueMediaUrl(report.id, 'before');
    // The "after" photo only exists once the issue is resolved — the media
    // endpoint 404s before that, so don't request it at all until then.
    const afterPhotoUri = report.status === 'RESOLVED' ? getIssueMediaUrl(report.id, 'after') : null;
    const isRejected = report.status === 'REJECTED';

    const openPhotoViewer = (uri: string) => {
        setIsViewingPhotoLoading(true);
        setViewingPhotoUri(uri);
    };

    const openInMaps = () => {
        const label = encodeURIComponent(report.address ?? report.categoryName);
        const url =
            Platform.OS === 'ios'
                ? `maps:0,0?q=${label}@${report.lat},${report.lng}`
                : `geo:0,0?q=${report.lat},${report.lng}(${label})`;
        Linking.openURL(url).catch(() =>
            Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${report.lat},${report.lng}`,
            ),
        );
    };

    return (
        <View style={styles.container}>
            <SafeAreaView edges={['top']} style={styles.header}>
                <View style={styles.headerRow}>
                    <TouchableOpacity
                        style={styles.backButton}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() => navigation.goBack()}>
                        <Icon name="chevron-left" size={24} color={themeColors.navy} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{appString.issueStatusScreen.title}</Text>
                </View>
            </SafeAreaView>

            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    // Clear the gesture bar / home indicator on top of the base padding.
                    { paddingBottom: styles.scrollContent.paddingBottom + insets.bottom },
                ]}
                showsVerticalScrollIndicator={false}>
                <View style={styles.summaryCard}>
                    <View style={styles.summaryTopRow}>
                        <Text style={styles.summaryTitle}>{report.categoryName}</Text>
                        {statusMeta ? (
                            <View style={[styles.statusBadge, statusMeta.badgeStyle]}>
                                <Text style={[styles.statusBadgeText, statusMeta.textStyle]}>
                                    {statusMeta.label}
                                </Text>
                            </View>
                        ) : null}
                    </View>

                    <View style={styles.photoRow}>
                        <TouchableOpacity
                            style={styles.photoTile}
                            activeOpacity={0.85}
                            onPress={() => openPhotoViewer(beforePhotoUri)}>
                            <ReportPhoto
                                uri={beforePhotoUri}
                                authHeader={authHeader}
                                style={styles.photoImage}
                            />
                            <View style={styles.photoExpandChip}>
                                <Icon name="maximize-2" size={11} color={themeColors.white} />
                            </View>
                            <View style={[styles.photoLabel, styles.photoLabelReported]}>
                                <Icon
                                    name="camera"
                                    size={11}
                                    color={themeColors.white}
                                    style={styles.photoLabelIcon}
                                />
                                <Text style={styles.photoLabelText}>
                                    {appString.issueStatusScreen.reportedPhotoLabel}
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <View style={styles.photoGap} />

                        {afterPhotoUri ? (
                            <TouchableOpacity
                                style={styles.photoTile}
                                activeOpacity={0.85}
                                onPress={() => openPhotoViewer(afterPhotoUri)}>
                                <ReportPhoto
                                    uri={afterPhotoUri}
                                    authHeader={authHeader}
                                    style={styles.photoImage}
                                />
                                <View style={styles.photoExpandChip}>
                                    <Icon name="maximize-2" size={11} color={themeColors.white} />
                                </View>
                                <View style={[styles.photoLabel, styles.photoLabelCompleted]}>
                                    <Icon
                                        name="check-circle"
                                        size={11}
                                        color={themeColors.white}
                                        style={styles.photoLabelIcon}
                                    />
                                    <Text style={styles.photoLabelText}>
                                        {appString.issueStatusScreen.completedPhotoLabel}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ) : (
                            <View
                                style={[
                                    styles.photoTile,
                                    styles.photoPlaceholder,
                                    isRejected && styles.photoPlaceholderRejected,
                                ]}>
                                <View
                                    style={[
                                        styles.photoPlaceholderIconCircle,
                                        isRejected && styles.photoPlaceholderIconCircleRejected,
                                    ]}>
                                    <Icon
                                        name={isRejected ? 'x-circle' : 'clock'}
                                        size={18}
                                        color={isRejected ? themeColors.danger : themeColors.primary}
                                    />
                                </View>
                                <Text style={styles.photoPlaceholderTitle}>
                                    {isRejected
                                        ? appString.issueStatusScreen.rejectedPhotoTitle
                                        : appString.issueStatusScreen.awaitingPhotoTitle}
                                </Text>
                                <Text style={styles.photoPlaceholderHint}>
                                    {isRejected
                                        ? appString.issueStatusScreen.rejectedPhotoHint
                                        : appString.issueStatusScreen.awaitingPhotoHint}
                                </Text>
                            </View>
                        )}

                        {/* Before → after marker, centred over the gap between the tiles. */}
                        <View style={styles.photoArrowChip} pointerEvents="none">
                            <Icon name="arrow-right" size={14} color={themeColors.primary} />
                        </View>
                    </View>

                    <View style={styles.detailList}>
                        <View style={styles.detailRow}>
                            <View style={styles.detailIconChip}>
                                <Icon name="map-pin" size={15} color={themeColors.primary} />
                            </View>
                            <View style={styles.detailTextGroup}>
                                <Text style={styles.detailLabel}>
                                    {appString.issueStatusScreen.locationLabel}
                                </Text>
                                <Text style={styles.detailValue}>
                                    {report.address ?? coordinatesText}
                                </Text>
                                {report.address ? (
                                    <Text style={styles.detailSubValue}>{coordinatesText}</Text>
                                ) : null}
                            </View>
                            <TouchableOpacity
                                style={styles.mapsButton}
                                activeOpacity={0.8}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                accessibilityLabel={appString.issueStatusScreen.openInMaps}
                                onPress={openInMaps}>
                                <Icon name="navigation" size={14} color={themeColors.primary} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.detailDivider} />

                        <View style={styles.detailRow}>
                            <View style={styles.detailIconChip}>
                                <Icon name="calendar" size={15} color={themeColors.primary} />
                            </View>
                            <View style={styles.detailTextGroup}>
                                <Text style={styles.detailLabel}>
                                    {appString.issueStatusScreen.reportedOnLabel}
                                </Text>
                                <Text style={styles.detailValue}>
                                    {formatDateTime(report.createdAt)}
                                </Text>
                            </View>
                        </View>

                        {report.resolvedAt ? (
                            <>
                                <View style={styles.detailDivider} />
                                <View style={styles.detailRow}>
                                    <View style={[styles.detailIconChip, styles.detailIconChipSuccess]}>
                                        <Icon name="check-circle" size={15} color={themeColors.success} />
                                    </View>
                                    <View style={styles.detailTextGroup}>
                                        <Text style={styles.detailLabel}>
                                            {appString.issueStatusScreen.completedOnLabel}
                                        </Text>
                                        <Text style={styles.detailValue}>
                                            {formatDateTime(report.resolvedAt)}
                                        </Text>
                                    </View>
                                </View>
                            </>
                        ) : null}
                    </View>
                </View>

                <View style={styles.timeline}>
                    {steps.map((step, index) => (
                        <View key={step.key} style={styles.stepRow}>
                            <View style={styles.stepIndicatorColumn}>
                                {stepIcon(step.state)}
                                {index < steps.length - 1 ? (
                                    <View
                                        style={[
                                            styles.stepConnector,
                                            step.state === 'done'
                                                ? styles.stepConnectorDone
                                                : styles.stepConnectorPending,
                                        ]}
                                    />
                                ) : null}
                            </View>
                            <View style={[styles.stepCard, stepCardStyle(step.state)]}>
                                <Text style={[styles.stepTitle, stepTitleStyle(step.state)]}>
                                    {step.title}
                                </Text>
                                <Text style={styles.stepDescription}>{step.description}</Text>
                                <Text style={styles.stepDate}>
                                    {step.date
                                        ? formatDateTime(step.date)
                                        : appString.issueStatusScreen.noDatePlaceholder}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>

                <View style={[styles.banner, bannerStyle.container]}>
                    <Icon
                        name={banner.icon}
                        size={18}
                        color={bannerStyle.iconColor}
                        style={styles.bannerIcon}
                    />
                    <Text style={[styles.bannerText, bannerStyle.text]}>{banner.text}</Text>
                </View>
            </ScrollView>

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
