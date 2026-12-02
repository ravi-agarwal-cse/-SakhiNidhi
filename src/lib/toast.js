let toastFn = null;

export function registerToastHandler(fn) {
  toastFn = fn;
  return () => {
    toastFn = null;
  };
}

export function showToast(message, type = 'success') {
  if (toastFn) {
    toastFn({ message, type, id: Date.now() });
  }
}
