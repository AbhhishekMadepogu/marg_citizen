import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PermissionsAndroid,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import FA5Icon from 'react-native-vector-icons/FontAwesome5';
import Geolocation, {
  GeolocationError,
} from '@react-native-community/geolocation';
import { launchCamera, Asset } from 'react-native-image-picker';
import { NavigationProp, useNavigation } from '@react-navigation/native';
import Hero from '../../../components/Hero';
import {
  IssueType,
  useIssueTypes,
  useReportIssue,
  useValidateIssuePhoto,
  useTranscribeVoice,
} from '../../../hooks/useIssue';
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
import Sound, {
  AVEncoderAudioQualityIOSType,
  AudioEncoderAndroidType,
  AudioSourceAndroidType,
} from 'react-native-nitro-sound';
type Coordinates = {
  latitude: number;
  longitude: number;
};

const MAX_LOCATION_ATTEMPTS = 5;

const HIGH_ACCURACY_ATTEMPTS = 2;
const LOCATION_RETRY_DELAY_MS = 1500;
const DESCRIPTION_MAX_LENGTH = 500;

const isOthersCategory = (issueType: IssueType | null) =>
  Boolean(issueType && /^others?$/i.test(issueType.name.trim()));

const isNoJurisdictionError = (error: Error) =>
  /no authority jurisdiction covers/i.test(error.message);

