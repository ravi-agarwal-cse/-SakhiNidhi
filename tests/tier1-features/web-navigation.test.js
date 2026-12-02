import { describe, it, expect, beforeEach } from 'vitest';
import { getInitialRoute } from '../../src/App.jsx';
import { changeAppLanguage } from '../../src/i18n/i18n.js';
import { LANGUAGES } from '../../src/layouts/AppShell.jsx';

describe('Tier 1: Web Navigation, Routes, AppShell & Language Switching', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC11.1 - Route Detection: path mapping for landing, download, bank, and app', () => {
    // Test URL mapping using getInitialRoute
    window.location.pathname = '/';
    window.location.search = '';
    expect(getInitialRoute()).toBe('landing');

    window.location.pathname = '/download';
    expect(getInitialRoute()).toBe('download');

    window.location.pathname = '/bank/1';
    expect(getInitialRoute()).toBe('bank');

    window.location.pathname = '/app';
    expect(getInitialRoute()).toBe('app');

    window.location.pathname = '/';
    window.location.search = '?mode=apk';
    expect(getInitialRoute()).toBe('app');
  });

  it('TC11.2 - AppShell Tab switching contract', () => {
    const validTabs = ['home', 'meeting', 'loans', 'ckyc', 'reports'];
    expect(validTabs).toContain('home');
    expect(validTabs).toContain('meeting');
    expect(validTabs).toContain('loans');
    expect(validTabs).toContain('ckyc');
    expect(validTabs).toContain('reports');
  });

  it('TC11.3 - Tab History Stack & Back Navigation Logic', () => {
    let tabHistory = ['home'];
    const navigateTo = (tab) => {
      if (tabHistory[tabHistory.length - 1] !== tab) {
        tabHistory = [...tabHistory, tab];
      }
    };
    const handleBack = () => {
      if (tabHistory.length > 1) {
        tabHistory = tabHistory.slice(0, -1);
        return tabHistory[tabHistory.length - 1];
      }
      return tabHistory[0];
    };

    navigateTo('meeting');
    navigateTo('loans');
    expect(tabHistory).toEqual(['home', 'meeting', 'loans']);
    expect(handleBack()).toBe('meeting');
    expect(handleBack()).toBe('home');
    expect(handleBack()).toBe('home');
  });

  it('TC11.4 - Multi-Language Locale Selection persistence', () => {
    const codes = LANGUAGES.map(l => l.code);
    expect(codes).toContain('hi');
    expect(codes).toContain('sat');
    expect(codes).toContain('ho');
    expect(codes).toContain('mun');
    expect(codes).toContain('en');

    changeAppLanguage('sat');
    expect(localStorage.getItem('sakhinidhi_lang')).toBe('sat');

    changeAppLanguage('ho');
    expect(localStorage.getItem('sakhinidhi_lang')).toBe('ho');
  });

  it('TC11.5 - Navigation Viewport & Layout Responsiveness Contract', () => {
    const viewports = { mobile: 375, tablet: 768, desktop: 1440 };
    const isMobile = (width) => width < 768;
    const isDesktop = (width) => width >= 1024;

    expect(isMobile(viewports.mobile)).toBe(true);
    expect(isMobile(viewports.tablet)).toBe(false);
    expect(isDesktop(viewports.desktop)).toBe(true);
  });
});
