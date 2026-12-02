import React from 'react';
import { motion } from 'framer-motion';
import { Users, PiggyBank, HandCoins, FileCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * StepBar: Visual step progress with ColorOS Aquamorphic glass design & spring animations.
 */
export default function StepBar({
  currentStep = 1,
  totalSteps: _totalSteps = 4,
  steps = [
    { id: 1, key: 'step_attendance', icon: Users },
    { id: 2, key: 'step_savings', icon: PiggyBank },
    { id: 3, key: 'step_repayments', icon: HandCoins },
    { id: 4, key: 'step_summary', icon: FileCheck },
  ],
  onStepClick
}) {
  const { t } = useTranslation();

  return (
    <div className="w-full aquamorphic-glass-glow rounded-[26px] p-3 sm:p-3.5 shadow-xs mb-4">
      <div className="flex items-center justify-between relative">
        {/* Track Line */}
        <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1.5 bg-slate-200/80 rounded-full -z-0" />
        <div
          className="absolute left-6 top-1/2 -translate-y-1/2 h-1.5 bg-gradient-to-r from-[#165A3E] to-emerald-500 rounded-full transition-all duration-300 -z-0"
          style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
        />

        {steps.map((s) => {
          const Icon = s.icon;
          const isActive = currentStep === s.id;
          const isCompleted = currentStep > s.id;

          return (
            <motion.button
              key={s.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              disabled={!onStepClick || (!isCompleted && !isActive)}
              onClick={() => onStepClick && onStepClick(s.id)}
              className="relative z-10 flex flex-col items-center group focus:outline-none flex-1"
            >
              <div
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center font-bold text-xs sm:text-sm transition-all shadow-xs ${
                  isActive
                    ? 'bg-[#165A3E] text-white ring-4 ring-[#165A3E]/20 scale-105 shadow-[0_4px_12px_rgba(22,90,62,0.3)]'
                    : isCompleted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-400 border border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.2]" />
              </div>
              <span
                className={`text-[9.5px] sm:text-[11px] font-bold mt-1.5 transition-colors text-center truncate max-w-[70px] ${
                  isActive ? 'text-[#165A3E] font-black' : isCompleted ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                {t(`meeting.${s.key}`)}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
