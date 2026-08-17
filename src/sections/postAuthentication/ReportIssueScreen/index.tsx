import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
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
import { useIssue, IssueType } from '../../../hooks/useIssue';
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

export default function ReportIssueScreen() {
    const navigation = useNavigation<NavigationProp<Record<string, object | undefined>>>();
    const {
        issueTypes,
        isLoadingIssueTypes,
        issueTypesError,
        loadIssueTypes,
        isSubmitting,
        submitError,
        submitIssue,
    } = useIssue();

    const [photo, setPhoto] = useState<Asset | null>(null);
    const [location, setLocation] = useState<Coordinates | null>(null);
    const [isFetchingLocation, setIsFetchingLocation] = useState(false);
    const [isCapturing, setIsCapturing] = useState(false);

    const [selectedIssueType, setSelectedIssueType] = useState<IssueType | null>(null);
    const [isIssueTypeModalVisible, setIsIssueTypeModalVisible] = useState(false);

    const [landmark, setLandmark] = useState('');

    // Read synchronously inside captureLocationForPhoto, which runs after the
    // async camera round-trip — state set in handleCapturePhoto could still
    // be stale by then, a ref can't be.
    const hasPreciseLocationRef = useRef(true);

    const isFormComplete = Boolean(photo?.uri && location && selectedIssueType);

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
        let resolved = false;
        let pendingErrorTimer: ReturnType<typeof setTimeout> | null = null;

        const finish = () => {
            setIsFetchingLocation(false);
            setIsCapturing(false);
        };

        Geolocation.getCurrentPosition(
            position => {
                resolved = true;
                if (pendingErrorTimer) {
                    clearTimeout(pendingErrorTimer);
                }
                setLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                });
                finish();
            },
            error => {
                // The Play Services fused provider can report a transient
                // "not available yet" error the instant a request starts,
                // just before the real fix lands via the success callback a
                // moment later — the native module treats that as terminal
                // instead of ignoring it. Give success a brief window to
                // still arrive and cancel this before alerting the user.
                pendingErrorTimer = setTimeout(() => {
                    if (resolved) {
                        return;
                    }
                    finish();
                    handleLocationError(error);
                }, 800);
            },
            { enableHighAccuracy: hasPreciseLocationRef.current, timeout: 15000, maximumAge: 0 },
        );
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

    const handleSubmit = async () => {
        if (!isFormComplete || !photo?.uri || !location || !selectedIssueType) {
            return;
        }
        const success = await submitIssue({
            categoryId: selectedIssueType.id,
            latitude: location.latitude,
            longitude: location.longitude,
            landmark,
            photo,
        });
        if (success) {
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
        }
    };

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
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
                            onPress={() => (issueTypesError ? loadIssueTypes() : setIsIssueTypeModalVisible(true))}>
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
                                        {issueTypesError}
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

                    {submitError ? <Text style={styles.submitErrorText}>{submitError}</Text> : null}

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
        </View>
    );
}
