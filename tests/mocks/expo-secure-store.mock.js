// In-memory hardware keystore mock for expo-secure-store
const secureStoreMap = new Map();
let hardwareFailureActive = false;

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 1;
export const ALWAYS_THIS_DEVICE_ONLY = 2;

export function simulateHardwareFailure(enabled = true) {
  hardwareFailureActive = enabled;
}

export async function isAvailableAsync() {
  if (hardwareFailureActive) {
    throw new Error('HardwareKeystoreException: Keystore inaccessible');
  }
  return Promise.resolve(true);
}

export async function setItemAsync(key, value, _options = {}) {
  if (hardwareFailureActive) {
    throw new Error('HardwareKeystoreException: Failed to acquire biometric / Keystore handle');
  }
  if (!key || typeof key !== 'string' || key.trim() === '') {
    throw new Error('InvalidKeyException: SecureStore key cannot be empty');
  }
  secureStoreMap.set(String(key), String(value ?? ''));
  return Promise.resolve();
}

export async function getItemAsync(key, _options = {}) {
  if (hardwareFailureActive) {
    throw new Error('HardwareKeystoreException: Keystore inaccessible');
  }
  if (!key || typeof key !== 'string' || key.trim() === '') {
    throw new Error('InvalidKeyException: SecureStore key cannot be empty');
  }
  if (!secureStoreMap.has(String(key))) {
    return Promise.resolve(null);
  }
  const val = secureStoreMap.get(String(key));
  return Promise.resolve(val ?? null);
}

export async function deleteItemAsync(key, _options = {}) {
  if (hardwareFailureActive) {
    throw new Error('HardwareKeystoreException: Failed to access Keystore for deletion');
  }
  if (!key || typeof key !== 'string' || key.trim() === '') {
    throw new Error('InvalidKeyException: SecureStore key cannot be empty');
  }
  secureStoreMap.delete(String(key));
  return Promise.resolve();
}

export function clearMockStore() {
  secureStoreMap.clear();
  hardwareFailureActive = false;
}

export default {
  setItemAsync,
  getItemAsync,
  deleteItemAsync,
  clearMockStore,
  simulateHardwareFailure,
  isAvailableAsync,
  WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  ALWAYS_THIS_DEVICE_ONLY
};
