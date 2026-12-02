import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Tier 1: UI/UX Theme & Branding Comprehensive Verification', () => {
  const rootDir = path.resolve(__dirname, '../../');
  const publicDir = path.resolve(rootDir, 'public');

  it('TC15.1 - Web Design Tokens exist with official SHG palette', async () => {
    const tokensPath = path.resolve(rootDir, 'src/theme/tokens.js');
    expect(fs.existsSync(tokensPath)).toBe(true);

    const { tokens } = await import('../../src/theme/tokens.js');
    expect(tokens.colors.primary).toBe('#165A3E');
    expect(tokens.colors.accent).toBe('#E8892B');
    expect(tokens.colors.primaryDark).toBe('#0E3F2B');
    expect(tokens.borderRadius).toBeDefined();
    expect(tokens.shadows).toBeDefined();
  });

  it('TC15.2 - Mobile Design Tokens exist with matching SHG palette', async () => {
    const colorsPath = path.resolve(rootDir, 'mobile/src/theme/colors.js');
    const indexPath = path.resolve(rootDir, 'mobile/src/theme/index.js');
    expect(fs.existsSync(colorsPath)).toBe(true);
    expect(fs.existsSync(indexPath)).toBe(true);

    const { colors } = await import('../../mobile/src/theme/colors.js');
    expect(colors.primary).toBe('#165A3E');
    expect(colors.accent).toBe('#E8892B');
    expect(colors.background).toBe('#F8F9FA');
    expect(colors.surface).toBe('#FFFFFF');
  });

  it('TC15.3 - Web Icon Suite & Social Cards all exist and have non-zero size', () => {
    const expectedAssets = [
      'favicon.ico',
      'favicon.png',
      'apple-touch-icon.png',
      'icons/icon-16.png',
      'icons/icon-32.png',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'og-image.png',
      'twitter-image.png',
      'logo.png',
      'manifest.json'
    ];

    for (const asset of expectedAssets) {
      const fullPath = path.resolve(publicDir, asset);
      expect(fs.existsSync(fullPath), `Asset missing: ${asset}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Asset empty: ${asset}`).toBeGreaterThan(0);
    }
  });

  it('TC15.4 - Mobile App Icons and Splash Assets exist', () => {
    const mobileAssets = [
      'mobile/assets/icon.png',
      'mobile/assets/adaptive-icon.png',
      'mobile/assets/splash-icon.png'
    ];

    for (const asset of mobileAssets) {
      const fullPath = path.resolve(rootDir, asset);
      expect(fs.existsSync(fullPath), `Mobile asset missing: ${asset}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Mobile asset empty: ${asset}`).toBeGreaterThan(0);
    }
  });

  it('TC15.5 - Android Mipmap Icons & Splash Drawables exist', () => {
    const androidAssets = [
      'android/app/src/main/res/mipmap-mdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-hdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png',
      'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png',
      'android/app/src/main/res/drawable/splash.png'
    ];

    for (const asset of androidAssets) {
      const fullPath = path.resolve(rootDir, asset);
      expect(fs.existsSync(fullPath), `Android asset missing: ${asset}`).toBe(true);
      const stats = fs.statSync(fullPath);
      expect(stats.size, `Android asset empty: ${asset}`).toBeGreaterThan(0);
    }
  });

  it('TC15.6 - index.html has complete meta tags, icons, theme-color, and manifest', () => {
    const htmlPath = path.resolve(rootDir, 'index.html');
    const content = fs.readFileSync(htmlPath, 'utf8');

    expect(content).toContain('href="/favicon.ico"');
    expect(content).toContain('href="/icons/icon-16.png"');
    expect(content).toContain('href="/icons/icon-32.png"');
    expect(content).toContain('href="/icons/icon-192.png"');
    expect(content).toContain('href="/icons/icon-512.png"');
    expect(content).toContain('href="/apple-touch-icon.png"');
    expect(content).toContain('href="/manifest.json"');
    expect(content).toContain('content="#165A3E"');
    expect(content).toContain('property="og:image"');
    expect(content).toContain('name="twitter:image"');
  });

  it('TC15.7 - LandingPage.jsx contains all mandatory sections and official logo', () => {
    const landingPath = path.resolve(rootDir, 'src/pages/LandingPage.jsx');
    const content = fs.readFileSync(landingPath, 'utf8');

    expect(content).toContain('src="/logo.png"');
    expect(content).toContain('id="about"');
    expect(content).toContain('id="features"');
    expect(content).toContain('id="testimonials"');
    expect(content).toContain('id="faq"');
    expect(content).toContain('Meena Devi');
    expect(content).toContain('Sunita Patel');
    expect(content).toContain('Lakshmi Bai');
    expect(content).toContain('sakhinidhi_theme');
  });

  it('TC15.8 - mobile app.json has ios and android configurations', () => {
    const appJsonPath = path.resolve(rootDir, 'mobile/app.json');
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));

    expect(appJson.expo.icon).toBe('./assets/icon.png');
    expect(appJson.expo.splash.backgroundColor).toBe('#165A3E');
    expect(appJson.expo.ios).toBeDefined();
    expect(appJson.expo.ios.bundleIdentifier).toBe('org.sakhinidhi.app');
    expect(appJson.expo.android.package).toBe('org.sakhinidhi.app');
  });
});
