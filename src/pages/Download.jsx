import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Download, Smartphone, QrCode, WifiOff, FileDown, FolderOpen, ShieldAlert, CheckCircle2, Volume2, PackageCheck, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { triggerHaptic, speak, playChime } from '../lib/voice';
import { showToast } from '../lib/toast';

const colorOsSpring = {
  type: 'spring',
  stiffness: 320,
  damping: 26,
  mass: 0.85
};

const colorOsSnappy = {
  type: 'spring',
  stiffness: 450,
  damping: 30
};

export default function DownloadPage() {
  const { t } = useTranslation();
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  useEffect(() => {
    const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://sakhi-nidhi.vercel.app/download';
    QRCode.toDataURL(currentUrl, { width: 180, margin: 1 })
      .then(url => setQrCodeUrl(url))
      .catch(err => console.error(err));
  }, []);

  const handleDownloadApk = () => {
    playChime('cash');
    triggerHaptic('success');
    showToast('Android APK डाउनलोड शुरू हो रहा है...', 'success');
  };

  const installStepsText = `सखीनिधि ऐप इंस्टॉल करने के 4 आसान चरण: पहला, डाउनलोड एपीके बटन दबाएं। दूसरा, डाउनलोड की गई फाइल खोलें। तीसरा, फोन सेटिंग में अननोन ऐप्स को अनुमति दें। चौथा, इंस्टॉल पर टैप करें। यह ऐप बिना इंटरनेट के भी सुरक्षित चलेगा।`;

  const steps = [
    {
      num: 1,
      icon: FileDown,
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      textKey: 'download.step1'
    },
    {
      num: 2,
      icon: FolderOpen,
      color: 'bg-blue-50 text-blue-800 border-blue-200',
      textKey: 'download.step2'
    },
    {
      num: 3,
      icon: ShieldAlert,
      color: 'bg-amber-50 text-amber-800 border-amber-200',
      textKey: 'download.step3'
    },
    {
      num: 4,
      icon: CheckCircle2,
      color: 'bg-purple-50 text-purple-800 border-purple-200',
      textKey: 'download.step4'
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={colorOsSpring}
      className="max-w-2xl mx-auto space-y-6"
    >
      {/* Aquamorphic Hero Banner */}
      <div className="bg-gradient-to-br from-[#165A3E] via-[#1a6646] to-[#0E3D2A] text-white rounded-[32px] p-6 sm:p-9 shadow-[0_16px_40px_-10px_rgba(22,90,62,0.25)] text-center flex flex-col items-center relative overflow-hidden">
        {/* Soft Background Radial */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
          <span className="flex items-center gap-1.5 bg-black/25 backdrop-blur-md text-emerald-200 text-[10px] font-bold px-3 py-1 rounded-full uppercase border border-white/10">
            <WifiOff className="w-3 h-3 text-amber-300" />
            <span>100% Offline Native</span>
          </span>
          <span className="flex items-center gap-1.5 bg-[#E8892B] text-white text-[10px] font-black px-3 py-1 rounded-full uppercase shadow-xs">
            <PackageCheck className="w-3.5 h-3.5" />
            <span>Android APK Build</span>
          </span>
        </div>

        <img
          src="/logo.png"
          alt="SakhiNidhi Logo"
          className="w-16 h-16 rounded-full object-contain mb-3 bg-white p-1 shadow-md"
        />

        <h2 className="font-black text-2xl sm:text-3xl tracking-tight mb-2 text-white">
          {t('download.heading')}
        </h2>
        <p className="text-xs sm:text-sm text-emerald-100 font-medium max-w-md mb-6 leading-relaxed">
          {t('download.subheading')}
        </p>

        {/* Action Buttons */}
        <div className="w-full max-w-sm space-y-3">
          <motion.a
            href="https://github.com/Arch-rival01/SakhiNidhi/releases/download/latest/SakhiNidhi.apk"
            download="SakhiNidhi.apk"
            onClick={handleDownloadApk}
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.96 }}
            transition={colorOsSnappy}
            className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#E8892B] hover:bg-[#d97706] text-white font-black text-base flex items-center justify-center gap-2.5 shadow-[0_8px_20px_rgba(232,137,43,0.35)] cursor-pointer"
          >
            <Download className="w-5 h-5 stroke-[2.5]" />
            <span>{t('download.download_button')}</span>
          </motion.a>

          <div className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-white/10 text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/20">
            <Smartphone className="w-4 h-4 text-emerald-300" />
            <span>React Native Standalone Android APK (v1.0.0)</span>
          </div>

          {/* GitHub Direct Link Fallback */}
          <div className="pt-1 text-center">
            <a
              href="https://github.com/Arch-rival01/SakhiNidhi/releases/download/latest/SakhiNidhi.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-emerald-200 hover:text-white underline decoration-emerald-400"
            >
              <span>वैकल्पिक: GitHub Direct Release से डाउनलोड करें</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        <div className="mt-5 pt-3.5 border-t border-emerald-600/40 flex items-center justify-center gap-3 text-[11px] text-emerald-200 font-medium">
          <span>Android 8.0+</span>
          <span>•</span>
          <span>Full Native Build</span>
          <span>•</span>
          <span>Rs. 0 Free License</span>
        </div>
      </div>

      {/* 4 Step Installation Guide with Aquamorphic Glass */}
      <div className="aquamorphic-glass-glow rounded-[30px] p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
          <div>
            <h3 className="font-extrabold text-base text-slate-900">
              इंस्टॉल करने के 4 आसान चरण (Install Steps)
            </h3>
            <p className="text-[11px] text-slate-500">
              फोन में एक बार इंस्टॉल करें और हमेशा बिना इंटरनेट चलाएं
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => speak(installStepsText)}
            className="h-8 px-3 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#165A3E] font-bold text-xs flex items-center gap-1.5 border border-emerald-200 shadow-2xs"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>सुनें</span>
          </motion.button>
        </div>

        <div className="space-y-3">
          {steps.map(s => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.num}
                whileHover={{ y: -2 }}
                transition={colorOsSnappy}
                className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/70 border border-slate-200/70 shadow-2xs"
              >
                <div className={`w-8 h-8 rounded-xl ${s.color} border flex items-center justify-center font-black text-sm flex-shrink-0 mt-0.5`}>
                  <Icon className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div className="flex-1">
                  <div className="font-bold text-xs text-slate-900">
                    चरण {s.num}
                  </div>
                  <div className="text-xs text-slate-600 font-medium mt-0.5">
                    {t(s.textKey)}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* QR Code Card for Other Phones */}
      {qrCodeUrl && (
        <motion.div
          whileHover={{ y: -3 }}
          transition={colorOsSpring}
          className="aquamorphic-glass rounded-[30px] p-6 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left shadow-xs"
        >
          <div className="bg-white p-3 rounded-2xl border border-amber-200 shadow-sm flex-shrink-0">
            <img src={qrCodeUrl} alt="Download QR" className="w-28 h-28" />
          </div>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full uppercase">
              <QrCode className="w-3 h-3 text-amber-700" />
              <span>सखी मंडल शेयर</span>
            </div>
            <h4 className="font-extrabold text-sm text-slate-900">
              अन्य दीदी के फोन से QR कोड स्कैन करें
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              यह QR कोड किसी भी मोबाइल कैमरे से स्कैन करने पर सीधे ऐप डाउनलोड पेज खुल जाता है।
            </p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
