import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Skeleton from '../Skeleton';
import styles from './styles';

const FADE_IN_DURATION_MS = 300;
const STAGGER_MS = 80;

type ReportCardSkeletonProps = {
    // Position in the placeholder list — each card fades in a beat after
    // the one above it, so the list cascades in rather than popping.
    index?: number;
};

// Placeholder that mirrors HistoryScreen's report card (thumbnail, title +
// status badge, two meta lines) while /issues/my-reports is loading.
export default function ReportCardSkeleton({ index = 0 }: ReportCardSkeletonProps) {
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const animation = Animated.timing(opacity, {
            toValue: 1,
            duration: FADE_IN_DURATION_MS,
            delay: index * STAGGER_MS,
            useNativeDriver: true,
        });
        animation.start();
        return () => animation.stop();
    }, [opacity, index]);

    return (
        <Animated.View style={[styles.card, { opacity }]}>
            <Skeleton style={styles.thumb} />
            <View style={styles.info}>
                <View style={styles.topRow}>
                    <Skeleton style={styles.titleLine} />
                    <Skeleton style={styles.badge} />
                </View>
                <Skeleton style={[styles.metaLine, styles.metaLineLong]} />
                <Skeleton style={[styles.metaLine, styles.metaLineShort]} />
            </View>
        </Animated.View>
    );
}
