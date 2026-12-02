import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';

import { colors as COLORS } from '../theme/colors';

/**
 * Configure global unhandled JS exception handler to prevent native crash exits.
 * Intercepts uncaught runtime errors and forwards to Metro RedBox in __DEV__.
 */
export function setupGlobalErrorHandler() {
  const errorUtils = globalThis.ErrorUtils || (typeof global !== 'undefined' ? global.ErrorUtils : null);
  if (errorUtils && typeof errorUtils.setGlobalHandler === 'function') {
    const originalHandler = typeof errorUtils.getGlobalHandler === 'function' ? errorUtils.getGlobalHandler() : null;
    errorUtils.setGlobalHandler((error, isFatal) => {
      console.error('[SakhiNidhi Global Error]', {
        name: error?.name,
        message: error?.message,
        stack: error?.stack,
        isFatal
      });

      if (typeof __DEV__ !== 'undefined' && __DEV__ && originalHandler) {
        originalHandler(error, isFatal);
      }
    });
  }
}

/**
 * Fallback UI component displayed when a screen crashes.
 */
export function FallbackView({
  title = 'कुछ गलत हो गया (Something went wrong)',
  retryLabel = 'पुनः प्रयास करें (Try Again)',
  onRetry,
  error
}) {
  return React.createElement(
    View,
    { style: styles.container, testID: 'fallback-view' },
    React.createElement(
      View,
      { style: styles.card },
      React.createElement(
        View,
        { style: styles.iconContainer },
        React.createElement(Text, { style: styles.iconText }, '⚠️')
      ),
      React.createElement(Text, { style: styles.title }, title),
      React.createElement(
        Text,
        { style: styles.subtitle },
        'एप्लिकेशन में एक अप्रत्याशित समस्या आई है। चिंता न करें, आपका डेटा सुरक्षित है।'
      ),
      error ? React.createElement(
        ScrollView,
        { style: styles.errorBox, showsVerticalScrollIndicator: false },
        React.createElement(
          Text,
          { style: styles.errorText },
          error.name ? `${error.name}: ` : '',
          error.message || String(error)
        )
      ) : null,
      React.createElement(
        TouchableOpacity,
        {
          style: styles.retryButton,
          onPress: onRetry,
          activeOpacity: 0.8,
          accessibilityRole: 'button',
          accessibilityLabel: retryLabel
        },
        React.createElement(Text, { style: styles.retryButtonText }, retryLabel)
      )
    )
  );
}

export class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.props = props || {};
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error: error instanceof Error ? error : new Error(String(error))
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('GlobalErrorBoundary caught render error:', error, errorInfo);
    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (err) {
        console.warn('GlobalErrorBoundary onError callback threw:', err);
      }
    }
  }

  handleRetry = () => {
    this.setState((prev) => ({
      ...prev,
      hasError: false,
      error: null
    }));
    if (this.props.onRetry) {
      try {
        this.props.onRetry();
      } catch {}
    }
  };

  render() {
    if (this.state.hasError) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback(this.state.error, this.handleRetry);
      }
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return React.createElement(FallbackView, {
        title: 'कुछ गलत हो गया (Something went wrong)',
        retryLabel: 'पुनः प्रयास करें (Try Again)',
        onRetry: this.handleRetry,
        error: this.state.error
      });
    }

    return this.props.children || null;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.accentLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16
  },
  iconText: {
    fontSize: 28
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'center',
    marginBottom: 8
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20
  },
  errorBox: {
    maxHeight: 120,
    width: '100%',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 20
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    fontFamily: 'monospace'
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    width: '100%',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  }
});

export default GlobalErrorBoundary;
