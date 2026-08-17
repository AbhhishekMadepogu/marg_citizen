import React from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import Hero from '../../../components/Hero';
import { useAuth } from '../../../hooks/useAuth';
import { appString } from '../../../utility/constants/appString';
import { themeColors } from '../../../utility/constants/themeColors';
import styles from './styles';

export default function ProfileScreen() {
    const { user, logout } = useAuth();

    const handleLogout = () => {
        Alert.alert(
            appString.profileScreen.logoutConfirmTitle,
            appString.profileScreen.logoutConfirmMessage,
            [
                { text: appString.profileScreen.logoutConfirmCancel, style: 'cancel' },
                {
                    text: appString.profileScreen.logoutConfirmConfirm,
                    style: 'destructive',
                    onPress: () => logout(),
                },
            ],
        );
    };

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
            <Hero />
            <View style={styles.content}>
                <Text style={styles.title}>{appString.profileScreen.title}</Text>

                <View style={styles.profileCard}>
                    <View style={styles.avatar}>
                        <Icon name="user" size={28} color={themeColors.subtitle} />
                    </View>
                    <View style={styles.profileInfo}>
                        <Text style={styles.name}>
                            {user?.fullName ?? appString.profileScreen.nameFallback}
                        </Text>
                        <View style={styles.metaRow}>
                            <Icon
                                name="phone"
                                size={13}
                                color={themeColors.primary}
                                style={styles.metaIcon}
                            />
                            <Text style={styles.metaText}>
                                {user?.phone ?? appString.profileScreen.phoneFallback}
                            </Text>
                        </View>
                    </View>
                </View>

                <TouchableOpacity style={styles.logoutButton} activeOpacity={0.8} onPress={handleLogout}>
                    <View style={styles.logoutLabelRow}>
                        <Icon
                            name="log-out"
                            size={16}
                            color={themeColors.danger}
                            style={styles.logoutIcon}
                        />
                        <Text style={styles.logoutText}>{appString.profileScreen.logoutButton}</Text>
                    </View>
                    <Icon name="chevron-right" size={18} color={themeColors.danger} />
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
}
