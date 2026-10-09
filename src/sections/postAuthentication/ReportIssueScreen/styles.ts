import { StyleSheet } from 'react-native';
import { moderateScale } from 'react-native-size-matters';
import { themeColors as colors } from '../../../utility/constants/themeColors';

const PHOTO_BOX_HEIGHT = moderateScale(160);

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
    greeting: {
        fontSize: moderateScale(20),
        fontWeight: '800',
        color: colors.navy,
    },
    subtitle: {
        marginTop: moderateScale(4),
        fontSize: moderateScale(13),
        color: colors.subtitle,
    },
    fieldGroup: {
        marginTop: moderateScale(22),
    },
    fieldLabel: {
        fontSize: moderateScale(13.5),
        fontWeight: '700',
        color: colors.navy,
    },
    required: {
        color: colors.danger,
    },
    optional: {
        fontSize: moderateScale(12),
        fontWeight: '400',
        color: colors.subtitle,
    },
    photoBox: {
        marginTop: moderateScale(10),
        height: PHOTO_BOX_HEIGHT,
        borderWidth: moderateScale(1.5),
        borderStyle: 'dashed',
        borderColor: colors.border,
        borderRadius: moderateScale(14),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.infoBg,
        overflow: 'hidden',
    },
    photoPreview: {
        width: '100%',
        height: '100%',
    },
    photoIconCircle: {
        width: moderateScale(48),
        height: moderateScale(48),
        borderRadius: moderateScale(24),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.white,
        marginBottom: moderateScale(10),
    },
    photoCta: {
        fontSize: moderateScale(14),
        fontWeight: '700',
        color: colors.primary,
    },
    photoHint: {
        marginTop: moderateScale(2),
        fontSize: moderateScale(11.5),
        color: colors.subtitle,
    },
    fieldRow: {
        marginTop: moderateScale(10),
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(12),
        paddingHorizontal: moderateScale(14),
        height: moderateScale(52),
    },
    fieldRowIcon: {
        marginRight: moderateScale(10),
    },
    fieldRowTextGroup: {
        flex: 1,
    },
    fieldRowValue: {
        fontSize: moderateScale(14),
        fontWeight: '600',
        color: colors.navy,
    },
    fieldRowPlaceholder: {
        fontSize: moderateScale(14),
        color: colors.placeholder,
    },
    fieldRowErrorText: {
        color: colors.danger,
    },
    fieldRowSmallLabel: {
        fontSize: moderateScale(10.5),
        color: colors.subtitle,
    },
    fieldRowInput: {
        flex: 1,
        fontSize: moderateScale(14),
        color: colors.navy,
        padding: 0,
    },
    descriptionBox: {
        marginTop: moderateScale(10),
        borderWidth: moderateScale(1),
        borderColor: colors.border,
        borderRadius: moderateScale(12),
        paddingHorizontal: moderateScale(14),
        paddingTop: moderateScale(12),
        paddingBottom: moderateScale(8),
    },
    descriptionInput: {
        minHeight: moderateScale(84),
        fontSize: moderateScale(14),
        color: colors.navy,
        padding: 0,
    },
    descriptionCounter: {
        marginTop: moderateScale(6),
        alignSelf: 'flex-end',
        fontSize: moderateScale(11),
        color: colors.placeholder,
    },
    descriptionHint: {
        marginTop: moderateScale(6),
        fontSize: moderateScale(12),
        color: colors.danger,
    },
    submitErrorText: {
        marginTop: moderateScale(16),
        fontSize: moderateScale(13),
        color: colors.danger,
        textAlign: 'center',
    },
    submitButton: {
        marginTop: moderateScale(28),
        flexDirection: 'row',
        width: '100%',
        height: moderateScale(54),
        borderRadius: moderateScale(14),
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    submitButtonDisabled: {
        backgroundColor: colors.primaryDisabled,
    },
    submitButtonIcon: {
        marginRight: moderateScale(8),
    },
    submitButtonText: {
        color: colors.white,
        fontSize: moderateScale(16),
        fontWeight: '700',
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(21, 26, 69, 0.4)',
        justifyContent: 'flex-end',
    },
    modalSheet: {
        backgroundColor: colors.white,
        borderTopLeftRadius: moderateScale(20),
        borderTopRightRadius: moderateScale(20),
        paddingHorizontal: moderateScale(20),
        paddingTop: moderateScale(18),
        paddingBottom: moderateScale(32),
        maxHeight: '60%',
    },
    modalTitle: {
        fontSize: moderateScale(16),
        fontWeight: '800',
        color: colors.navy,
        marginBottom: moderateScale(8),
    },
    modalOption: {
        paddingVertical: moderateScale(14),
        borderBottomWidth: moderateScale(1),
        borderBottomColor: colors.border,
    },
    modalOptionText: {
        fontSize: moderateScale(15),
        color: colors.navy,
    },
    modalOptionTextSelected: {
        fontWeight: '700',
        color: colors.primary,
    },
});
