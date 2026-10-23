import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Keyboard,
    KeyboardAvoidingView,
    Modal,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import FA5Icon from 'react-native-vector-icons/FontAwesome5';
import Geolocation, { GeolocationError } from '@react-native-community/geolocation';
import { launchCamera, Asset } from 'react-native-image-picker';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import Hero from '../../../components/Hero';
import { IssueType, useIssueTypes, useReportIssue } from '../../../hooks/useIssue';
import { appString } from '../../../utility/constants/appString';
import { navigationString } from '../../../utility/constants/navigationString';
import { themeColors } from '../../../utility/constants/themeColors';
import {
    openAppSettings,
    openLocationSettings,
    requestCameraPermission,
    requestLocationPermission,
} from '../../../utility/helper/helper';
import styles from './styles';

type Coordinates = {
    latitude: number;
    longitude: number;
};

// How many times to retry a transient POSITION_UNAVAILABLE before treating it
// as a real failure, and the gap between attempts — see captureLocationForPhoto.
const MAX_LOCATION_ATTEMPTS = 5;
// The first couple of attempts ask for a precise GPS fix; a GPS fix can take a
// long time (or never resolve at all indoors), so remaining attempts fall
// back to network/cell-based location, which resolves in a second or two and
// is precise enough for reporting a civic issue's approximate location.
const HIGH_ACCURACY_ATTEMPTS = 2;
const LOCATION_RETRY_DELAY_MS = 1500;
const DESCRIPTION_MAX_LENGTH = 500;

// "Others" is a catch-all category, so the issue type alone doesn't say what
// the problem is — a description is mandatory for it. Matched by name (the
// backend has no flag for it), tolerating "Other"/"others" variants.
const isOthersCategory = (issueType: IssueType | null) =>
    Boolean(issueType && /^others?$/i.test(issueType.name.trim()));

// POST /issues/report rejects coordinates outside every configured authority
// jurisdiction ("No authority jurisdiction covers coordinates lat=…, lng=…").
// Matched by message (the error only carries the `detail` text, not a code).
const isNoJurisdictionError = (error: Error) => /no authority jurisdiction covers/i.test(error.message);

