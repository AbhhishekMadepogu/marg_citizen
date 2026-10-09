import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../../utility/constants/themeColors';

const CARD_THUMB_SIZE = moderateScale(64);
const COMPLETED_THUMB_SIZE = moderateScale(34);

export default StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.white,
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: moderateScale(24),
    },
    content: {
        paddingHorizontal: moderateScale(20),
        paddingTop: moderateScale(20),
        paddingBottom: moderateScale(16),
    },
    title: {
        fontSize: moderateScale(20),
        fontWeight: '800',
        color: colors.navy,
    },
    subtitle: {
        marginTop: moderateScale(4),
        fontSize: moderateScale(13),
        color: colors.primary,
    },
    searchRow: {
        marginTop: moderateScale(16),
        flexDirection: 'row',
        alignItems: 'center',
    },
    searchInputRow: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(12),
        paddingHorizontal: moderateScale(12),
        height: moderateScale(44),
    },
    searchIcon: {
        marginRight: moderateScale(8),
    },
    searchInput: {
        flex: 1,
        fontSize: moderateScale(13.5),
        color: colors.navy,
        padding: 0,
    },
    filterButton: {
        marginLeft: moderateScale(10),
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(12),
        width: moderateScale(44),
        height: moderateScale(44),
    },
    filterButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    workProgressCard: {
        marginTop: moderateScale(14),
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(14),
        paddingVertical: moderateScale(10),
        paddingHorizontal: moderateScale(12),
    },
    filterPill: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(10),
        paddingVertical: moderateScale(8),
        marginRight: moderateScale(6),
    },
    filterPillText: {
        fontSize: moderateScale(12),
        fontWeight: '700',
        color: colors.subtitle,
    },
    filterPillAllActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    filterPillAllActiveText: {
        color: colors.white,
    },
    filterPillAssignedActive: {
        backgroundColor: colors.infoBg,
        borderColor: colors.primary,
    },
    filterPillAssignedActiveText: {
        color: colors.primary,
    },
    filterPillInProgressActive: {
        backgroundColor: colors.warningBg,
        borderColor: colors.warning,
    },
    filterPillInProgressActiveText: {
        color: colors.warning,
    },
    filterPillCompletedActive: {
        backgroundColor: colors.successBg,
        borderColor: colors.success,
    },
    filterPillCompletedActiveText: {
        color: colors.success,
    },
    centerState: {
        marginTop: moderateScale(40),
        paddingHorizontal: moderateScale(20),
        alignItems: 'center',
    },
    centerStateText: {
        marginTop: moderateScale(8),
        fontSize: moderateScale(13.5),
        color: colors.subtitle,
        textAlign: 'center',
    },
    centerStateErrorText: {
        color: colors.danger,
    },
    reportCard: {
        backgroundColor: colors.white,
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(14),
        padding: moderateScale(12),
        marginHorizontal: moderateScale(20),
        marginTop: moderateScale(14),
    },
    reportCardBody: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    reportThumb: {
        width: CARD_THUMB_SIZE,
        height: CARD_THUMB_SIZE,
        borderRadius: moderateScale(10),
        marginRight: moderateScale(12),
        backgroundColor: colors.infoBg,
    },
    reportChevron: {
        marginLeft: moderateScale(6),
        alignSelf: 'center',
    },
    reportInfo: {
        flex: 1,
    },
    reportTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
    },
    reportTitle: {
        flex: 1,
        fontSize: moderateScale(14.5),
        fontWeight: '700',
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
    reportMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: moderateScale(6),
    },
    reportMetaIcon: {
        marginRight: moderateScale(6),
    },
    reportMetaText: {
        fontSize: moderateScale(12),
        color: colors.subtitle,
    },
    completedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: moderateScale(12),
        paddingTop: moderateScale(12),
        borderTopWidth: moderateScale(1),
        borderTopColor: colors.border,
    },
    completedRowIcon: {
        marginRight: moderateScale(6),
    },
    completedText: {
        flex: 1,
        fontSize: moderateScale(12),
        fontWeight: '600',
        color: colors.success,
    },
    viewPhotoButton: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    completedThumb: {
        width: COMPLETED_THUMB_SIZE,
        height: COMPLETED_THUMB_SIZE,
        borderRadius: moderateScale(6),
        marginLeft: moderateScale(8),
        backgroundColor: colors.infoBg,
    },
    viewPhotoText: {
        marginLeft: moderateScale(8),
        fontSize: moderateScale(12),
        fontWeight: '700',
        color: colors.primary,
    },
    rejectedText: {
        flex: 1,
        fontSize: moderateScale(12),
        fontWeight: '600',
        color: colors.danger,
    },
    footerRow: {
        marginTop: moderateScale(20),
        marginHorizontal: moderateScale(20),
        flexDirection: 'row',
        alignItems: 'center',
    },
    footerDivider: {
        flex: 1,
        height: moderateScale(1),
        backgroundColor: colors.border,
    },
    footerText: {
        marginHorizontal: moderateScale(10),
        fontSize: moderateScale(12.5),
        color: colors.subtitle,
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
