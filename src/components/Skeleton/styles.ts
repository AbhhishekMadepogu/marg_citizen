import { StyleSheet } from 'react-native';
import { themeColors as colors } from '../../utility/constants/themeColors';

export default StyleSheet.create({
    base: {
        backgroundColor: colors.skeleton,
        overflow: 'hidden',
    },
    band: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        flexDirection: 'row',
    },
    bandStrip: {
        flex: 1,
        backgroundColor: colors.white,
    },
});
