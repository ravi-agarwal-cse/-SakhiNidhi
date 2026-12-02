import React from 'react';

/**
 * Full-screen loading fallback for top-level route switches
 */
export function LoadingFallback({ message = 'सखीनिधि लोड हो रहा है...' }) {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center select-none">
      <img
        src="/logo.png"
        alt="सखीनिधि लोगो"
        className="w-12 h-12 rounded-full object-contain bg-white p-0.5 shadow-md animate-pulse mb-3"
      />
      <h2 className="font-bold text-base text-[#165A3E]">सखीनिधि (SakhiNidhi)</h2>
      <p className="text-xs text-slate-400 mt-1">{message}</p>
    </div>
  );
}

/**
 * Inline tab loading fallback for AppShell tab switches (preserves header/sidebar)
 */
export function TabLoadingFallback() {
  return (
    <div className="w-full py-20 flex flex-col items-center justify-center text-center select-none">
      <img
        src="/logo.png"
        alt="सखीनिधि लोगो"
        className="w-10 h-10 rounded-full object-contain bg-white p-0.5 shadow-xs animate-pulse mb-2"
      />
      <p className="text-xs text-slate-500 font-medium">लोड हो रहा है...</p>
    </div>
  );
}

export default LoadingFallback;
