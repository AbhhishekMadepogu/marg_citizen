import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../../utility/constants/themeColors';

const AVATAR_SIZE = moderateScale(56);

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
    },
    title: {
        fontSize: moderateScale(20),
        fontWeight: '800',
        color: colors.navy,
    },
    profileCard: {
        marginTop: moderateScale(16),
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.white,
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(14),
        padding: moderateScale(16),
    },
    avatar: {
        width: AVATAR_SIZE,
        height: AVATAR_SIZE,
        borderRadius: AVATAR_SIZE / 2,
        backgroundColor: colors.infoBg,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: moderateScale(14),
    },
    profileInfo: {
        flex: 1,
    },
    name: {
        fontSize: moderateScale(16),
        fontWeight: '700',
        color: colors.navy,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: moderateScale(6),
    },
    metaIcon: {
        marginRight: moderateScale(6),
    },
    metaText: {
        fontSize: moderateScale(13),
        color: colors.subtitle,
    },
    logoutButton: {
        marginTop: moderateScale(16),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: moderateScale(1),
        borderColor: colors.dangerBg,
        backgroundColor: colors.dangerBg,
        borderRadius: moderateScale(14),
        paddingVertical: moderateScale(14),
        paddingHorizontal: moderateScale(16),
    },
    logoutLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logoutIcon: {
        marginRight: moderateScale(8),
    },
    logoutText: {
        fontSize: moderateScale(14.5),
        fontWeight: '700',
        color: colors.danger,
    },
});
