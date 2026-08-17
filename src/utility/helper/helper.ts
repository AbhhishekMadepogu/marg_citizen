import { Linking, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

// Default is Android's legacy LocationManager (GPS_PROVIDER/NETWORK_PROVIDER
// checked via isProviderEnabled()). That check is unreliable across OEM
// skins — NETWORK_PROVIDER is deprecated/non-functional on many modern
// builds, and a slow/no GPS fix surfaces as a generic error indistinguishable
// from "location services off," even though Settings shows them on. Google
// Play Services' fused provider (already bundled as a native dependency)
// combines GPS/Wi-Fi/cell and resolves this reliably; iOS ignores the
// Android-only `locationProvider` key.
if (Platform.OS === 'android') {
    Geolocation.setRNConfiguration({
        skipPermissionRequests: false,
        locationProvider: 'playServices',
    });
}

export type LocationPermissionResult = {
    granted: boolean;
    hasPreciseLocation: boolean;
};

// Requests both FINE and COARSE together: on Android 12+ the system dialog
// offers a Precise/Approximate toggle, and a user picking "Approximate" is
// granted COARSE while FINE comes back denied. Checking FINE alone would
// treat that as a permission refusal even though the user tapped Allow.
export const requestLocationPermission = async (): Promise<LocationPermissionResult> => {
    if (Platform.OS === 'android') {
        const result = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
        ]);
        const hasPreciseLocation =
            result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
            PermissionsAndroid.RESULTS.GRANTED;
        const hasApproximateLocation =
            result[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
            PermissionsAndroid.RESULTS.GRANTED;
        return { granted: hasPreciseLocation || hasApproximateLocation, hasPreciseLocation };
    }
    return new Promise(resolve => {
        Geolocation.requestAuthorization(
            () => resolve({ granted: true, hasPreciseLocation: true }),
            () => resolve({ granted: false, hasPreciseLocation: false }),
        );
    });
};

// Android only: react-native-image-picker leaves CAMERA permission to the
// app once the manifest declares it, and throws (errorCode "others") if it
// isn't already granted before launchCamera is called. iOS handles its own
// camera permission prompt via NSCameraUsageDescription.
export const requestCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
        return true;
    }
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    return result === PermissionsAndroid.RESULTS.GRANTED;
};

export const openAppSettings = () => {
    if (Platform.OS === 'android') {
        Linking.sendIntent('android.settings.APPLICATION_DETAILS_SETTINGS');
    } else {
        Linking.openURL('app-settings:');
    }
};

export const openLocationSettings = () => {
    if (Platform.OS === 'android') {
        Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
    } else {
        Linking.openURL('app-settings:');
    }
};
