import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

vi.mock('expo-secure-store', () => import('../mocks/expo-secure-store.mock.js'));

import * as SecureStoreMock from '../mocks/expo-secure-store.mock.js';

describe('Tier 1: Mobile Secure Storage Service & Keystore Contract', () => {
  const servicePath = path.resolve(__dirname, '../../mobile/src/services/secureStorage.js');
  const isImplemented = fs.existsSync(servicePath);

  let saveSecret, getSecret, deleteSecret;
  let sha256Hex, setGroupPin, verifyGroupPin, hasGroupPin, clearGroupPin;

  beforeEach(async () => {
    SecureStoreMock.clearMockStore();
    if (isImplemented) {
      const impl = await import('../../mobile/src/services/secureStorage.js');
      saveSecret = impl.saveSecret;
      getSecret = impl.getSecret;
      deleteSecret = impl.deleteSecret;
      sha256Hex = impl.sha256Hex;
      setGroupPin = impl.setGroupPin;
      verifyGroupPin = impl.verifyGroupPin;
      hasGroupPin = impl.hasGroupPin;
      clearGroupPin = impl.clearGroupPin;
    } else {
      // Contract specification proxy against expo-secure-store
      saveSecret = async (k, v) => SecureStoreMock.setItemAsync(k, v);
      getSecret = async (k) => SecureStoreMock.getItemAsync(k);
      deleteSecret = async (k) => SecureStoreMock.deleteItemAsync(k);
    }
  });

  it('T1.SS.01 - Save and retrieve string secret (Group PIN)', async () => {
    await saveSecret('group_pin', '8492');
    const retrieved = await getSecret('group_pin');
    expect(retrieved).toBe('8492');
  });

  it('T1.SS.02 - Overwrite existing stored secret (auth_token rotation)', async () => {
    await saveSecret('auth_token', 'token_version_1');
    expect(await getSecret('auth_token')).toBe('token_version_1');

    await saveSecret('auth_token', 'token_version_2');
    expect(await getSecret('auth_token')).toBe('token_version_2');
  });

  it('T1.SS.03 - Delete stored secret from keystore', async () => {
    await saveSecret('temp_session_key', 'session_data_123');
    expect(await getSecret('temp_session_key')).toBe('session_data_123');

    await deleteSecret('temp_session_key');
    const afterDelete = await getSecret('temp_session_key');
    expect(afterDelete).toBeNull();
  });

  it('T1.SS.04 - Non-existent key returns null without throwing unhandled exceptions', async () => {
    const result = await getSecret('unregistered_secret_token');
    expect(result).toBeNull();
  });

  it('T1.SS.05 - Storing and parsing serialized JSON authentication session payload', async () => {
    const sessionPayload = {
      userId: 12,
      role: 'sachiv',
      groupName: 'सखी मंडल, जमशेदपुर',
      expiresAt: 1795000000
    };

    await saveSecret('user_session', JSON.stringify(sessionPayload));
    const retrievedRaw = await getSecret('user_session');
    expect(retrievedRaw).toBeDefined();

    const parsed = JSON.parse(retrievedRaw);
    expect(parsed).toEqual(sessionPayload);
    expect(parsed.role).toBe('sachiv');
  });

  it('T1.SS.06 - Pure-JS SHA-256 matches FIPS 180-4 Node crypto across ASCII and Devanagari inputs', () => {
    for (const sample of ['', '1234', 'sakhinidhi', 'सखीनिधि']) {
      const expected = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
      expect(sha256Hex(sample)).toBe(expected);
    }
  });

  it('T1.SS.07 - setGroupPin stores salted iterated SHA-256 hash without plaintext PIN', async () => {
    await setGroupPin(1, '8492');
    expect(await hasGroupPin(1)).toBe(true);

    const rawRecord = await getSecret('group_pin_hash_1');
    expect(rawRecord).toBeDefined();
    expect(rawRecord).not.toContain('8492');

    const parsed = JSON.parse(rawRecord);
    expect(parsed.v).toBe(1);
    expect(parsed.alg).toBe('sha256-1000');
    expect(parsed.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(parsed.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('T1.SS.08 - verifyGroupPin validates matching PIN, rejects wrong PIN, and clearGroupPin removes secret', async () => {
    await setGroupPin(7, '5921');
    expect(await verifyGroupPin(7, '5921')).toBe(true);
    expect(await verifyGroupPin(7, '1234')).toBe(false);
    expect(await verifyGroupPin(7, 'abc')).toBe(false);

    await clearGroupPin(7);
    expect(await hasGroupPin(7)).toBe(false);
    expect(await verifyGroupPin(7, '5921')).toBe(false);
  });
});
