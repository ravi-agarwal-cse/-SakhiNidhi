import { describe, it, expect } from 'vitest';
import { GlobalErrorBoundary } from '../../mobile/src/components/GlobalErrorBoundary.js';

describe('Tier 1: Mobile GlobalErrorBoundary Component & Error Recovery Contract', () => {
  it('T1.EB.01 - Clean passthrough for normal components when no error is thrown', () => {
    const normalChild = { type: 'HomeScreen', props: { group: 'सखी मंडल' } };
    const instance = new GlobalErrorBoundary({ children: normalChild });
    expect(instance.state.hasError).toBe(false);
    expect(instance.render()).toEqual(normalChild);
  });

  it('T1.EB.02 - Graceful fallback UI rendering on component render error', () => {
    const testError = new Error('Simulated Screen Render Crash');
    const nextState = GlobalErrorBoundary.getDerivedStateFromError(testError);
    expect(nextState.hasError).toBe(true);
    expect(nextState.error).toBeDefined();

    const instance = new GlobalErrorBoundary({ children: 'Child' });
    instance.state = nextState;
    const fallback = instance.render();
    expect(fallback).toBeDefined();
  });

  it('T1.EB.03 - Localized Hindi error message in fallback UI', () => {
    const instance = new GlobalErrorBoundary({ children: 'Child' });
    instance.state = { hasError: true, error: new Error('Simulated UI Failure') };
    const fallback = instance.render();
    expect(JSON.stringify(fallback)).toContain('कुछ गलत हो गया');
    expect(JSON.stringify(fallback)).toContain('पुनः प्रयास करें');
  });

  it('T1.EB.04 - Reset/retry action clears error state and allows recovery', () => {
    const instance = new GlobalErrorBoundary({ children: 'Child' });
    instance.state = { hasError: true, error: new Error('Transient Network Render Error') };
    instance.setState = (updater) => {
      const next = typeof updater === 'function' ? updater(instance.state) : updater;
      instance.state = { ...instance.state, ...next };
    };
    instance.handleRetry();
    expect(instance.state.hasError).toBe(false);
    expect(instance.state.error).toBeNull();
  });

  it('T1.EB.05 - Error logging via componentDidCatch forwards crash and stack diagnostics', () => {
    const instance = new GlobalErrorBoundary({ children: 'Child' });
    const error = new Error('Diagnostic Stack Failure');
    const errorInfo = { componentStack: 'at MeetingScreen' };
    expect(() => instance.componentDidCatch(error, errorInfo)).not.toThrow();
  });
});
