import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from './src/navigation/RootNavigator';
import GlobalErrorBoundary, { setupGlobalErrorHandler } from './src/components/GlobalErrorBoundary';

// Initialize global uncaught JS exception handler to prevent unhandled crash terminations
setupGlobalErrorHandler();

export default function App() {
  return (
    <GlobalErrorBoundary>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor="#FFFFFF" />
        <RootNavigator />
      </SafeAreaProvider>
    </GlobalErrorBoundary>
  );
}

