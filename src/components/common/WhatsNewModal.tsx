'use client';

import React from 'react';
import Image from 'next/image';
import { CalendarRange, LogIn, Tag, X } from 'lucide-react';

export const CURRENT_UPDATE_VERSION = '2026.12.05-v1.2';
export const UPDATE_STORAGE_KEY = 'sisain_seen_update_version';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartCustomCategoryGuide: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen,
  onClose,
  onStartCustomCategoryGuide,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-gradient-to-b from-slate-900/50 via-indigo-950/55 to-slate-900/70 backdrop-blur-[3px] animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-modal-title"
    >
      <div className="w-full max-w-[400px] bg-white rounded-[30px] shadow-[0_24px_60px_-15px_rgba(49,46,129,0.35)] overflow-hidden border border-white/80 flex flex-col max-h-[92vh]">
        {/* Full-Bleed Hero Banner */}
        <header className="relative h-44 sm:h-48 bg-[#4f46e5] px-5 pt-4 pb-4 text-white overflow-hidden shrink-0">
          <Image
            src="/flat_modern_fintech_vector_illustration_for_a_what_s_new_app_update_banner_on_a.png"
            alt="Ilustrasi Pembaruan sisa.in"
            fill
            unoptimized
            priority
            className="object-cover object-center"
          />
          {/* Subtle top scrim so badge & close button stay crisp */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-transparent pointer-events-none" />

          {/* Top Bar: Brand Pill Badge & Close Button */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 bg-slate-900/35 backdrop-blur-md border border-white/25 rounded-full pl-1.5 pr-3 py-1 shadow-sm">
              <Image
                src="/icon.png"
                alt="Logo sisa.in"
                width={24}
                height={24}
                unoptimized
                className="w-6 h-6 rounded-full object-cover bg-[#eff4ff] shadow-sm"
              />
              <span className="text-[11px] font-bold tracking-wide text-white">
                Yang Baru di sisa.in
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal"
              className="w-8 h-8 rounded-full bg-slate-900/35 hover:bg-slate-900/55 backdrop-blur-md active:scale-95 transition-all flex items-center justify-center text-white border border-white/25 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </header>

        {/* Modal Body */}
        <div className="px-5 pt-5 pb-4 overflow-y-auto no-scrollbar flex-1 bg-white">
          {/* Title & Subtitle */}
          <section className="mb-4 text-left">
            <h1
              id="whats-new-modal-title"
              className="text-[20px] font-extrabold text-slate-900 tracking-tight leading-snug"
            >
              Update Baru Telah Hadir! 🎉
            </h1>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-500 font-medium">
              Pembaruan terbaru biar catat keuanganmu makin fleksibel &amp; ngebut.
            </p>
          </section>

          {/* Feature List Cards */}
          <section aria-label="Daftar Pembaruan" className="space-y-2.5">
            {/* Feature Card 1: Highlighted */}
            <article className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#f8f9ff] border border-[#e0e7ff] shadow-[0_2px_10px_-3px_rgba(79,70,229,0.08)]">
              <div className="w-10 h-10 rounded-xl bg-[#4f46e5] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#4f46e5]/25">
                <Tag className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[13.5px] font-bold text-slate-900 leading-tight">
                    Kategori Custom Per Akun
                  </h2>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-[#4f46e5] text-white">
                    BARU
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-snug text-slate-600">
                  Bikin kategori sendiri lengkap dengan emoji &amp; warna pilihanmu.
                </p>
              </div>
            </article>

            {/* Feature Card 2: Riwayat Transaksi */}
            <article className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/70">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                <CalendarRange className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-[13.5px] font-bold text-slate-900 leading-tight">
                  Riwayat Transaksi &amp; Filter Tanggal
                </h2>
                <p className="mt-1 text-[12px] leading-snug text-slate-600">
                  Cari transaksi lama di Home pakai filter 7 Hari, Bulan Ini, atau tanggal bebas.
                </p>
              </div>
            </article>

            {/* Feature Card 3: Wajah Baru Login & Loading */}
            <article className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/70">
              <div className="w-10 h-10 rounded-xl bg-[#eff4ff] text-[#4f46e5] flex items-center justify-center shrink-0">
                <LogIn className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-[13.5px] font-bold text-slate-900 leading-tight">
                  Wajah Baru Login &amp; Loading Instan
                </h2>
                <p className="mt-1 text-[12px] leading-snug text-slate-600">
                  Tampilan login &amp; logo baru dengan loading yang jauh lebih cepat.
                </p>
              </div>
            </article>
          </section>
        </div>

        {/* Modal Footer */}
        <footer className="px-5 pt-2 pb-5 bg-white border-t border-slate-100/80 flex flex-col gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartCustomCategoryGuide}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#4f46e5] to-[#6366f1] hover:from-[#4338ca] hover:to-[#4f46e5] active:scale-[0.99] transition-all text-white font-bold text-[13.5px] shadow-md shadow-[#4f46e5]/25 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Lihat Panduan Kategori Custom</span>
            <span aria-hidden="true" className="text-base leading-none">
              →
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200/80 active:scale-[0.99] transition-all text-slate-600 font-semibold text-[13px] cursor-pointer"
          >
            Mengerti, Tutup
          </button>
        </footer>
      </div>
    </div>
  );
};
