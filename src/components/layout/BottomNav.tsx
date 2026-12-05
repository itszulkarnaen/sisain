'use client';

import React from 'react';
import { Home, Wallet, Plus, Repeat, BarChart3 } from 'lucide-react';
import { clsx } from 'clsx';

export type NavTab = 'home' | 'budget' | 'automation' | 'reports';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenAddModal: () => void;
  highlightBudgetTab?: boolean;
  onSkipGuide?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenAddModal,
  highlightBudgetTab = false,
  onSkipGuide,
}) => {
  return (
    <>
      {/* Dark Spotlight Backdrop when Step 1 Guide is active */}
      {highlightBudgetTab && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1.5px] z-40 animate-in fade-in duration-200"
          onClick={onSkipGuide}
          aria-hidden="true"
        />
      )}

      <div
        className={clsx(
          'fixed bottom-[calc(0.25rem+env(safe-area-inset-bottom,8px))] left-0 right-0 max-w-md mx-auto px-4 pointer-events-none',
          highlightBudgetTab ? 'z-50' : 'z-40'
        )}
      >
        {/* Step 1 Guide Coachmark above Budget Tab */}
        {highlightBudgetTab && (
          <div className="relative mb-3.5 pointer-events-auto bg-white text-slate-900 rounded-2xl p-3.5 shadow-2xl shadow-slate-950/30 border-2 border-[#7e7ef1] animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7e7ef1]">
                  Panduan 1 dari 4
                </span>
                <h4 className="text-xs font-extrabold text-slate-900 mt-0.5">Buka Menu Budget</h4>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  Ketuk tab <strong className="text-[#7e7ef1]">Budget</strong> yang menyala di bawah ini untuk membuat kategori custom pertamamu.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 mt-2.5">
              {onSkipGuide && (
                <button
                  type="button"
                  onClick={onSkipGuide}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                >
                  Lewati
                </button>
              )}
              <button
                type="button"
                onClick={() => onTabChange('budget')}
                className="px-3 py-1 rounded-lg bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
              >
                Buka Budget ➔
              </button>
            </div>
            {/* Triangle Arrow pointing down to Budget tab (slot 2 of 5 = ~30%) */}
            <div
              className="absolute -bottom-2 left-[30%] -translate-x-1/2 w-3.5 h-3.5 bg-white border-r-2 border-b-2 border-[#7e7ef1] rotate-45"
              aria-hidden="true"
            />
          </div>
        )}

        <div className="relative bg-white/95 backdrop-blur-md rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 flex items-center justify-between px-3 py-2 pointer-events-auto">
          {/* Home */}
          <button
            onClick={() => onTabChange('home')}
            className={clsx(
              'flex flex-col items-center justify-center flex-1 py-1 transition-all',
              highlightBudgetTab && 'opacity-35 pointer-events-none',
              activeTab === 'home' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'
            )}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5">Home</span>
          </button>

          {/* Budget */}
          <button
            onClick={() => onTabChange('budget')}
            className={clsx(
              'flex flex-col items-center justify-center flex-1 py-1 transition-all',
              highlightBudgetTab
                ? 'text-[#7e7ef1] bg-white ring-2 ring-[#7e7ef1] shadow-lg shadow-[#7e7ef1]/30 rounded-2xl relative z-10'
                : activeTab === 'budget'
                ? 'text-indigo-600'
                : 'text-slate-400 hover:text-slate-600'
            )}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5">Budget</span>
          </button>

          {/* Center Floating Action Button (Add) */}
          <div
            className={clsx(
              'flex-1 flex justify-center -mt-6 transition-opacity',
              highlightBudgetTab && 'opacity-35 pointer-events-none'
            )}
          >
            <button
              onClick={onOpenAddModal}
              aria-label="Tambah Transaksi"
              className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#7e7ef1] to-[#6464e0] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(126,126,241,0.4)] hover:shadow-[0_8px_25px_rgba(126,126,241,0.55)] ring-4 ring-[#a0dafd]/40 active:scale-95 transition-all"
            >
              <Plus className="w-7 h-7 stroke-[2.5]" />
            </button>
          </div>

          {/* Otomasi */}
          <button
            onClick={() => onTabChange('automation')}
            className={clsx(
              'flex flex-col items-center justify-center flex-1 py-1 transition-all',
              highlightBudgetTab && 'opacity-35 pointer-events-none',
              activeTab === 'automation' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'
            )}
          >
            <Repeat className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5">Otomasi</span>
          </button>

          {/* Laporan */}
          <button
            onClick={() => onTabChange('reports')}
            className={clsx(
              'flex flex-col items-center justify-center flex-1 py-1 transition-all',
              highlightBudgetTab && 'opacity-35 pointer-events-none',
              activeTab === 'reports' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'
            )}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[11px] font-medium mt-0.5">Laporan</span>
          </button>
        </div>
      </div>
    </>
  );
};

