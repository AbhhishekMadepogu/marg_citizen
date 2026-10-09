import React, { useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import Skeleton from '../Skeleton';
import { themeColors } from '../../utility/constants/themeColors';
import styles from './styles';

// Wraps the /media/{issue_id}/{type} image with a fallback: that endpoint
// 404s until a photo of that type actually exists (e.g. "after" before the
// issue is resolved), so a load failure falls back to a placeholder icon
// rather than a broken image box. A shimmer covers the box until the image
// has loaded, since these authenticated media requests can be slow.
type ReportPhotoProps = {
    uri: string;
    authHeader?: string;
    style: StyleProp<ImageStyle>;
};

export default function ReportPhoto({ uri, authHeader, style }: ReportPhotoProps) {
    const [failed, setFailed] = useState(false);
    const [loaded, setLoaded] = useState(false);
    // The outer box takes the caller's size/margins/radius; the image and
    // shimmer just fill it.
    const boxStyle = [style as StyleProp<ViewStyle>, styles.box];

    if (failed) {
        return (
            <View style={[boxStyle, styles.fallback]}>
                <Icon name="image" size={18} color={themeColors.subtitle} />
            </View>
        );
    }

    return (
        <View style={boxStyle}>
            <Image
                source={{ uri, headers: authHeader ? { Authorization: authHeader } : undefined }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                // Field-staff "after" photos arrive at full camera resolution
                // (e.g. 4080x3060 ≈ 50 MB decoded). Android won't draw a
                // bitmap that large into a small view, so have it downsample
                // to the view's size while decoding instead.
                resizeMethod="resize"
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
            />
            {loaded ? null : <Skeleton style={StyleSheet.absoluteFill} />}
        </View>
    );
}
