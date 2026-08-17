import React from 'react';
import { Image, ImageBackground, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import margLogo from '../../assets/icons/margLogo';
import styles from './styles';

const backgroundImage = require('../../assets/images/hero.png');

export default function Hero() {
    return (
        <ImageBackground source={backgroundImage} style={styles.heroImage} resizeMode="cover">
            <SafeAreaView edges={['top']} style={styles.heroContent}>
                <View style={styles.headerRow}>
                    <Image source={margLogo} style={styles.logoImage} resizeMode="contain" />
                </View>
            </SafeAreaView>
        </ImageBackground>
    );
}
