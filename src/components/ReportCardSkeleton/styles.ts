import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../utility/constants/themeColors';

// Card geometry matches HistoryScreen's reportCard / reportThumb so the
// layout doesn't jump when real cards replace the placeholders.
const CARD_THUMB_SIZE = moderateScale(64);

export default StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: colors.white,
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(14),
        padding: moderateScale(12),
        marginHorizontal: moderateScale(20),
        marginTop: moderateScale(14),
    },
    thumb: {
        width: CARD_THUMB_SIZE,
        height: CARD_THUMB_SIZE,
        borderRadius: moderateScale(10),
        marginRight: moderateScale(12),
    },
    info: {
        flex: 1,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    titleLine: {
        width: '55%',
        height: moderateScale(14),
        borderRadius: moderateScale(4),
    },
    badge: {
        width: moderateScale(64),
        height: moderateScale(20),
        borderRadius: moderateScale(20),
    },
    metaLine: {
        marginTop: moderateScale(10),
        height: moderateScale(10),
        borderRadius: moderateScale(4),
    },
    metaLineLong: {
        width: '85%',
    },
    metaLineShort: {
        width: '60%',
    },
});