export default function ReportIssueScreen() {
  const navigation =
    useNavigation<NavigationProp<Record<string, object | undefined>>>();
  const {
    data: issueTypesData,
    isFetching: isFetchingIssueTypes,
    error: issueTypesError,
    refetch: refetchIssueTypes,
  } = useIssueTypes();
  const issueTypes = issueTypesData ?? [];

  const isLoadingIssueTypes = isFetchingIssueTypes && !issueTypesData;
  const {
    mutate: submitIssue,
    isPending: isSubmitting,
    error: submitError,
  } = useReportIssue();
  const {
    mutate: validatePhoto,
    isPending: isValidating,
    error: validateError,
  } = useValidateIssuePhoto();
  const [photo, setPhoto] = useState<Asset | null>(null);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  const [selectedIssueType, setSelectedIssueType] = useState<IssueType | null>(
    null,
  );
  const [isIssueTypeModalVisible, setIsIssueTypeModalVisible] = useState(false);

  const [landmark, setLandmark] = useState('');
  const [description, setDescription] = useState('');
  const {
    mutateAsync: transcribeVoice,
    isPending: isTranscribing,
    error: transcribeError,
  } = useTranscribeVoice();
  const audioSet = {
    AudioSamplingRate: 16000,
    AudioEncodingBitRate: 64000,
    AudioChannels: 1,

    AVSampleRateKeyIOS: 16000,
    AVFormatIDKeyIOS: 'aac',
    AVEncoderAudioQualityKeyIOS: AVEncoderAudioQualityIOSType.medium,
    AVNumberOfChannelsKeyIOS: 1,

    AudioEncoderAndroid: AudioEncoderAndroidType.AAC,
    AudioSourceAndroid: AudioSourceAndroidType.MIC,
  };
  const [isRecording, setIsRecording] = useState(false);
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [recordTime, setRecordTime] = useState('00:00');
  const requestMicrophonePermission = async () => {
    if (Platform.OS !== 'android') {
      return true;
    }

    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone Permission',
        message:
          'MARG needs microphone access to record your issue description.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      },
    );

    return permission === PermissionsAndroid.RESULTS.GRANTED;
  };

  const startVoiceRecording = async () => {
    try {
      const granted = await requestMicrophonePermission();

      if (!granted) {
        Alert.alert(
          'Permission Required',
          'Please allow microphone access to record your description.',
        );
        return;
      }

      setIsStartingRecording(true);
      setRecordTime('00:00');

      const path = await Sound.startRecorder(undefined, audioSet);

      Sound.addRecordBackListener(e => {
        setRecordTime(Sound.mmss(Math.floor(e.currentPosition / 1000)));
      });

      setIsRecording(true);
      console.log('Recording started:', path);
    } catch (error) {
      Alert.alert(
        'Recording Error',
        error instanceof Error ? error.message : 'Unable to start recording.',
      );
    } finally {
      setIsStartingRecording(false);
    }
  };

  const stopVoiceRecording = async () => {
    try {
      const audioPath = await Sound.stopRecorder();

      Sound.removeRecordBackListener();
      setIsRecording(false);

      if (!audioPath || audioPath === 'recorder already stopped') {
        throw new Error('No audio recording was created.');
      }

      const audioUri = audioPath.startsWith('file://')
        ? audioPath
        : `file://${audioPath}`;

      const result = await transcribeVoice({
        audio: {
          uri: audioUri,
          type: 'audio/mp4',
          name: Platform.OS === 'ios' ? 'voice-note.m4a' : 'voice-note.mp4',
        },
      });
      console.log(audioUri);
      console.log(audioPath);
      setDescription(result.description);

      console.log('Transcription:', result);
    } catch (error) {
      Alert.alert(
        'Transcription Failed',
        error instanceof Error
          ? error.message
          : 'Unable to transcribe your voice note.',
      );
    }
  };
  const hasPreciseLocationRef = useRef(true);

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
          {
            text: appString.ReportIssueScreen.openSettingsButton,
            onPress: openAppSettings,
          },
        ],
      );
      return;
    }
    if (error.code === error.TIMEOUT) {
      Alert.alert(
        appString.ReportIssueScreen.locationTimeoutTitle,
        appString.ReportIssueScreen.locationTimeoutMessage,
        [
          { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
          {
            text: appString.ReportIssueScreen.retryButton,
            onPress: captureLocationForPhoto,
          },
        ],
      );
      return;
    }
    Alert.alert(
      appString.ReportIssueScreen.locationServiceTitle,
      appString.ReportIssueScreen.locationServiceMessage,
      [
        { text: appString.ReportIssueScreen.cancelButton, style: 'cancel' },
        {
          text: appString.ReportIssueScreen.openSettingsButton,
          onPress: openLocationSettings,
        },
      ],
    );
  };

  const captureLocationForPhoto = () => {
    setIsFetchingLocation(true);

    const finish = () => {
      setIsFetchingLocation(false);
      setIsCapturing(false);
    };

    const attempt = (attemptNumber: number) => {
      const useHighAccuracy =
        attemptNumber < HIGH_ACCURACY_ATTEMPTS && hasPreciseLocationRef.current;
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
            setTimeout(
              () => attempt(attemptNumber + 1),
              LOCATION_RETRY_DELAY_MS,
            );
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
      {
        mediaType: 'photo',
        cameraType: 'back',
        saveToPhotos: false,
        quality: 0.8,
      },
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
          return;
        }

        const asset = response.assets?.[0];

        if (!asset?.uri) {
          setIsCapturing(false);
          return;
        }

        validatePhoto(
          { photo: asset },
          {
            onSuccess: data => {
              handlePhotoValidation(data, asset);
            },
            onError: error => {
              setIsCapturing(false);
              Alert.alert(
                'Validation Failed',
                error.message || 'Unable to validate photo.',
              );
            },
          },
        );
      },
    );
  };
  const normalizeCategory = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9]/g, '');

  const handlePhotoValidation = (data: any, asset: Asset) => {
    setIsCapturing(false);
    console.log('VALIDATION RESPONSE:', JSON.stringify(data, null, 2));
    console.log('SELECTED ISSUE TYPE:', selectedIssueType?.name);

    const blurStatus = data.blur_status;

    // 1. Image quality warning
    if (blurStatus?.is_blur === true || blurStatus?.is_moderate === true) {
      showPhotoDecision(
        'Image Quality Warning',
        'The captured image may not be clear enough. Do you want to retake the photo or proceed anyway?',
        asset,
      );
      return;
    }

    // 2. No detections
    if (!Array.isArray(data.detections) || data.detections.length === 0) {
      showPhotoDecision(
        'No Issue Type Found',
        "We couldn't identify an issue in this image. Please capture another photo or proceed anyway.",
        asset,
      );
      return;
    }

    // 3. Compare detected categories with selected issue type
    const selectedCategory = normalizeCategory(selectedIssueType?.name ?? '');

    const detectedCategories = data.detections
      .map((detection: any) => detection.class_name)
      .filter(
        (category: unknown): category is string => typeof category === 'string',
      )
      .map((category: string) => normalizeCategory(category));

    console.log('SELECTED CATEGORY:', selectedCategory);
    console.log('DETECTED CATEGORIES:', detectedCategories);

    if (
      selectedCategory &&
      detectedCategories.length > 0 &&
      !detectedCategories.includes(selectedCategory)
    ) {
      const detectedNames = data.detections
        .map((detection: any) => detection.class_name)
        .filter(Boolean)
        .join(', ');

      showPhotoDecision(
        'Issue Type Mismatch',
        'The selected issue type isn’t detected from the image. Would you like to retake the photo or continue anyway?',
        asset,
      );
      return;
    }

    // 4. Image quality is clear and the category matches
    acceptPhoto(asset);
  };
  const acceptPhoto = (asset: Asset) => {
    setPhoto(asset);
    captureLocationForPhoto();
  };

  const showPhotoDecision = (title: string, message: string, asset: Asset) => {
    setIsCapturing(false);

    Alert.alert(title, message, [
      {
        text: 'Retake Photo',
        style: 'cancel',
        onPress: () => {
          setPhoto(null);
          handleCapturePhoto();
        },
      },
      {
        text: 'Proceed Anyway',
        onPress: () => acceptPhoto(asset),
      },
    ]);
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
          {
            text: appString.ReportIssueScreen.openSettingsButton,
            onPress: openAppSettings,
          },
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
          {
            text: appString.ReportIssueScreen.openSettingsButton,
            onPress: openAppSettings,
          },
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
                onPress: () =>
                  navigation.navigate(navigationString.HistoryScreen),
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
              [
                {
                  text: appString.ReportIssueScreen.noJurisdictionConfirmButton,
                },
              ],
            );
          }
        },
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Hero />

        <View style={styles.content}>
          <Text style={styles.greeting}>
            {appString.ReportIssueScreen.greeting}
          </Text>
          <Text style={styles.subtitle}>
            {appString.ReportIssueScreen.subtitle}
          </Text>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {appString.ReportIssueScreen.issueTypeStep}{' '}
              <Text style={styles.required}>*</Text>
            </Text>
            <TouchableOpacity
              style={styles.fieldRow}
              activeOpacity={0.85}
              onPress={() =>
                issueTypesError
                  ? refetchIssueTypes()
                  : setIsIssueTypeModalVisible(true)
              }
            >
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
                  <Text
                    style={[
                      styles.fieldRowPlaceholder,
                      styles.fieldRowErrorText,
                    ]}
                  >
                    {issueTypesError.message}
                  </Text>
                ) : (
                  <Text
                    style={
                      selectedIssueType
                        ? styles.fieldRowValue
                        : styles.fieldRowPlaceholder
                    }
                  >
                    {selectedIssueType?.name ??
                      appString.ReportIssueScreen.issueTypePlaceholder}
                  </Text>
                )}
              </View>
              {isLoadingIssueTypes ? (
                <ActivityIndicator size="small" color={themeColors.primary} />
              ) : (
                <Icon
                  name="chevron-down"
                  size={16}
                  color={themeColors.subtitle}
                />
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {appString.ReportIssueScreen.uploadPhotoStep}{' '}
              <Text style={styles.required}>*</Text>
            </Text>
            <TouchableOpacity
              style={styles.photoBox}
              activeOpacity={0.85}
              disabled={!selectedIssueType || isCapturing || isValidating}
              onPress={handleCapturePhoto}
            >
              {isValidating ? (
                <View>
                  <ActivityIndicator size="large" color={themeColors.primary} />
                  <Text style={styles.photoCta}>Validating photo...</Text>
                </View>
              ) : photo?.uri ? (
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
              {appString.ReportIssueScreen.locationStep}{' '}
              <Text style={styles.required}>*</Text>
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
                  <Text
                    style={
                      location
                        ? styles.fieldRowValue
                        : styles.fieldRowPlaceholder
                    }
                  >
                    {location
                      ? `${location.latitude.toFixed(
                          6,
                        )}, ${location.longitude.toFixed(6)}`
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
              <Text style={styles.optional}>
                {appString.ReportIssueScreen.landmarkOptional}
              </Text>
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

              {/* Voice recording button */}
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={isStartingRecording || isTranscribing}
                onPress={isRecording ? stopVoiceRecording : startVoiceRecording}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  alignSelf: 'flex-start',
                  backgroundColor: isRecording
                    ? '#FEE2E2'
                    : themeColors.primary,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 8,
                  marginTop: 10,
                  opacity: isStartingRecording || isTranscribing ? 0.6 : 1,
                }}
              >
                {isStartingRecording || isTranscribing ? (
                  <ActivityIndicator
                    size="small"
                    color={isRecording ? '#DC2626' : themeColors.white}
                  />
                ) : (
                  <Icon
                    name={isRecording ? 'square' : 'mic'}
                    size={16}
                    color={isRecording ? '#DC2626' : themeColors.white}
                  />
                )}

                <Text
                  style={{
                    marginLeft: 8,
                    color: isRecording ? '#DC2626' : themeColors.white,
                    fontWeight: '600',
                    fontSize: 13,
                  }}
                >
                  {isStartingRecording
                    ? 'Starting...'
                    : isTranscribing
                    ? 'Converting voice to text...'
                    : isRecording
                    ? `Stop Recording (${recordTime})`
                    : 'Describe using Voice'}
                </Text>
              </TouchableOpacity>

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
            onPress={handleSubmit}
          >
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
        onRequestClose={() => setIsIssueTypeModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setIsIssueTypeModalVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {appString.ReportIssueScreen.issueTypeModalTitle}
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {issueTypes.map(type => (
                <TouchableOpacity
                  key={type.id}
                  style={styles.modalOption}
                  onPress={() => handleSelectIssueType(type)}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      type.id === selectedIssueType?.id &&
                        styles.modalOptionTextSelected,
                    ]}
                  >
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
