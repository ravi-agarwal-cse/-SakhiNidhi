import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import ErrorBoundary from '../ErrorBoundary.jsx';

describe('Web ErrorBoundary Component Unit Tests', () => {
  it('renders children when no error occurs', () => {
    const child = <div data-testid="child">Normal Content</div>;
    const boundary = new ErrorBoundary({ children: child });
    expect(boundary.state.hasError).toBe(false);
    const rendered = boundary.render();
    expect(rendered).toEqual(child);
  });

  it('catches error and transitions state to hasError: true', () => {
    const testError = new Error('Render Crash');
    const newState = ErrorBoundary.getDerivedStateFromError(testError);
    expect(newState.hasError).toBe(true);
    expect(newState.error).toEqual(testError);
  });

  it('handleRetry resets error state and clears error details', () => {
    const onRetryMock = vi.fn();
    const boundary = new ErrorBoundary({ onRetry: onRetryMock });
    boundary.state = {
      hasError: true,
      error: new Error('Simulated'),
      errorInfo: { componentStack: 'stack' },
      showDetails: true
    };
    boundary.setState = vi.fn((updater) => {
      const next = typeof updater === 'function' ? updater(boundary.state) : updater;
      boundary.state = { ...boundary.state, ...next };
    });

    boundary.handleRetry();
    expect(boundary.setState).toHaveBeenCalled();
    expect(boundary.state.hasError).toBe(false);
    expect(boundary.state.error).toBeNull();
    expect(boundary.state.showDetails).toBe(false);
    expect(onRetryMock).toHaveBeenCalled();
  });

  it('componentDidCatch logs error and component stack', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onErrorMock = vi.fn();
    const boundary = new ErrorBoundary({ onError: onErrorMock });
    boundary.setState = vi.fn((updater) => {
      const next = typeof updater === 'function' ? updater(boundary.state) : updater;
      boundary.state = { ...boundary.state, ...next };
    });
    const error = new Error('Component crashed');
    const errorInfo = { componentStack: '\n at ProblematicComponent' };

    boundary.componentDidCatch(error, errorInfo);
    expect(consoleSpy).toHaveBeenCalled();
    expect(onErrorMock).toHaveBeenCalledWith(error, errorInfo);
    consoleSpy.mockRestore();
  });

  it('toggles technical details visibility', () => {
    const boundary = new ErrorBoundary({});
    expect(boundary.state.showDetails).toBe(false);
    boundary.setState = vi.fn((updater) => {
      const next = typeof updater === 'function' ? updater(boundary.state) : updater;
      boundary.state = { ...boundary.state, ...next };
    });
    boundary.toggleDetails();
    expect(boundary.state.showDetails).toBe(true);
  });

  it('supports custom fallback rendering', () => {
    const customFallback = <div data-testid="custom-fallback">Custom Error</div>;
    const boundary = new ErrorBoundary({ fallback: customFallback });
    boundary.state = { hasError: true, error: new Error('Fail') };
    expect(boundary.render()).toEqual(customFallback);
  });
});
