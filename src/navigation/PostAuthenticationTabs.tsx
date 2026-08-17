import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from 'react-native-vector-icons/FontAwesome';
import { appString } from '../utility/constants/appString';
import { navigationString } from '../utility/constants/navigationString';
import { themeColors } from '../utility/constants/themeColors';
import ReportIssueScreen from '../sections/postAuthentication/ReportIssueScreen';
import HistoryScreen from '../sections/postAuthentication/HistoryScreen';
import ProfileScreen from '../sections/postAuthentication/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function PostAuthenticationTabs() {
    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: themeColors.primary,
                tabBarInactiveTintColor: themeColors.subtitle,
                tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            }}>
            <Tab.Screen
                name={navigationString.reportIssueScreen}
                component={ReportIssueScreen}
                options={{
                    tabBarLabel: appString.ReportIssueScreen.tabLabel,
                    tabBarIcon: ({ color, size }) => <Icon name="home" size={size} color={color} />,
                }}
            />
            <Tab.Screen
                name={navigationString.HistoryScreen}
                component={HistoryScreen}
                options={{
                    tabBarLabel: appString.historyScreen.tabLabel,
                    tabBarIcon: ({ color, size }) => <Icon name="clock-o" size={size} color={color} />,
                }}
            />
            <Tab.Screen
                name={navigationString.profileScreen}
                component={ProfileScreen}
                options={{
                    tabBarLabel: appString.profileScreen.tabLabel,
                    tabBarIcon: ({ color, size }) => <Icon name="user" size={size} color={color} />,
                }}
            />
        </Tab.Navigator>
    );
}
