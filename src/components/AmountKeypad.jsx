import React, { useState, useEffect } from 'react';
import { getSpeechLocale } from '../lib/nativeSpeech';
import { motion } from 'framer-motion';
import { Delete, Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import { triggerHaptic, startVoiceRecognition, stopVoiceRecognition, speak, playChime } from '../lib/voice';
import { useTranslation } from 'react-i18next';

/**
 * AmountKeypad: Large, tactile numeric keypad designed for rural users.
 * Supports quick chips (50, 100, 200, 500), speech recognition mic, and live currency words.
 */
export default function AmountKeypad({
  value = '',
  onChange,
  onConfirm,
  confirmLabel = 'पक्का करें (Confirm)',
  max = 100000
}) {
  const { t, i18n } = useTranslation();
  const [isListening, setIsListening] = useState(false);
  const [speechFeedback, setSpeechFeedback] = useState('');

  useEffect(() => {
    return () => {
      stopVoiceRecognition();
    };
  }, []);

  const numValue = parseInt(value, 10) || 0;

  const handleDigit = (digit) => {
    playChime('tap');
    triggerHaptic('tap');
    const nextStr = value === '0' ? String(digit) : `${value}${digit}`;
    if (parseInt(nextStr, 10) <= max) {
      onChange(nextStr);
    }
  };

  const handleBackspace = () => {
    playChime('tap');
    triggerHaptic('tap');
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    playChime('tap');
    triggerHaptic('tap');
    onChange('');
    setSpeechFeedback('');
  };

  const formatAmountSpoken = (amt) => {
    const lang = i18n.language || 'hi';
    const num = Number(amt) || 0;
    const spokenMap = {
      hi: `${num} रुपये`,
      sat: `${num} ᱴᱟᱠᱟ`,
      ho: `${num} टका`,
      mun: `${num} टका`,
      en: `${num} rupees`
    };
    return { text: spokenMap[lang] || spokenMap.hi, lang };
  };

  const handleQuickChip = (chipAmount) => {
    playChime('coin');
    triggerHaptic('tap');
    onChange(String(chipAmount));
    const { text, lang } = formatAmountSpoken(chipAmount);
    speak(text, { lang });
  };

  // Convert amount to simple words
  const getAmountInWords = (num) => {
    if (!num) return 'शून्य रुपये (Zero Rupees)';
    if (num === 50) return 'पचास रुपये (Fifty)';
    if (num === 100) return 'एक सौ रुपये (One Hundred)';
    if (num === 200) return 'दो सौ रुपये (Two Hundred)';
    if (num === 500) return 'पाँच सौ रुपये (Five Hundred)';
    if (num === 1000) return 'एक हज़ार रुपये (One Thousand)';
    if (num === 2000) return 'दो हज़ार रुपये (Two Thousand)';
    if (num === 5000) return 'पाँच हज़ार रुपये (Five Thousand)';
    return `${num} रुपये (${num} Rupees)`;
  };

  const handleSpeakCurrentAmount = () => {
    playChime('coin');
    triggerHaptic('tap');
    const { text, lang } = formatAmountSpoken(numValue);
    speak(text, { lang });
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopVoiceRecognition();
      setIsListening(false);
      setSpeechFeedback('');
      return;
    }

    setIsListening(true);
    setSpeechFeedback(t('meeting.listening', 'सुन रहे हैं... बोलिए'));
    triggerHaptic('tap');

    startVoiceRecognition({
      lang: getSpeechLocale(i18n.language),
      onResult: ({ transcript, amount }) => {
        stopVoiceRecognition();
        setIsListening(false);
        if (amount) {
          onChange(String(amount));
          setSpeechFeedback(`पहचाना: ₹${amount}`);
          triggerHaptic('success');
          const { text, lang } = formatAmountSpoken(amount);
          setTimeout(() => {
            speak(text, { lang });
          }, 200);
        } else {
          setSpeechFeedback(`'${transcript}' नहीं समझा, बटन से दर्ज करें`);
          triggerHaptic('error');
        }
      },
      onError: (err) => {
        setIsListening(false);
        if (err && (err.error === 'no-speech' || err.error === 'aborted')) {
          setSpeechFeedback('');
        } else {
          setSpeechFeedback('माइक शुरू नहीं हुआ, बटन का उपयोग करें');
        }
      },
      onEnd: () => {
        setIsListening(false);
      }
    });
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'backspace'];

  return (
    <div className="w-full flex flex-col items-center">
      {/* Big Display Window */}
      <div className="w-full bg-white border-2 border-emerald-600/30 rounded-3xl p-4 shadow-sm mb-4 text-center">
        <div className="text-xs sm:text-sm font-bold text-slate-500 mb-1">
          {t('meeting.entered_amount', 'दर्ज राशि')}
        </div>
        <div className="flex items-center justify-center gap-2 text-4xl sm:text-5xl font-black text-emerald-900 tracking-tight">
          <span className="text-3xl text-emerald-700 font-bold">₹</span>
          <span>{value || '0'}</span>
          <button
            type="button"
            onClick={handleSpeakCurrentAmount}
            className="p-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-all ml-1 shadow-2xs"
            title="राशि सुनें (Hear Amount)"
          >
            <Volume2 className="w-5 h-5 text-emerald-700" />
          </button>
        </div>
        <div className="text-sm font-bold text-emerald-800 mt-1 min-h-[22px]">
          {getAmountInWords(numValue)}
        </div>

        {speechFeedback && (
          <div className="text-xs font-semibold text-amber-700 bg-amber-50 rounded-lg py-1 px-2 mt-2">
            {speechFeedback}
          </div>
        )}
      </div>

      {/* Quick Cash Chips */}
      <div className="grid grid-cols-4 gap-2 w-full mb-4">
        {[50, 100, 200, 500].map((chip) => (
          <motion.button
            key={chip}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => handleQuickChip(chip)}
            className={`min-h-[48px] rounded-xl font-extrabold text-lg flex items-center justify-center transition-all border ${
              numValue === chip
                ? 'bg-[#1B6B4A] text-white border-[#1B6B4A] shadow'
                : 'bg-white hover:bg-emerald-50 text-[#1B6B4A] border-emerald-200'
            }`}
          >
            +₹{chip}
          </motion.button>
        ))}
      </div>

      {/* Numeric Keypad Grid */}
      <div className="grid grid-cols-3 gap-3 w-full mb-4">
        {keys.map((k) => {
          if (k === 'clear') {
            return (
              <motion.button
                key="clear"
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={handleClear}
                className="min-h-[62px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-base flex flex-col items-center justify-center border border-slate-200 shadow-sm"
              >
                <RotateCcw className="w-5 h-5 mb-0.5" />
                <span>Clear</span>
              </motion.button>
            );
          }

          if (k === 'backspace') {
            return (
              <motion.button
                key="backspace"
                type="button"
                whileTap={{ scale: 0.93 }}
                onClick={handleBackspace}
                className="min-h-[62px] rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-base flex flex-col items-center justify-center border border-amber-200 shadow-sm"
              >
                <Delete className="w-5 h-5" />
                <span className="text-[11px] font-bold">{t('meeting.clear_btn', 'हटाएं')}</span>
              </motion.button>
            );
          }

          return (
            <motion.button
              key={k}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => handleDigit(k)}
              className="min-h-[64px] rounded-2xl bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-black text-2xl flex items-center justify-center border-2 border-slate-200 shadow-sm select-none touch-manipulation"
            >
              {k}
            </motion.button>
          );
        })}
      </div>

      {/* Voice Mic Button - Always visible with label on all screen sizes */}
      <div className="w-full flex gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={handleMicToggle}
          className={`min-h-[56px] px-3.5 sm:px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 transition-all flex-shrink-0 ${
            isListening
              ? 'bg-rose-600 text-white border-rose-700 animate-pulse ring-4 ring-rose-200'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
          }`}
        >
          {isListening ? <MicOff className="w-5 h-5 text-white" /> : <Mic className="w-5 h-5 text-emerald-700" />}
          <span className="whitespace-nowrap">
            {isListening ? t('meeting.speak_amount_stop', 'रुकें') : t('meeting.speak_amount_mic', 'बोलकर बताएं')}
          </span>
        </motion.button>

        {onConfirm && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={numValue <= 0}
            onClick={() => {
              triggerHaptic('success');
              onConfirm(numValue);
            }}
            className="flex-1 min-h-[56px] rounded-2xl bg-[#165A3E] hover:bg-[#124933] text-white font-black text-sm sm:text-base flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{confirmLabel}</span>
          </motion.button>
        )}
      </div>
    </div>
  );
}

