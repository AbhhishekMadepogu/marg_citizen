import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../../utility/constants/themeColors';

const STEP_ICON_SIZE = moderateScale(32);
const PHOTO_GAP = moderateScale(12);
const ARROW_CHIP_SIZE = moderateScale(30);
const DETAIL_ICON_SIZE = moderateScale(34);

export default StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.white,
    },
    header: {
        backgroundColor: colors.white,
        borderBottomWidth: moderateScale(1),
        borderBottomColor: colors.border,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: moderateScale(16),
        paddingVertical: moderateScale(14),
    },
    backButton: {
        marginRight: moderateScale(14),
    },
    headerTitle: {
        fontSize: moderateScale(18),
        fontWeight: '800',
        color: colors.navy,
    },
    scrollContent: {
        paddingHorizontal: moderateScale(20),
        paddingTop: moderateScale(18),
        paddingBottom: moderateScale(48),
    },
    summaryCard: {
        backgroundColor: colors.white,
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(18),
        padding: moderateScale(14),
        shadowColor: colors.navy,
        shadowOpacity: 0.06,
        shadowRadius: moderateScale(12),
        shadowOffset: { width: 0, height: moderateScale(4) },
        elevation: 2,
    },
    summaryTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    summaryTitle: {
        flex: 1,
        fontSize: moderateScale(17),
        fontWeight: '800',
        color: colors.navy,
        marginRight: moderateScale(8),
    },
    statusBadge: {
        paddingHorizontal: moderateScale(10),
        paddingVertical: moderateScale(4),
        borderRadius: moderateScale(20),
    },
    statusBadgeText: {
        fontSize: moderateScale(11),
        fontWeight: '700',
    },
    statusBadgeCompleted: {
        backgroundColor: colors.successBg,
    },
    statusTextCompleted: {
        color: colors.success,
    },
    statusBadgeInProgress: {
        backgroundColor: colors.warningBg,
    },
    statusTextInProgress: {
        color: colors.warning,
    },
    statusBadgeAssigned: {
        backgroundColor: colors.infoBg,
    },
    statusTextAssigned: {
        color: colors.primary,
    },
    statusBadgeRejected: {
        backgroundColor: colors.dangerBg,
    },
    statusTextRejected: {
        color: colors.danger,
    },
    photoRow: {
        marginTop: moderateScale(14),
        flexDirection: 'row',
    },
    photoGap: {
        width: PHOTO_GAP,
    },
    photoTile: {
        flex: 1,
        aspectRatio: 0.85,
        borderRadius: moderateScale(14),
        overflow: 'hidden',
        backgroundColor: colors.infoBg,
    },
    photoImage: {
        width: '100%',
        height: '100%',
    },
    photoExpandChip: {
        position: 'absolute',
        top: moderateScale(8),
        right: moderateScale(8),
        width: moderateScale(24),
        height: moderateScale(24),
        borderRadius: moderateScale(12),
        backgroundColor: 'rgba(21, 26, 69, 0.55)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoLabel: {
        position: 'absolute',
        left: moderateScale(8),
        bottom: moderateScale(8),
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: moderateScale(9),
        paddingVertical: moderateScale(4),
        borderRadius: moderateScale(20),
    },
    photoLabelReported: {
        backgroundColor: 'rgba(21, 26, 69, 0.78)',
    },
    photoLabelCompleted: {
        backgroundColor: colors.success,
    },
    photoLabelIcon: {
        marginRight: moderateScale(5),
    },
    photoLabelText: {
        fontSize: moderateScale(11),
        fontWeight: '700',
        color: colors.white,
    },
    photoPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: moderateScale(12),
        backgroundColor: colors.neutralBg,
        borderWidth: moderateScale(1.5),
        borderStyle: 'dashed',
        borderColor: colors.border,
    },
    photoPlaceholderRejected: {
        backgroundColor: colors.dangerBg,
        borderColor: colors.dangerBg,
    },
    photoPlaceholderIconCircle: {
        width: moderateScale(40),
        height: moderateScale(40),
        borderRadius: moderateScale(20),
        backgroundColor: colors.infoBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoPlaceholderIconCircleRejected: {
        backgroundColor: colors.white,
    },
    photoPlaceholderTitle: {
        marginTop: moderateScale(10),
        fontSize: moderateScale(13),
        fontWeight: '700',
        color: colors.navy,
        textAlign: 'center',
    },
    photoPlaceholderHint: {
        marginTop: moderateScale(3),
        fontSize: moderateScale(11.5),
        color: colors.subtitle,
        textAlign: 'center',
    },
    photoArrowChip: {
        position: 'absolute',
        left: '50%',
        top: '50%',
        marginLeft: -ARROW_CHIP_SIZE / 2,
        marginTop: -ARROW_CHIP_SIZE / 2,
        width: ARROW_CHIP_SIZE,
        height: ARROW_CHIP_SIZE,
        borderRadius: ARROW_CHIP_SIZE / 2,
        backgroundColor: colors.white,
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: colors.navy,
        shadowOpacity: 0.12,
        shadowRadius: moderateScale(6),
        shadowOffset: { width: 0, height: moderateScale(2) },
        elevation: 3,
    },
    detailList: {
        marginTop: moderateScale(14),
        paddingTop: moderateScale(4),
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: moderateScale(10),
    },
    detailIconChip: {
        width: DETAIL_ICON_SIZE,
        height: DETAIL_ICON_SIZE,
        borderRadius: moderateScale(10),
        backgroundColor: colors.infoBg,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: moderateScale(12),
    },
    detailIconChipSuccess: {
        backgroundColor: colors.successBg,
    },
    detailTextGroup: {
        flex: 1,
    },
    detailLabel: {
        fontSize: moderateScale(11.5),
        fontWeight: '600',
        color: colors.subtitle,
    },
    detailValue: {
        marginTop: moderateScale(2),
        fontSize: moderateScale(14),
        fontWeight: '700',
        color: colors.navy,
    },
    detailSubValue: {
        marginTop: moderateScale(2),
        fontSize: moderateScale(12),
        color: colors.subtitle,
    },
    detailDivider: {
        height: moderateScale(1),
        backgroundColor: colors.border,
        marginLeft: DETAIL_ICON_SIZE + moderateScale(12),
    },
    mapsButton: {
        marginLeft: moderateScale(10),
        width: moderateScale(34),
        height: moderateScale(34),
        borderRadius: moderateScale(17),
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    timeline: {
        marginTop: moderateScale(24),
    },
    stepRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
    },
    stepIndicatorColumn: {
        width: STEP_ICON_SIZE,
        alignItems: 'center',
    },
    stepIconDone: {
        width: STEP_ICON_SIZE,
        height: STEP_ICON_SIZE,
        borderRadius: STEP_ICON_SIZE / 2,
        backgroundColor: colors.success,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepIconRejected: {
        width: STEP_ICON_SIZE,
        height: STEP_ICON_SIZE,
        borderRadius: STEP_ICON_SIZE / 2,
        backgroundColor: colors.danger,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepIconActiveOuter: {
        width: STEP_ICON_SIZE,
        height: STEP_ICON_SIZE,
        borderRadius: STEP_ICON_SIZE / 2,
        borderWidth: moderateScale(2.5),
        borderColor: colors.primary,
        backgroundColor: colors.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepIconActiveInner: {
        width: moderateScale(14),
        height: moderateScale(14),
        borderRadius: moderateScale(7),
        backgroundColor: colors.primary,
    },
    stepIconPending: {
        width: STEP_ICON_SIZE,
        height: STEP_ICON_SIZE,
        borderRadius: STEP_ICON_SIZE / 2,
        borderWidth: moderateScale(2),
        borderColor: colors.border,
        backgroundColor: colors.white,
    },
    stepConnector: {
        flex: 1,
        width: moderateScale(3),
        minHeight: moderateScale(24),
        marginVertical: moderateScale(2),
        borderRadius: moderateScale(2),
    },
    stepConnectorDone: {
        backgroundColor: colors.success,
    },
    stepConnectorPending: {
        backgroundColor: colors.border,
    },
    stepCard: {
        flex: 1,
        marginLeft: moderateScale(14),
        marginBottom: moderateScale(14),
        borderRadius: moderateScale(14),
        padding: moderateScale(14),
    },
    stepCardDone: {
        backgroundColor: colors.successBg,
    },
    stepCardActive: {
        backgroundColor: colors.infoBg,
    },
    stepCardPending: {
        backgroundColor: colors.neutralBg,
    },
    stepCardRejected: {
        backgroundColor: colors.dangerBg,
    },
    stepTitle: {
        fontSize: moderateScale(15),
        fontWeight: '800',
    },
    stepTitleDone: {
        color: colors.success,
    },
    stepTitleActive: {
        color: colors.primary,
    },
    stepTitlePending: {
        color: colors.subtitle,
    },
    stepTitleRejected: {
        color: colors.danger,
    },
    stepDescription: {
        marginTop: moderateScale(4),
        fontSize: moderateScale(13),
        color: colors.subtitle,
    },
    stepDate: {
        marginTop: moderateScale(4),
        fontSize: moderateScale(13),
        color: colors.subtitle,
    },
    banner: {
        marginTop: moderateScale(4),
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: moderateScale(14),
        padding: moderateScale(16),
    },
    bannerCompleted: {
        backgroundColor: colors.successBg,
    },
    bannerActive: {
        backgroundColor: colors.infoBg,
    },
    bannerPending: {
        backgroundColor: colors.neutralBg,
    },
    bannerRejected: {
        backgroundColor: colors.dangerBg,
    },
    bannerIcon: {
        marginRight: moderateScale(10),
    },
    bannerText: {
        flex: 1,
        fontSize: moderateScale(13.5),
        fontWeight: '600',
    },
    bannerTextCompleted: {
        color: colors.success,
    },
    bannerTextActive: {
        color: colors.primary,
    },
    bannerTextPending: {
        color: colors.subtitle,
    },
    bannerTextRejected: {
        color: colors.danger,
    },
    photoViewerBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(10, 12, 30, 0.92)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoViewerCloseButton: {
        position: 'absolute',
        top: moderateScale(50),
        right: moderateScale(20),
        zIndex: 1,
    },
    photoViewerImage: {
        width: '100%',
        height: '70%',
    },
    photoViewerLoader: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
