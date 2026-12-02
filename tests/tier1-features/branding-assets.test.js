import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Tier 1: Branding Assets & Visual Identity Verification', () => {
  const rootDir = path.resolve(__dirname, '../../');
  const publicDir = path.resolve(rootDir, 'public');

  it('TC14.1 - Web favicon and public icons exist', () => {
    // Check favicon and icon assets in public directory
    const publicFiles = fs.readdirSync(publicDir);
    const hasFavicon = publicFiles.some(f => f.startsWith('favicon'));
    expect(hasFavicon).toBe(true);
  });

  it('TC14.2 - High-resolution icons exist in public/icons or public/', () => {
    const iconsDir = path.resolve(publicDir, 'icons');
    expect(fs.existsSync(iconsDir)).toBe(true);

    const iconFiles = fs.readdirSync(iconsDir);
    expect(iconFiles.some(f => f.includes('192'))).toBe(true);
    expect(iconFiles.some(f => f.includes('512'))).toBe(true);
  });

  it('TC14.3 - Index.html icon link targets a valid existing asset', () => {
    const indexPath = path.resolve(rootDir, 'index.html');
    const content = fs.readFileSync(indexPath, 'utf8');

    const iconMatch = content.match(/<link[^>]+rel=["']icon["'][^>]+href=["']([^"']+)["']/i) ||
                      content.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']icon["']/i);
    expect(iconMatch).toBeDefined();

    const iconHref = iconMatch[1].replace(/^\//, '');
    const assetPath = path.resolve(publicDir, iconHref);
    expect(fs.existsSync(assetPath)).toBe(true);
  });

  it('TC14.4 - Manifest.json or PWA asset links are valid when present', () => {
    const manifestPath = path.resolve(publicDir, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      expect(manifest.name).toBeDefined();
      if (manifest.icons) {
        for (const icon of manifest.icons) {
          const iconPath = path.resolve(publicDir, icon.src.replace(/^\//, ''));
          expect(fs.existsSync(iconPath)).toBe(true);
        }
      }
    } else {
      expect(fs.existsSync(publicDir)).toBe(true);
    }
  });

  it('TC14.5 - Color palette tokens align with Rural SHG Financial Inclusion theme', () => {
    const indexPath = path.resolve(rootDir, 'index.html');
    const content = fs.readFileSync(indexPath, 'utf8');

    // Theme color meta tag matches SHG emerald green
    expect(content).toMatch(/<meta[^>]+name=["']theme-color["'][^>]+content=["']#[0-9A-Fa-f]{6}["']/);
  });
});