export default function ReportIssueScreen() {
    const navigation = useNavigation<NavigationProp<Record<string, object | undefined>>>();
    const {
        data: issueTypesData,
        isFetching: isFetchingIssueTypes,
        error: issueTypesError,
        refetch: refetchIssueTypes,
    } = useIssueTypes();
    const issueTypes = issueTypesData ?? [];
    // "Fetching with nothing to show yet" rather than isPending, so a retry
    // after an error shows the loading state again too.
    const isLoadingIssueTypes = isFetchingIssueTypes && !issueTypesData;
    const {
        mutate: submitIssue,
        isPending: isSubmitting,
        error: submitError,
    } = useReportIssue();

    const [photo, setPhoto] = useState<Asset | null>(null);
    const [location, setLocation] = useState<Coordinates | null>(null);
    const [isFetchingLocation, setIsFetchingLocation] = useState(false);
    const [isCapturing, setIsCapturing] = useState(false);

    const [selectedIssueType, setSelectedIssueType] = useState<IssueType | null>(null);
    const [isIssueTypeModalVisible, setIsIssueTypeModalVisible] = useState(false);

    const [landmark, setLandmark] = useState('');
    const [description, setDescription] = useState('');

    // Read synchronously inside captureLocationForPhoto, which runs after the
    // async camera round-trip — state set in handleCapturePhoto could still
    // be stale by then, a ref can't be.
    const hasPreciseLocationRef = useRef(true);

    // The description box sits near the bottom of the form, so once the
    // keyboard has opened (and KeyboardAvoidingView has shrunk the scroll
    // area) scroll it — and the submit button below it — into view.
    const scrollViewRef = useRef<ScrollView>(null);
    const isDescriptionFocusedRef = useRef(false);
    useEffect(() => {
        const subscription = Keyboard.addListener('keyboardDidShow', () => {
            if (isDescriptionFocusedRef.current) {
                scrollViewRef.current?.scrollToEnd({ animated: true });
            }
        });
        return () => subscription.remove();
    }, []);

    const isDescriptionRequired = isOthersCategory(selectedIssueType);
    const isFormComplete = Boolean(
        photo?.uri &&
            location &&
            selectedIssueType &&
            (!isDescriptionRequired || description.trim()),
    );

    // Ask upfront, on screen load, so the system prompts are already
    // resolved by the time the user taps "capture photo" instead of
    // surprising them mid-flow. Denials are only surfaced with an alert
    // when the user actually tries to capture a photo (handleCapturePhoto).
    useEffect(() => {
        requestCameraPermission();
        requestLocationPermission().then(result => {
            hasPreciseLocationRef.current = result.hasPreciseLocation;
        });
    }, []);

    const handleLocationError = (error: GeolocationError) => {
        if (error.code === error.PERMISSION_DENIED) {
            Alert.alert(
                appString.ReportIssueScreen.locationPermissionTitle,
                appString.ReportIssueScreen.locationPermissionMessage,
                [
                    { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
                    { text: appString.ReportIssueScreen.openSettingsButton, onPress: openAppSettings },
                ],
            );
            return;
        }
        if (error.code === error.TIMEOUT) {
            // The provider stayed available the whole time but never produced a
            // fix within our budget (e.g. weak signal indoors) — this is not the
            // same failure as location services being off, so don't send the
            // user to Settings for something toggling a switch won't fix.
            Alert.alert(
                appString.ReportIssueScreen.locationTimeoutTitle,
                appString.ReportIssueScreen.locationTimeoutMessage,
                [
                    { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
                    { text: appString.ReportIssueScreen.retryButton, onPress: captureLocationForPhoto },
                ],
            );
            return;
        }
        Alert.alert(
            appString.ReportIssueScreen.locationServiceTitle,
            appString.ReportIssueScreen.locationServiceMessage,
            [
                { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
                { text: appString.ReportIssueScreen.openSettingsButton, onPress: openLocationSettings },
            ],
        );
    };

    // Fetches a fresh position for the photo that was just captured — the
    // reading has to reflect where the device was at the moment of capture,
    // not a position fetched before the camera opened.
    const captureLocationForPhoto = () => {
        setIsFetchingLocation(true);

        const finish = () => {
            setIsFetchingLocation(false);
            setIsCapturing(false);
        };

        // The Play Services fused provider frequently reports POSITION_UNAVAILABLE
        // the instant a request starts — before it has actually acquired a fix —
        // even though location services are genuinely on (this is a known
        // limitation of @react-native-community/geolocation's fused-provider
        // path: onLocationAvailability(false) fires eagerly). Treating that as
        // terminal is what caused the "turn on location" alert to show up with
        // location already on, so retry a few times, a beat apart, before
        // concluding it's a real failure — switching to a network/cell fix
        // (see HIGH_ACCURACY_ATTEMPTS above) partway through, since a GPS fix
        // may simply never arrive indoors or under a weak signal. TIMEOUT (the
        // provider stayed available but never produced a fix inside our own
        // timeout) is a different, non-transient failure and is not retried
        // here — handleLocationError surfaces a distinct message for it.
        const attempt = (attemptNumber: number) => {
            const useHighAccuracy = attemptNumber < HIGH_ACCURACY_ATTEMPTS && hasPreciseLocationRef.current;
            Geolocation.getCurrentPosition(
                position => {
                    setLocation({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                    });
                    finish();
                },
                error => {
                    const attemptsLeft = MAX_LOCATION_ATTEMPTS - attemptNumber - 1;
                    if (error.code === error.POSITION_UNAVAILABLE && attemptsLeft > 0) {
                        setTimeout(() => attempt(attemptNumber + 1), LOCATION_RETRY_DELAY_MS);
                        return;
                    }
                    finish();
                    handleLocationError(error);
                },
                { enableHighAccuracy: useHighAccuracy, timeout: 15000, maximumAge: 0 },
            );
        };

        attempt(0);
    };

    const openCamera = () => {
        launchCamera(
            { mediaType: 'photo', cameraType: 'back', saveToPhotos: false },
            response => {
                if (response.didCancel) {
                    setIsCapturing(false);
                    return;
                }
                if (response.errorCode) {
                    setIsCapturing(false);
                    Alert.alert(
                        appString.ReportIssueScreen.cameraErrorTitle,
                        response.errorMessage ?? response.errorCode,
                    );
                    console.log("message: ", response.errorMessage);
                    console.log("code: ", response.errorCode);
                    return;
                }
                const asset = response.assets?.[0];
                if (!asset?.uri) {
                    setIsCapturing(false);
                    return;
                }
                // isCapturing stays true — it now covers the location fetch
                // that captureLocationForPhoto runs, and gets cleared there.
                setPhoto(asset);
                captureLocationForPhoto();
            },
        );
    };

    const handleCapturePhoto = async () => {
        setIsCapturing(true);
        const hasCameraPermission = await requestCameraPermission();
        if (!hasCameraPermission) {
            setIsCapturing(false);
            Alert.alert(
                appString.ReportIssueScreen.cameraPermissionTitle,
                appString.ReportIssueScreen.cameraPermissionMessage,
                [
                    { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
                    { text: appString.ReportIssueScreen.openSettingsButton, onPress: openAppSettings },
                ],
            );
            return;
        }
        const locationPermission = await requestLocationPermission();
        if (!locationPermission.granted) {
            setIsCapturing(false);
            Alert.alert(
                appString.ReportIssueScreen.locationPermissionTitle,
                appString.ReportIssueScreen.locationPermissionMessage,
                [
                    { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
                    { text: appString.ReportIssueScreen.openSettingsButton, onPress: openAppSettings },
                ],
            );
            return;
        }
        hasPreciseLocationRef.current = locationPermission.hasPreciseLocation;
        openCamera();
    };

    const handleSelectIssueType = (type: IssueType) => {
        setSelectedIssueType(type);
        setIsIssueTypeModalVisible(false);
    };

    const handleSubmit = () => {
        if (!isFormComplete || !photo?.uri || !location || !selectedIssueType) {
            return;
        }
        submitIssue(
            {
                categoryId: selectedIssueType.id,
                latitude: location.latitude,
                longitude: location.longitude,
                landmark,
                description,
                photo,
            },
            {
                onSuccess: () => {
                    Alert.alert(
                        appString.ReportIssueScreen.reportSuccessTitle,
                        appString.ReportIssueScreen.reportSuccessMessage,
                        [
                            {
                                text: appString.ReportIssueScreen.reportSuccessConfirmButton,
                                onPress: () => navigation.navigate(navigationString.HistoryScreen),
                            },
                        ],
                    );
                    setPhoto(null);
                    setLocation(null);
                    setSelectedIssueType(null);
                    setLandmark('');
                    setDescription('');
                },
                onError: error => {
                    if (isNoJurisdictionError(error)) {
                        Alert.alert(
                            appString.ReportIssueScreen.noJurisdictionTitle,
                            error.message,
                            [{ text: appString.ReportIssueScreen.noJurisdictionConfirmButton }],
                        );
                    }
                },
            },
        );
    };

    return (
        // 'padding' on Android too: with targetSdk 35+ the app is forced
        // edge-to-edge on Android 15+, where the manifest's adjustResize no
        // longer shrinks the window. On older Android adjustResize still
        // applies, the view then sees no keyboard overlap, and adds none.
        <KeyboardAvoidingView style={styles.container} behavior="padding">
            <ScrollView
                ref={scrollViewRef}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <Hero />

                <View style={styles.content}>
                    <Text style={styles.greeting}>{appString.ReportIssueScreen.greeting}</Text>
                    <Text style={styles.subtitle}>{appString.ReportIssueScreen.subtitle}</Text>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>
                            {appString.ReportIssueScreen.uploadPhotoStep} <Text style={styles.required}>*</Text>
                        </Text>
                        <TouchableOpacity
                            style={styles.photoBox}
                            activeOpacity={0.85}
                            disabled={isCapturing}
                            onPress={handleCapturePhoto}>
                            {photo?.uri ? (
                                <Image
                                    source={{ uri: photo.uri }}
                                    style={styles.photoPreview}
                                    resizeMode="cover"
                                />
                            ) : (
                                <>
                                    <View style={styles.photoIconCircle}>
                                        <Icon name="camera" size={22} color={themeColors.primary} />
                                    </View>
                                    <Text style={styles.photoCta}>
                                        {appString.ReportIssueScreen.uploadPhotoCta}
                                    </Text>
                                    <Text style={styles.photoHint}>
                                        {appString.ReportIssueScreen.uploadPhotoHint}
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>
                            {appString.ReportIssueScreen.issueTypeStep} <Text style={styles.required}>*</Text>
                        </Text>
                        <TouchableOpacity
                            style={styles.fieldRow}
                            activeOpacity={0.85}
                            onPress={() => (issueTypesError ? refetchIssueTypes() : setIsIssueTypeModalVisible(true))}>
                            <Icon
                                name="alert-triangle"
                                size={16}
                                color={themeColors.subtitle}
                                style={styles.fieldRowIcon}
                            />
                            <View style={styles.fieldRowTextGroup}>
                                {isLoadingIssueTypes ? (
                                    <Text style={styles.fieldRowPlaceholder}>
                                        {appString.ReportIssueScreen.issueTypesLoading}
                                    </Text>
                                ) : issueTypesError ? (
                                    <Text style={[styles.fieldRowPlaceholder, styles.fieldRowErrorText]}>
                                        {issueTypesError.message}
                                    </Text>
                                ) : (
                                    <Text
                                        style={selectedIssueType ? styles.fieldRowValue : styles.fieldRowPlaceholder}>
                                        {selectedIssueType?.name ?? appString.ReportIssueScreen.issueTypePlaceholder}
                                    </Text>
                                )}
                            </View>
                            {isLoadingIssueTypes ? (
                                <ActivityIndicator size="small" color={themeColors.primary} />
                            ) : (
                                <Icon name="chevron-down" size={16} color={themeColors.subtitle} />
                            )}
                        </TouchableOpacity>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>
                            {appString.ReportIssueScreen.locationStep} <Text style={styles.required}>*</Text>
                        </Text>
                        <View style={styles.fieldRow}>
                            <Icon
                                name="map-pin"
                                size={16}
                                color={themeColors.subtitle}
                                style={styles.fieldRowIcon}
                            />
                            <View style={styles.fieldRowTextGroup}>
                                <Text style={styles.fieldRowSmallLabel}>
                                    {appString.ReportIssueScreen.locationLabel}
                                </Text>
                                {isFetchingLocation ? (
                                    <Text style={styles.fieldRowPlaceholder}>
                                        {appString.ReportIssueScreen.locationFetchingLabel}
                                    </Text>
                                ) : (
                                    <Text style={location ? styles.fieldRowValue : styles.fieldRowPlaceholder}>
                                        {location
                                            ? `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`
                                            : appString.ReportIssueScreen.locationPlaceholder}
                                    </Text>
                                )}
                            </View>
                            {isFetchingLocation && (
                                <ActivityIndicator size="small" color={themeColors.primary} />
                            )}
                        </View>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>
                            {appString.ReportIssueScreen.landmarkStep}{' '}
                            <Text style={styles.optional}>{appString.ReportIssueScreen.landmarkOptional}</Text>
                        </Text>
                        <View style={styles.fieldRow}>
                            <FA5Icon
                                name="landmark"
                                size={14}
                                color={themeColors.subtitle}
                                style={styles.fieldRowIcon}
                            />
                            <TextInput
                                style={styles.fieldRowInput}
                                placeholder={appString.ReportIssueScreen.landmarkPlaceholder}
                                placeholderTextColor={themeColors.placeholder}
                                value={landmark}
                                onChangeText={setLandmark}
                                returnKeyType="done"
                            />
                        </View>
                    </View>

                    <View style={styles.fieldGroup}>
                        <Text style={styles.fieldLabel}>
                            {appString.ReportIssueScreen.descriptionStep}{' '}
                            {isDescriptionRequired ? (
                                <Text style={styles.required}>*</Text>
                            ) : (
                                <Text style={styles.optional}>
                                    {appString.ReportIssueScreen.descriptionOptional}
                                </Text>
                            )}
                        </Text>
                        <View style={styles.descriptionBox}>
                            <TextInput
                                style={styles.descriptionInput}
                                placeholder={appString.ReportIssueScreen.descriptionPlaceholder}
                                placeholderTextColor={themeColors.placeholder}
                                value={description}
                                onChangeText={setDescription}
                                multiline
                                textAlignVertical="top"
                                maxLength={DESCRIPTION_MAX_LENGTH}
                                onFocus={() => {
                                    isDescriptionFocusedRef.current = true;
                                }}
                                onBlur={() => {
                                    isDescriptionFocusedRef.current = false;
                                }}
                            />
                            <Text style={styles.descriptionCounter}>
                                {description.length}/{DESCRIPTION_MAX_LENGTH}
                            </Text>
                        </View>
                        {isDescriptionRequired && !description.trim() ? (
                            <Text style={styles.descriptionHint}>
                                {appString.ReportIssueScreen.descriptionRequiredHint}
                            </Text>
                        ) : null}
                    </View>

                    {/* The no-jurisdiction error is shown as an alert instead. */}
                    {submitError && !isNoJurisdictionError(submitError) ? (
                        <Text style={styles.submitErrorText}>{submitError.message}</Text>
                    ) : null}

                    <TouchableOpacity
                        style={[
                            styles.submitButton,
                            (!isFormComplete || isSubmitting) && styles.submitButtonDisabled,
                        ]}
                        activeOpacity={0.85}
                        disabled={!isFormComplete || isSubmitting}
                        onPress={handleSubmit}>
                        {isSubmitting ? (
                            <ActivityIndicator size="small" color={themeColors.white} />
                        ) : (
                            <>
                                <Icon
                                    name="send"
                                    size={16}
                                    color={themeColors.white}
                                    style={styles.submitButtonIcon}
                                />
                                <Text style={styles.submitButtonText}>
                                    {appString.ReportIssueScreen.submitButton}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal
                visible={isIssueTypeModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setIsIssueTypeModalVisible(false)}>
                <TouchableOpacity
                    style={styles.modalBackdrop}
                    activeOpacity={1}
                    onPress={() => setIsIssueTypeModalVisible(false)}>
                    <TouchableOpacity activeOpacity={1} style={styles.modalSheet}>
                        <Text style={styles.modalTitle}>
                            {appString.ReportIssueScreen.issueTypeModalTitle}
                        </Text>
                        <ScrollView showsVerticalScrollIndicator={false}>
                            {issueTypes.map(type => (
                                <TouchableOpacity
                                    key={type.id}
                                    style={styles.modalOption}
                                    onPress={() => handleSelectIssueType(type)}>
                                    <Text
                                        style={[
                                            styles.modalOptionText,
                                            type.id === selectedIssueType?.id && styles.modalOptionTextSelected,
                                        ]}>
                                        {type.name}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </KeyboardAvoidingView>
    );
}
