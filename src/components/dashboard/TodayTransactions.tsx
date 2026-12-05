'use client';

import React, { useMemo, useState } from 'react';
import { format, parseISO, startOfMonth, subDays } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { formatRupiah } from '@/lib/utils/currency';
import { Transaction, Category } from '@/types';
import { clsx } from 'clsx';
import { Calendar, ChevronRight, RotateCcw } from 'lucide-react';
import { CategoryIcon } from '@/components/common/CategoryIcon';
import { CuteDatePickerModal } from '@/components/common/CuteDatePickerModal';

type RangePreset = 'today' | '7days' | 'month' | 'custom';

interface TodayTransactionsProps {
  transactions: Transaction[];
  categories: Category[];
  onItemClick?: (tx: Transaction) => void;
  onViewAllClick?: () => void;
}

export const TodayTransactions: React.FC<TodayTransactionsProps> = ({
  transactions,
  categories,
  onItemClick,
  onViewAllClick,
}) => {
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [preset, setPreset] = useState<RangePreset>('today');
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [activePicker, setActivePicker] = useState<'start' | 'end' | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const handleSelectPreset = (nextPreset: RangePreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (nextPreset === '7days') {
      setStartDate(format(subDays(new Date(), 6), 'yyyy-MM-dd'));
      setEndDate(todayStr);
    } else if (nextPreset === 'month') {
      setStartDate(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
      setEndDate(todayStr);
    } else if (nextPreset === 'custom') {
      // Buka picker "Dari" otomatis jika user baru masuk mode custom
      setActivePicker('start');
    }
  };

  const handleDateChange = (dateStr: string) => {
    if (activePicker === 'start') {
      setStartDate(dateStr);
      if (dateStr > endDate) {
        setEndDate(dateStr);
      }
      setPreset('custom');
    } else if (activePicker === 'end') {
      setEndDate(dateStr);
      if (dateStr < startDate) {
        setStartDate(dateStr);
      }
      setPreset('custom');
    }
    setActivePicker(null);
  };

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (!tx.transaction_date) return false;
        const cleanDate = tx.transaction_date.slice(0, 10);
        return cleanDate >= startDate && cleanDate <= endDate;
      })
      .sort((a, b) => {
        const dateA = a.transaction_date?.slice(0, 10) || '';
        const dateB = b.transaction_date?.slice(0, 10) || '';
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return (b.created_at || '').localeCompare(a.created_at || '');
      });
  }, [transactions, startDate, endDate]);

  const { totalExpense, totalIncome } = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'EXPENSE') expense += tx.amount;
      else if (tx.type === 'INCOME') income += tx.amount;
    }
    return { totalExpense: expense, totalIncome: income };
  }, [filteredTransactions]);

  const formatShortDate = (dateStr: string) => {
    try {
      return format(parseISO(dateStr), 'd MMM yy', { locale: idLocale });
    } catch {
      return dateStr;
    }
  };

  const formatItemDate = (dateStr: string) => {
    try {
      const clean = dateStr.slice(0, 10);
      if (clean === todayStr) return 'Hari ini';
      return format(parseISO(clean), 'd MMM', { locale: idLocale });
    } catch {
      return dateStr;
    }
  };

  const isSingleToday = startDate === todayStr && endDate === todayStr;

  return (
    <div className="pb-24">
      {/* Header */}
      <div className="flex items-center justify-between mb-2.5 px-1">
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">Riwayat Transaksi</h2>
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#a0dafd]/30 border border-[#a0dafd]/70 text-[11px] font-medium text-slate-700 shadow-2xs">
              <span>Keluar:</span>
              <span className="font-extrabold text-slate-900">
                {totalExpense > 0 ? `-${formatRupiah(totalExpense)}` : formatRupiah(0)}
              </span>
            </span>
            {totalIncome > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800 shadow-2xs">
                <span>Masuk:</span>
                <span className="font-extrabold text-emerald-600">
                  +{formatRupiah(totalIncome)}
                </span>
              </span>
            )}
          </div>
        </div>
        {onViewAllClick && (
          <button
            type="button"
            onClick={onViewAllClick}
            className="text-xs font-bold text-[#7e7ef1] hover:underline flex items-center gap-0.5 group self-start mt-1 cursor-pointer"
          >
            <span>Semua riwayat</span>
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
          </button>
        )}
      </div>

      {/* Date Range Quick Presets */}
      <div className="mb-3 px-0.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'today', label: 'Hari Ini' },
              { id: '7days', label: '7 Hari' },
              { id: 'month', label: 'Bulan Ini' },
              { id: 'custom', label: 'Pilih Tanggal' },
            ] as const
          ).map((tab) => {
            const active = preset === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectPreset(tab.id)}
                className={clsx(
                  'px-3 py-1.5 rounded-xl text-[11px] font-bold transition shrink-0 flex items-center gap-1.5 cursor-pointer border',
                  active
                    ? 'bg-[#7e7ef1] text-white border-[#7e7ef1] shadow-xs shadow-[#7e7ef1]/25'
                    : 'bg-white text-slate-600 border-slate-200/80 hover:border-[#7e7ef1]/50 hover:text-[#7e7ef1]'
                )}
              >
                {tab.id === 'custom' && <Calendar className="w-3 h-3" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Range Picker Bar */}
        {preset === 'custom' && (
          <div className="bg-white rounded-2xl p-2.5 border border-[#7e7ef1]/25 shadow-xs flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePicker('start')}
              className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-left transition cursor-pointer"
            >
              <div>
                <p className="text-[10px] font-semibold text-slate-400 leading-none">Dari</p>
                <p className="text-xs font-bold text-slate-800 mt-1">{formatShortDate(startDate)}</p>
              </div>
              <Calendar className="w-3.5 h-3.5 text-[#7e7ef1] shrink-0" />
            </button>

            <span className="text-xs font-bold text-slate-300">–</span>

            <button
              type="button"
              onClick={() => setActivePicker('end')}
              className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-left transition cursor-pointer"
            >
              <div>
                <p className="text-[10px] font-semibold text-slate-400 leading-none">Sampai</p>
                <p className="text-xs font-bold text-slate-800 mt-1">{formatShortDate(endDate)}</p>
              </div>
              <Calendar className="w-3.5 h-3.5 text-[#7e7ef1] shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* Transaction List */}
      {filteredTransactions.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-slate-100 shadow-xs">
          <p className="text-2xl mb-1">{isSingleToday ? '🎉' : '🔍'}</p>
          <p className="text-xs font-medium text-slate-500">
            {isSingleToday
              ? 'Belum ada transaksi hari ini.'
              : `Tidak ada transaksi pada ${formatShortDate(startDate)} – ${formatShortDate(endDate)}.`}
          </p>
          {isSingleToday ? (
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tekan tombol + di bawah untuk mencatat.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => handleSelectPreset('today')}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7e7ef1]/10 text-[#7e7ef1] text-[11px] font-bold hover:bg-[#7e7ef1]/20 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Kembali ke Hari Ini</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl divide-y divide-slate-100 border border-slate-100 shadow-xs overflow-hidden">
          {filteredTransactions.map((tx) => {
            const category = categoryMap.get(tx.category_id);
            const isExpense = tx.type === 'EXPENSE';

            return (
              <div
                key={tx.id}
                onClick={() => onItemClick?.(tx)}
                className="flex items-center justify-between p-3.5 hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer group"
                title="Klik untuk edit / hapus transaksi"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  {/* Category icon */}
                  <div className="w-10 h-10 flex items-center justify-center shrink-0">
                    <CategoryIcon
                      icon={category?.icon}
                      name={category?.name}
                      color={category?.color}
                      size={40}
                      className="w-10 h-10 object-contain"
                    />
                  </div>

                  <div className="truncate">
                    <p className="text-xs font-bold text-slate-800 truncate group-hover:text-[#7e7ef1] transition">
                      {tx.notes || category?.name || 'Transaksi'}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {!isSingleToday && tx.transaction_date && (
                        <>
                          <span className="text-[11px] text-[#7e7ef1] font-semibold">
                            {formatItemDate(tx.transaction_date)}
                          </span>
                          <span className="text-[10px] text-slate-300">•</span>
                        </>
                      )}
                      <span className="text-[11px] text-slate-400 font-medium">
                        {category?.name || 'Umum'}
                      </span>
                      {tx.is_recurring_instance && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-[#7e7ef1]/10 text-[#7e7ef1] font-semibold border border-[#a0dafd]/30">
                          Auto / Rutin
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Amount */}
                <div className="text-right shrink-0 ml-3 flex items-center gap-1.5">
                  <p
                    className={clsx(
                      'text-xs font-extrabold',
                      isExpense ? 'text-slate-900' : 'text-emerald-600'
                    )}
                  >
                    {isExpense ? '-' : '+'}
                    {formatRupiah(tx.amount)}
                  </p>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 transition" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Date Range Picker Modal */}
      <CuteDatePickerModal
        isOpen={activePicker !== null}
        selectedDate={activePicker === 'end' ? endDate : startDate}
        title={activePicker === 'end' ? 'Pilih Tanggal Akhir' : 'Pilih Tanggal Awal'}
        subtitle={
          activePicker === 'end'
            ? 'Tampilkan riwayat sampai tanggal ini'
            : 'Tampilkan riwayat mulai dari tanggal ini'
        }
        onSelectDate={handleDateChange}
        onClose={() => setActivePicker(null)}
      />
    </div>
  );
};
