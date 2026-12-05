import React from 'react';
import { Platform, Image, TouchableOpacity, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Calendar,
  HandCoins,
  UserCheck,
  FileText,
  Languages
} from 'lucide-react-native';

import { colors } from '../theme/colors';
import { useLanguage } from '../services/i18n';
import HomeScreen from '../screens/HomeScreen';
import MeetingScreen from '../screens/MeetingScreen';
import LoansScreen from '../screens/LoansScreen';
import CkycScreen from '../screens/CkycScreen';
import ReportsScreen from '../screens/ReportsScreen';

const Tab = createBottomTabNavigator();

export default function RootNavigator() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 16);
  const { toggleLanguage, t } = useLanguage();

  return (
    <NavigationContainer>
      <Tab.Navigator
        detachInactiveScreens={true}
        screenOptions={{
          lazy: true,
          animation: 'none',
          headerStyle: { backgroundColor: colors.surface, elevation: 1, shadowOpacity: 0.05 },
          headerShadowVisible: false,
          headerTitleStyle: { fontWeight: '900', color: colors.primary, fontSize: 17 },
          headerRight: () => (
            <TouchableOpacity
              onPress={toggleLanguage}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Switch language"
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                marginRight: 14,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 16,
                backgroundColor: colors.primaryLight || '#FFF0F5',
                borderWidth: 1,
                borderColor: colors.primary,
              }}
            >
              <Languages size={15} color={colors.primary} strokeWidth={2.3} />
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>
                {t('langButtonLabel')}
              </Text>
            </TouchableOpacity>
          ),
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            height: 60 + bottomInset,
            paddingBottom: bottomInset,
            paddingTop: 8,
            elevation: 8,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.05,
            shadowRadius: 8
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: { fontWeight: '800', fontSize: 10 },
          tabBarHideOnKeyboard: true
        }}
      >
        <Tab.Screen
          name="HomeTab"
          component={HomeScreen}
          options={{
            title: t('appTitle'),
            headerLeft: () => (
              <Image
                source={require('../../assets/icon.png')}
                style={{ width: 30, height: 30, marginLeft: 16, borderRadius: 15 }}
              />
            ),
            tabBarLabel: t('tabHome'),
            tabBarIcon: ({ color, size }) => <Home size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="MeetingTab"
          component={MeetingScreen}
          options={{
            title: t('headerMeeting'),
            tabBarLabel: t('tabMeeting'),
            tabBarIcon: ({ color, size }) => <Calendar size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="LoansTab"
          component={LoansScreen}
          options={{
            title: t('headerLoans'),
            tabBarLabel: t('tabLoans'),
            tabBarIcon: ({ color, size }) => <HandCoins size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="CkycTab"
          component={CkycScreen}
          options={{
            title: t('headerCkyc'),
            tabBarLabel: t('tabCkyc'),
            tabBarIcon: ({ color, size }) => <UserCheck size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="ReportsTab"
          component={ReportsScreen}
          options={{
            title: t('headerReports'),
            tabBarLabel: t('tabReports'),
            tabBarIcon: ({ color, size }) => <FileText size={size} color={color} strokeWidth={2.4} />
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
