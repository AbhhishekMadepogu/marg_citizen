import React, { useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import FastImage, { ImageStyle } from '@d11/react-native-fast-image';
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
            <FastImage
                // Cached on disk + in memory keyed by URL alone (not the
                // Authorization header), so a refreshed token still hits the
                // cache. "immutable" is safe because a given issue's
                // before/after photo never changes once uploaded. Failed
                // loads (the 404 before an "after" photo exists) aren't
                // cached, so the photo shows up once it's uploaded.
                // FastImage also downsamples full-resolution camera photos
                // (e.g. 4080x3060) to the view's size while decoding.
                source={{
                    uri,
                    headers: authHeader ? { Authorization: authHeader } : undefined,
                    cache: FastImage.cacheControl.immutable,
                }}
                style={StyleSheet.absoluteFill}
                resizeMode={FastImage.resizeMode.cover}
                onLoad={() => setLoaded(true)}
                onError={() => setFailed(true)}
            />
            {loaded ? null : <Skeleton style={StyleSheet.absoluteFill} />}
        </View>
    );
}
