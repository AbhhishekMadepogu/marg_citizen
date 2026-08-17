import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../../utility/constants/themeColors';

const CARD_THUMB_SIZE = moderateScale(56);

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
        color: colors.subtitle,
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
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(12),
        paddingHorizontal: moderateScale(14),
        height: moderateScale(44),
    },
    filterButtonIcon: {
        marginRight: moderateScale(6),
    },
    filterButtonText: {
        fontSize: moderateScale(13.5),
        fontWeight: '700',
        color: colors.primary,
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
        marginBottom: moderateScale(12),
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
    reportPhotoFallback: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    reportChevron: {
        marginLeft: moderateScale(6),
        marginTop: moderateScale(6),
    },
    photoCompareRow: {
        flexDirection: 'row',
        gap: moderateScale(10),
        marginBottom: moderateScale(12),
    },
    photoCompareColumn: {
        flex: 1,
    },
    photoCompareLabel: {
        fontSize: moderateScale(11),
        fontWeight: '600',
        color: colors.subtitle,
        marginBottom: moderateScale(6),
    },
    photoCompareImageWrapper: {
        position: 'relative',
    },
    photoCompareImage: {
        width: '100%',
        aspectRatio: 1,
        borderRadius: moderateScale(10),
        backgroundColor: colors.infoBg,
    },
    photoExpandBadge: {
        position: 'absolute',
        bottom: moderateScale(6),
        right: moderateScale(6),
        width: moderateScale(20),
        height: moderateScale(20),
        borderRadius: moderateScale(6),
        backgroundColor: 'rgba(21, 26, 69, 0.55)',
        alignItems: 'center',
        justifyContent: 'center',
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
    completedText: {
        fontSize: moderateScale(12),
        fontWeight: '600',
        color: colors.success,
    },
    expectedCompletionText: {
        fontSize: moderateScale(12),
        fontWeight: '600',
        color: colors.warning,
    },
    rejectedText: {
        flex: 1,
        fontSize: moderateScale(12),
        fontWeight: '600',
        color: colors.danger,
    },
    footerRow: {
        marginTop: moderateScale(8),
        marginHorizontal: moderateScale(20),
        alignItems: 'center',
    },
    footerText: {
        marginTop: moderateScale(6),
        fontSize: moderateScale(12.5),
        color: colors.subtitle,
    },
});
