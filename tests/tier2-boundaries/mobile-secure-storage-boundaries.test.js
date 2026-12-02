import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('expo-secure-store', () => import('../mocks/expo-secure-store.mock.js'));

import {
  saveSecret,
  getSecret
} from '../../mobile/src/services/secureStorage.js';
import * as SecureStoreMock from '../mocks/expo-secure-store.mock.js';

describe('Tier 2: Mobile Secure Storage Boundaries & Failure Resilience', () => {
  beforeEach(() => {
    SecureStoreMock.clearMockStore();
    SecureStoreMock.simulateHardwareFailure(false);
  });

  it('T2.SS.01 - Empty string secret key throws descriptive error on save and returns null on get', async () => {
    await expect(saveSecret('', 'some_val')).rejects.toThrow(/Key must be a non-empty string/i);
    const getResult = await getSecret('');
    expect(getResult).toBeNull();
  });

  it('T2.SS.02 - Key with permitted special characters (dots, dashes, underscores) saves and retrieves accurately', async () => {
    const validKey = 'user-auth.token_v2';
    await saveSecret(validKey, 'valid_secret_hash');
    const result = await getSecret(validKey);
    expect(result).toBe('valid_secret_hash');
  });

  it('T2.SS.03 - Empty string value is distinguishable from null (non-existent key)', async () => {
    await saveSecret('empty_val_key', '');
    const emptyResult = await getSecret('empty_val_key');
    expect(emptyResult).toBe('');

    const nonExistentResult = await getSecret('completely_non_existent_key');
    expect(nonExistentResult).toBeNull();

    // Passing null or undefined value explicitly throws error instructing use of deleteSecret
    await expect(saveSecret('null_val_key', null)).rejects.toThrow(/Value cannot be null or undefined/i);
  });

  it('T2.SS.04 - Hardware Keystore exception handling falls back gracefully without crashing', async () => {
    // Save token while healthy
    await saveSecret('resilient_token', 'resilient_data');

    // Simulate hardware keystore failure (biometric locked or device keystore error)
    SecureStoreMock.simulateHardwareFailure(true);

    // Reading should catch exception and return fallback or null without unhandled process termination
    const result = await getSecret('resilient_token');
    expect(result === 'resilient_data' || result === null).toBe(true);

    // Saving during hardware error falls back to memory safely
    await expect(saveSecret('offline_key', 'offline_secret')).resolves.not.toThrow();
  });

  it('T2.SS.05 - Large JWT token payload (2KB) persists and retrieves verbatim within platform limits', async () => {
    // Construct a realistic 2048-byte token
    const baseHeader = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.';
    const basePayload = 'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlNha2hpIE1hbmRhbCIsInJvbGUiOiJzYWNoaXYiLCJncm91cElkIjoxfQ.';
    const filler = 'X'.repeat(2048 - baseHeader.length - basePayload.length);
    const largeToken = baseHeader + basePayload + filler;

    expect(largeToken.length).toBe(2048);

    await saveSecret('large_jwt_token', largeToken);
    const retrievedToken = await getSecret('large_jwt_token');

    expect(retrievedToken).toBe(largeToken);
    expect(retrievedToken.length).toBe(2048);
  });
});
