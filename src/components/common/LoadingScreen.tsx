'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';

export const LoadingScreen: React.FC = () => {
  const [progress, setProgress] = useState(28);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(58), 250);
    const t2 = setTimeout(() => setProgress(86), 650);
    const t3 = setTimeout(() => setProgress(98), 1100);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <main className="min-h-screen flex flex-col relative w-full bg-gradient-to-b from-[#f5f7ff] via-[#f9fbff] to-[#f0f3ff] overflow-hidden select-none">
      {/* Subtle ambient soft glow background */}
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-indigo-600/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-indigo-400/15 blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="flex-1 flex flex-col justify-between items-center px-6 py-10 w-full max-w-md mx-auto relative z-10 min-h-screen">
        {/* Top spacer for vertical balance */}
        <div className="h-6" />

        {/* Centered Brand Identity Block */}
        <div className="flex flex-col items-center justify-center text-center my-auto">
          {/* App Icon with Ambient Glow */}
          <div className="relative flex items-center justify-center">
            <div className="absolute inset-0 bg-indigo-600/25 rounded-[32px] blur-xl scale-95 pointer-events-none" />
            <Image
              src="/sisa_in_lew_logo.png"
              alt="sisa.in Logo"
              width={112}
              height={112}
              priority
              className="w-28 h-28 object-contain rounded-[28px] shadow-2xl drop-shadow-xl relative z-10"
            />
          </div>

          {/* Brand Title & Tagline */}
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-4 select-none">
            sisa<span className="text-indigo-600">.in</span>
          </h1>
          <p className="text-xs font-medium text-slate-400 mt-1.5 tracking-wide select-none">
            Biar gajian ga numpang lewat
          </p>
        </div>

        {/* Sleek Loading Area & Footer Indicator */}
        <div className="w-full max-w-[200px] mx-auto pb-4 flex flex-col items-center gap-3">
          {/* Polished Progress Bar */}
          <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden relative shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-400 transition-all duration-400 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          {/* Subtle Footer Info */}
          <p className="text-[11px] text-slate-400 tracking-wider select-none font-medium text-center">
            v1.0 • Copyright © 2026 NT Inc. All rights reserved.
          </p>

          {/* iOS Bottom Indicator */}
          <div className="w-32 h-1 bg-slate-300/50 rounded-full mt-2" />
        </div>
      </div>
    </main>
  );
};

export default LoadingScreen;
