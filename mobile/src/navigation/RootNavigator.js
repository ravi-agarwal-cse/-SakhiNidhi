import React from 'react';
import { Platform, Image } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Calendar,
  HandCoins,
  UserCheck,
  FileText
} from 'lucide-react-native';

import { colors } from '../theme/colors';
import HomeScreen from '../screens/HomeScreen';
import MeetingScreen from '../screens/MeetingScreen';
import LoansScreen from '../screens/LoansScreen';
import CkycScreen from '../screens/CkycScreen';
import ReportsScreen from '../screens/ReportsScreen';

const Tab = createBottomTabNavigator();

export default function RootNavigator() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 16);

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
            title: 'सखीनिधि (SakhiNidhi)',
            headerLeft: () => (
              <Image
                source={require('../../assets/icon.png')}
                style={{ width: 30, height: 30, marginLeft: 16, borderRadius: 15 }}
              />
            ),
            tabBarLabel: 'होम',
            tabBarIcon: ({ color, size }) => <Home size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="MeetingTab"
          component={MeetingScreen}
          options={{
            title: 'साप्ताहिक बैठक',
            tabBarLabel: 'बैठक',
            tabBarIcon: ({ color, size }) => <Calendar size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="LoansTab"
          component={LoansScreen}
          options={{
            title: 'ऋण व किस्त',
            tabBarLabel: 'ऋण',
            tabBarIcon: ({ color, size }) => <HandCoins size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="CkycTab"
          component={CkycScreen}
          options={{
            title: 'सचिव CKYC केंद्र',
            tabBarLabel: 'CKYC',
            tabBarIcon: ({ color, size }) => <UserCheck size={size} color={color} strokeWidth={2.4} />
          }}
        />
        <Tab.Screen
          name="ReportsTab"
          component={ReportsScreen}
          options={{
            title: 'रिपोर्ट व पासबुक',
            tabBarLabel: 'रिपोर्ट',
            tabBarIcon: ({ color, size }) => <FileText size={size} color={color} strokeWidth={2.4} />
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
