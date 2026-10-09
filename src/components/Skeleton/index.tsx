import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, StyleProp, View, ViewStyle } from 'react-native';
import styles from './styles';

// Opacities of the strips that make up the moving highlight band — stepped
// up then down so the band reads as a soft gradient without pulling in a
// native gradient library.
const BAND_STRIP_OPACITIES = [0.15, 0.35, 0.6, 0.35, 0.15];
const BAND_WIDTH_RATIO = 0.6;
const SHIMMER_DURATION_MS = 1200;

type SkeletonProps = {
    style?: StyleProp<ViewStyle>;
};

// A placeholder block with a left-to-right shimmer. Size and shape come
// entirely from `style` (width/height/borderRadius), so the same component
// stands in for thumbnails, text lines and badges.
export default function Skeleton({ style }: SkeletonProps) {
    const progress = useRef(new Animated.Value(0)).current;
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const loop = Animated.loop(
            Animated.timing(progress, {
                toValue: 1,
                duration: SHIMMER_DURATION_MS,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
            }),
        );
        loop.start();
        return () => loop.stop();
    }, [progress]);

    const handleLayout = (event: LayoutChangeEvent) => {
        setWidth(event.nativeEvent.layout.width);
    };

    const bandWidth = width * BAND_WIDTH_RATIO;
    const translateX = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [-bandWidth, width],
    });

    return (
        <View style={[styles.base, style]} onLayout={handleLayout}>
            {width > 0 ? (
                <Animated.View
                    style={[styles.band, { width: bandWidth, transform: [{ translateX }] }]}>
                    {BAND_STRIP_OPACITIES.map((opacity, index) => (
                        <View key={index} style={[styles.bandStrip, { opacity }]} />
                    ))}
                </Animated.View>
            ) : null}
        </View>
    );
}
