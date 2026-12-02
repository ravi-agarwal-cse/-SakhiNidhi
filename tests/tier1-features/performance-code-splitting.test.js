import { describe, it, expect } from 'vitest';
import React from 'react';
import fs from 'fs';
import path from 'path';
import { LoadingFallback, TabLoadingFallback } from '../../src/components/LoadingFallback.jsx';

describe('Tier 1: Performance, Code Splitting & Animation Contracts', () => {
  it('T1.PERF.01 - LoadingFallback renders with default and custom messages', () => {
    const defaultEl = LoadingFallback({});
    expect(defaultEl).toBeDefined();
    expect(defaultEl.props.className).toContain('min-h-[100dvh]');

    const customEl = LoadingFallback({ message: 'कस्टम संदेश लोड हो रहा है' });
    expect(customEl).toBeDefined();
    expect(customEl.props.children).toBeDefined();
  });

  it('T1.PERF.02 - TabLoadingFallback renders lightweight inline skeleton', () => {
    const tabEl = TabLoadingFallback();
    expect(tabEl).toBeDefined();
    expect(tabEl.props.className).toContain('w-full py-20');
  });

  it('T1.PERF.03 - vite.config.js manualChunks partitions all critical vendor libraries', () => {
    const viteConfigContent = fs.readFileSync(path.resolve(__dirname, '../../vite.config.js'), 'utf-8');

    expect(viteConfigContent).toContain('chunkSizeWarningLimit: 800');
    expect(viteConfigContent).toContain('vendor-pdf');
    expect(viteConfigContent).toContain('vendor-charts');
    expect(viteConfigContent).toContain('vendor-ui');
    expect(viteConfigContent).toContain('vendor-db');
    expect(viteConfigContent).toContain('vendor-utils');
    expect(viteConfigContent).toContain('vendor-react');
  });

  it('T1.PERF.04 - index.html has no destructive cache-wiping scripts', () => {
    const indexHtmlContent = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf-8');

    expect(indexHtmlContent).not.toContain('caches.delete');
    expect(indexHtmlContent).not.toContain('no-cache, no-store, must-revalidate');
  });

  it('T1.PERF.05 - CSS contains prefers-reduced-motion accessibility media query', () => {
    const cssContent = fs.readFileSync(path.resolve(__dirname, '../../src/index.css'), 'utf-8');

    expect(cssContent).toContain('@media (prefers-reduced-motion: reduce)');
    expect(cssContent).toContain('animation-duration: 0.01ms !important');
    expect(cssContent).toContain('translate3d');
  });

  it('T1.PERF.06 - Mobile app.json specifies Hermes engine and ProGuard/R8 minification', () => {
    const appJsonPath = path.resolve(__dirname, '../../mobile/app.json');
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf-8'));

    expect(appJson.expo.jsEngine).toBe('hermes');
    const buildPropsPlugin = appJson.expo.plugins.find(
      (p) => Array.isArray(p) && p[0] === 'expo-build-properties'
    );
    expect(buildPropsPlugin).toBeDefined();
    expect(buildPropsPlugin[1].android.enableProguardInReleaseBuilds).toBe(true);
    expect(buildPropsPlugin[1].android.enableShrinkResourcesInReleaseBuilds).toBe(true);
  });

  it('T1.PERF.07 - Mobile screens use FlatList with windowing and clipping props', () => {
    const meetingScreenContent = fs.readFileSync(
      path.resolve(__dirname, '../../mobile/src/screens/MeetingScreen.js'),
      'utf-8'
    );
    const loansScreenContent = fs.readFileSync(
      path.resolve(__dirname, '../../mobile/src/screens/LoansScreen.js'),
      'utf-8'
    );
    const ckycScreenContent = fs.readFileSync(
      path.resolve(__dirname, '../../mobile/src/screens/CkycScreen.js'),
      'utf-8'
    );

    // MeetingScreen
    expect(meetingScreenContent).toContain('FlatList');
    expect(meetingScreenContent).toContain('windowSize={5}');
    expect(meetingScreenContent).toContain('removeClippedSubviews={Platform.OS === \'android\'}');
    expect(meetingScreenContent).toContain('getItemLayout={getGridItemLayout}');
    expect(meetingScreenContent).toContain('getItemLayout={getLoanItemLayout}');

    // LoansScreen
    expect(loansScreenContent).toContain('FlatList');
    expect(loansScreenContent).toContain('windowSize={5}');
    expect(loansScreenContent).toContain('removeClippedSubviews={Platform.OS === \'android\'}');
    expect(loansScreenContent).toContain('getItemLayout={getItemLayout}');

    // CkycScreen
    expect(ckycScreenContent).toContain('FlatList');
    expect(ckycScreenContent).toContain('windowSize={5}');
    expect(ckycScreenContent).toContain('removeClippedSubviews={Platform.OS === \'android\'}');
    expect(ckycScreenContent).toContain('getItemLayout={getItemLayout}');
  });
});
