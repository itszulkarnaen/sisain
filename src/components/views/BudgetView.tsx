'use client';

import React, { useState } from 'react';
import { Category, Budget, TransactionType } from '@/types';
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '@/lib/utils/currency';
import { Edit2, Pencil, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { clsx } from 'clsx';
import { CategoryIcon } from '@/components/common/CategoryIcon';

const PRESET_EMOJIS = [
  '🎮', '💄', '💊', '🐶', '📚', '✈️',
  '🎁', '🏋️', '👶', '⚡', '🚗', '🏠',
  '🛒', '🍔', '☕', '🎬', '🎵', '📱',
  '💻', '💼', '🪙', '💎', '🧾', '📦',
];

const PRESET_COLORS = [
  '#FED7AA', // Peach
  '#FEF08A', // Yellow
  '#BAE6FD', // Sky Blue
  '#FBCFE8', // Pink
  '#BBF7D0', // Mint
  '#DDD6FE', // Lavender
  '#FECDD3', // Rose
  '#E2E8F0', // Slate
];

export interface CustomCategoryInput {
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
  monthlyLimit?: number;
}

interface BudgetViewProps {
  categories: Category[];
  budgets: Budget[];
  categorySpendingMap: Map<string, number>;
  isProOrTrial: boolean;
  onLockedFeatureClick: () => void;
  onSaveBudget: (categoryId: string, monthlyLimit: number) => Promise<void>;
  onCreateCategory: (input: CustomCategoryInput) => Promise<void>;
  onUpdateCategory: (categoryId: string, input: Pick<CustomCategoryInput, 'name' | 'icon' | 'color'>) => Promise<void>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
  guideStep?: number | null;
  onGuideStepChange?: (step: number | null) => void;
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  categories,
  budgets,
  categorySpendingMap,
  isProOrTrial,
  onLockedFeatureClick,
  onSaveBudget,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  guideStep = null,
  onGuideStepChange,
}) => {
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editLimitStr, setEditLimitStr] = useState('');

  // Custom Category Modal State
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCustomCategory, setEditingCustomCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('EXPENSE');
  const [catIcon, setCatIcon] = useState('🎮');
  const [catColor, setCatColor] = useState('#DDD6FE');
  const [catLimitStr, setCatLimitStr] = useState('');
  const [catError, setCatError] = useState('');
  const [isSubmittingCat, setIsSubmittingCat] = useState(false);

  // Delete Confirmation State
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [isDeletingCat, setIsDeletingCat] = useState(false);

  if (!isProOrTrial) {
    return (
      <div className="py-8 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 mb-1">Fitur Smart Budgeting Terkunci</h2>
        <p className="text-xs text-slate-500 max-w-xs mx-auto mb-5 leading-relaxed">
          Masa Free Trial 30 hari telah berakhir. Aktifkan paket Sultan Rp10.000/bulan untuk membuka kembali alokasi bujet per kategori.
        </p>
        <button
          onClick={onLockedFeatureClick}
          className="px-6 py-3 rounded-full bg-[#7e7ef1] text-white font-bold text-xs shadow-md hover:bg-[#6c6ce8] ring-1 ring-[#a0dafd]/40 transition"
        >
          Buka Kunci Fitur Sultan (Rp10.000)
        </button>
      </div>
    );
  }

  const budgetMap = new Map(budgets.map((b) => [b.category_id, b]));
  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
  const customIncomeCategories = categories.filter((c) => c.type === 'INCOME' && c.user_id !== null);

  const totalAllocated = expenseCategories.reduce((sum, cat) => {
    const budget = budgetMap.get(cat.id);
    return sum + (budget?.monthly_limit || 0);
  }, 0);
  const activeCount = expenseCategories.filter((c) => (budgetMap.get(c.id)?.monthly_limit || 0) > 0).length;

  const handleStartEdit = (catId: string, currentLimit: number) => {
    setEditingCategoryId(catId);
    setEditLimitStr(currentLimit > 0 ? formatRupiahInput(currentLimit) : '');
  };

  const handleSave = async (catId: string) => {
    const val = parseRupiahInput(editLimitStr);
    // Optimistic UI: langsung tutup form edit agar respon instan tanpa nunggu network
    setEditingCategoryId(null);
    try {
      await onSaveBudget(catId, val);
    } catch (err) {
      console.error('Error saving budget:', err);
    }
  };

  const openCreateModal = () => {
    setEditingCustomCategory(null);
    setCatName('');
    setCatType('EXPENSE');
    setCatIcon('🎮');
    setCatColor('#DDD6FE');
    setCatLimitStr('');
    setCatError('');
    setIsCategoryModalOpen(true);
    if (guideStep === 2) {
      onGuideStepChange?.(3);
    }
  };

  const openEditModal = (cat: Category) => {
    setEditingCustomCategory(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatIcon(cat.icon || '📦');
    setCatColor(cat.color || '#DDD6FE');
    setCatLimitStr('');
    setCatError('');
    setIsCategoryModalOpen(true);
  };

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = catName.trim();
    if (!trimmedName) {
      setCatError('Nama kategori wajib diisi.');
      return;
    }

    const isDuplicate = categories.some(
      (c) =>
        c.id !== editingCustomCategory?.id &&
        c.type === catType &&
        c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      setCatError('Kategori dengan nama tersebut sudah ada.');
      return;
    }

    setIsSubmittingCat(true);
    setCatError('');
    try {
      const cleanIcon = catIcon.trim() || '📦';
      if (editingCustomCategory) {
        await onUpdateCategory(editingCustomCategory.id, {
          name: trimmedName,
          icon: cleanIcon,
          color: catColor,
        });
      } else {
        const parsedLimit = catType === 'EXPENSE' ? parseRupiahInput(catLimitStr) : 0;
        await onCreateCategory({
          name: trimmedName,
          icon: cleanIcon,
          color: catColor,
          type: catType,
          monthlyLimit: parsedLimit > 0 ? parsedLimit : undefined,
        });
      }
      setIsCategoryModalOpen(false);
      if (guideStep === 3 || guideStep === 4) {
        onGuideStepChange?.(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan kategori.';
      setCatError(msg);
    } finally {
      setIsSubmittingCat(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setIsDeletingCat(true);
    try {
      await onDeleteCategory(deletingCategory.id);
      setDeletingCategory(null);
    } catch (err) {
      console.error('Error deleting category:', err);
    } finally {
      setIsDeletingCat(false);
    }
  };

  return (
    <div className="space-y-4 pt-2 pb-24">
      {/* Dark Spotlight Backdrop when Step 2 Guide is active */}
      {guideStep === 2 && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1.5px] z-40 animate-in fade-in duration-200"
          onClick={() => onGuideStepChange?.(null)}
          aria-hidden="true"
        />
      )}

      <div className="px-1 flex items-start justify-between gap-2">
        <div className={clsx(guideStep === 2 && 'opacity-35 pointer-events-none')}>
          <h2 className="text-lg font-bold text-slate-900">Alokasi Anggaran Kategori</h2>
          <p className="text-xs text-slate-500">
            Atur batas maksimal belanja bulanan agar guardrail aman berjalan optimal.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className={clsx(
            'shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#7e7ef1] hover:bg-[#6c6ce8] active:scale-95 text-white text-xs font-bold shadow-xs shadow-[#7e7ef1]/25 transition cursor-pointer',
            guideStep === 2 && 'relative z-50 ring-4 ring-white/80 shadow-xl shadow-[#7e7ef1]/40'
          )}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Kategori</span>
        </button>
      </div>

      {/* Step 2 Guide Coachmark */}
      {guideStep === 2 && (
        <div className="relative z-50 bg-white text-slate-900 rounded-2xl p-3.5 shadow-2xl shadow-slate-950/30 border-2 border-[#7e7ef1] animate-in fade-in slide-in-from-top-2">
          {/* Triangle Arrow pointing up-right to '+ Kategori' button */}
          <div
            className="absolute -top-2 right-8 w-3.5 h-3.5 bg-white border-l-2 border-t-2 border-[#7e7ef1] rotate-45"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7e7ef1]">
                Panduan 2 dari 4
              </span>
              <h4 className="text-xs font-extrabold text-slate-900 mt-0.5">Klik Tombol &ldquo;+ Kategori&rdquo;</h4>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                Ketuk tombol <strong className="text-[#7e7ef1]">+ Kategori</strong> yang menyala di pojok kanan atas untuk membuka form tambah kategori.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 mt-2.5">
            <button
              type="button"
              onClick={() => onGuideStepChange?.(null)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
            >
              Lewati
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-3 py-1 rounded-lg bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
            >
              Buka Form ➔
            </button>
          </div>
        </div>
      )}

      {/* Total Anggaran Summary Card */}
      <div className="flex items-center justify-between p-3.5 bg-gradient-to-r from-[#7e7ef1]/10 via-[#a0dafd]/15 to-[#7e7ef1]/5 rounded-2xl border border-[#a0dafd]/40 shadow-xs">
        <div>
          <span className="text-[11px] font-semibold text-slate-500 block">Total Uang Ter-budget</span>
          <span className="text-base font-extrabold text-[#5050dc]">{formatRupiah(totalAllocated)}</span>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-400 block font-medium">Kategori diatur</span>
          <span className="text-xs font-bold text-slate-700">
            {activeCount} dari {expenseCategories.length} pos
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {expenseCategories.map((cat) => {
          const budget = budgetMap.get(cat.id);
          const limit = budget?.monthly_limit || 0;
          const spent = categorySpendingMap.get(cat.id) || 0;
          const percentage = limit > 0 ? Math.round((spent / limit) * 100) : 0;
          const isEditing = editingCategoryId === cat.id;
          const isCustom = cat.user_id !== null;

          let barColor = 'bg-emerald-500';
          if (percentage >= 100) barColor = 'bg-rose-500';
          else if (percentage >= 75) barColor = 'bg-amber-500';

          return (
            <div
              key={cat.id}
              className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 flex items-center justify-center shrink-0">
                    <CategoryIcon
                      icon={cat.icon}
                      name={cat.name}
                      color={cat.color}
                      size={40}
                      className="w-10 h-10 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-xs font-bold text-slate-800 truncate">{cat.name}</h3>
                      {isCustom && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[#7e7ef1]/10 text-[#7e7ef1] border border-[#7e7ef1]/20">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Terpakai: <span className="font-semibold text-slate-700">{formatRupiah(spent)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isCustom && !isEditing && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#7e7ef1] hover:bg-slate-100 transition cursor-pointer"
                        title="Edit kategori"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCategory(cat)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                        title="Hapus kategori"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editLimitStr}
                        onChange={(e) => setEditLimitStr(formatRupiahInput(e.target.value))}
                        placeholder="Rp 0"
                        className="w-28 px-2 py-1 text-xs border border-[#a0dafd] focus:border-[#7e7ef1] rounded-lg outline-hidden font-bold text-slate-900"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSave(cat.id)}
                        className="px-2.5 py-1 text-xs font-bold bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white rounded-lg shadow-xs active:scale-95 transition cursor-pointer"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleStartEdit(cat.id, limit)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#7e7ef1] bg-[#7e7ef1]/10 border border-[#a0dafd]/30 rounded-lg hover:bg-[#7e7ef1]/20 transition cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>{limit > 0 ? formatRupiah(limit) : 'Atur Limit'}</span>
                    </button>
                  )}
                </div>
              </div>

              {limit > 0 ? (
                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                    <span>{percentage}% terpakai</span>
                    <span>Sisa: {formatRupiah(Math.max(0, limit - spent))}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={clsx('h-full rounded-full transition-all duration-500', barColor)}
                      style={{ width: `${Math.min(100, percentage)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 italic">Belum ada anggaran untuk kategori ini.</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Custom Income Categories List (if any) */}
      {customIncomeCategories.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h3 className="text-xs font-bold text-slate-500 px-1 uppercase tracking-wider">
            Kategori Pemasukan Custom
          </h3>
          <div className="space-y-2">
            {customIncomeCategories.map((cat) => (
              <div
                key={cat.id}
                className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 flex items-center justify-center shrink-0">
                    <CategoryIcon
                      icon={cat.icon}
                      name={cat.name}
                      color={cat.color || '#A7F3D0'}
                      size={36}
                      className="w-9 h-9 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-800 truncate">{cat.name}</h4>
                    <span className="text-[10px] font-semibold text-emerald-600">Pemasukan • Custom</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#7e7ef1] hover:bg-slate-100 transition cursor-pointer"
                    title="Edit kategori"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCategory(cat)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                    title="Hapus kategori"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Kategori Custom */}
      {isCategoryModalOpen && (
        <div
          className={clsx(
            'fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150',
            (guideStep === 3 || guideStep === 4) ? 'bg-slate-950/60' : 'bg-slate-900/40'
          )}
        >
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className={clsx('flex items-center justify-between mb-4', guideStep === 4 && 'opacity-40 pointer-events-none')}>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {editingCustomCategory ? 'Edit Kategori Custom' : 'Tambah Kategori Baru'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Kategori ini tersimpan khusus untuk akun kamu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  if (guideStep === 3 || guideStep === 4) {
                    onGuideStepChange?.(null);
                  }
                }}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step 3 Guide Callout pointing down to form inputs */}
            {guideStep === 3 && !editingCustomCategory && (
              <div className="relative mb-4 bg-white text-slate-900 rounded-2xl p-3.5 shadow-lg shadow-[#7e7ef1]/15 border-2 border-[#7e7ef1] animate-in fade-in">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7e7ef1]">
                  Panduan 3 dari 4 • Penjelasan Input
                </span>
                <ul className="text-[11px] text-slate-600 mt-1.5 space-y-1 leading-snug list-disc list-inside">
                  <li><strong className="text-slate-900">Nama &amp; Jenis:</strong> Tulis nama pos (mis. Skincare) &amp; pilih Pengeluaran / Pemasukan.</li>
                  <li><strong className="text-slate-900">Ikon &amp; Warna:</strong> Pilih emoji + warna latar bulatnya.</li>
                  <li><strong className="text-slate-900">Batas Anggaran:</strong> Opsional, langsung atur limit bulanan biar guardrail aman.</li>
                </ul>
                <div className="flex items-center justify-end gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={() => onGuideStepChange?.(null)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                  >
                    Tutup Panduan
                  </button>
                  <button
                    type="button"
                    onClick={() => onGuideStepChange?.(4)}
                    className="px-3 py-1 rounded-lg bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
                  >
                    Lanjut: Cara Simpan ➔
                  </button>
                </div>
                {/* Triangle Arrow pointing down to inputs */}
                <div
                  className="absolute -bottom-2 left-8 w-3.5 h-3.5 bg-white border-r-2 border-b-2 border-[#7e7ef1] rotate-45"
                  aria-hidden="true"
                />
              </div>
            )}

            <form onSubmit={handleSubmitCategory} className="space-y-4">
              <div className={clsx('space-y-4 transition-opacity', guideStep === 4 && 'opacity-40')}>
              {/* Preview + Nama */}
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0 border border-slate-200/70 shadow-xs"
                  style={{ backgroundColor: catColor }}
                >
                  <span>{catIcon || '📦'}</span>
                </div>
                <div className="flex-1">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nama Kategori
                  </label>
                  <input
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Contoh: Skincare, Olahraga, Cicilan"
                    maxLength={28}
                    className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 focus:border-[#7e7ef1] focus:bg-white rounded-xl outline-hidden transition"
                    autoFocus
                    required
                  />
                </div>
              </div>

              {/* Type Selector (hanya saat tambah baru) */}
              {!editingCustomCategory && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                    Jenis Kategori
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCatType('EXPENSE')}
                      className={clsx(
                        'py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer',
                        catType === 'EXPENSE'
                          ? 'bg-[#7e7ef1] text-white border-[#7e7ef1] shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      )}
                    >
                      Pengeluaran
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatType('INCOME')}
                      className={clsx(
                        'py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer',
                        catType === 'INCOME'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      )}
                    >
                      Pemasukan
                    </button>
                  </div>
                </div>
              )}

              {/* Emoji Picker */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-slate-600">Pilih Ikon (Emoji)</label>
                  <input
                    type="text"
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    maxLength={4}
                    placeholder="Emoji"
                    className="w-14 px-2 py-0.5 text-center text-sm bg-slate-50 border border-slate-200 focus:border-[#7e7ef1] rounded-lg outline-hidden"
                    title="Ketik emoji bebas dari keyboard"
                  />
                </div>
                <div className="grid grid-cols-8 gap-1.5 bg-slate-50 p-2 rounded-2xl border border-slate-100">
                  {PRESET_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setCatIcon(emoji)}
                      className={clsx(
                        'h-9 rounded-xl text-lg flex items-center justify-center transition cursor-pointer',
                        catIcon === emoji
                          ? 'bg-white ring-2 ring-[#7e7ef1] shadow-xs scale-105'
                          : 'hover:bg-white/80'
                      )}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Picker */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                  Warna Latar Ikon
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      className={clsx(
                        'w-7 h-7 rounded-full transition cursor-pointer border',
                        catColor === hex
                          ? 'ring-2 ring-offset-2 ring-[#7e7ef1] scale-110 border-slate-300'
                          : 'border-slate-200 hover:scale-105'
                      )}
                      style={{ backgroundColor: hex }}
                      aria-label={`Pilih warna ${hex}`}
                    />
                  ))}
                </div>
              </div>

              {/* Optional Monthly Limit for new EXPENSE category */}
              {!editingCustomCategory && catType === 'EXPENSE' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Batas Anggaran Bulanan (Opsional)
                  </label>
                  <div className="relative flex items-center bg-slate-50 border border-slate-200 focus-within:border-[#7e7ef1] focus-within:bg-white rounded-xl px-3 py-2 transition">
                    <span className="text-xs font-bold text-slate-400 mr-2">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={catLimitStr}
                      onChange={(e) => setCatLimitStr(formatRupiahInput(e.target.value))}
                      placeholder="0 (atur nanti)"
                      className="w-full bg-transparent text-xs font-bold text-slate-900 outline-hidden"
                    />
                  </div>
                </div>
              )}

              {catError && (
                <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {catError}
                </p>
              )}
              </div>

              {/* Step 4 Guide Callout pointing down to 'Tambah Kategori' action button */}
              {guideStep === 4 && !editingCustomCategory && (
                <div className="relative bg-white text-slate-900 rounded-2xl p-3.5 shadow-lg shadow-[#7e7ef1]/15 border-2 border-[#7e7ef1] animate-in fade-in">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7e7ef1]">
                    Panduan 4 dari 4 • Aksi &amp; Pengelolaan
                  </span>
                  <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                    Klik <strong className="text-[#7e7ef1]">Tambah Kategori</strong> di bawah untuk menyimpan. Nantinya kamu bisa klik ikon ✏️ untuk edit atau 🗑️ untuk hapus (transaksi lama otomatis aman dipindah ke <em>Tidak Terduga</em>).
                  </p>
                  <div className="flex items-center justify-end gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={() => onGuideStepChange?.(3)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                    >
                      ⬅ Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => onGuideStepChange?.(null)}
                      className="px-3 py-1 rounded-lg bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
                    >
                      Mengerti, Selesai
                    </button>
                  </div>
                  {/* Triangle Arrow pointing down-right to submit button */}
                  <div
                    className="absolute -bottom-2 right-[22%] w-3.5 h-3.5 bg-white border-r-2 border-b-2 border-[#7e7ef1] rotate-45"
                    aria-hidden="true"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsCategoryModalOpen(false);
                    if (guideStep === 3 || guideStep === 4) {
                      onGuideStepChange?.(null);
                    }
                  }}
                  className={clsx(
                    'flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer',
                    guideStep === 4 && 'opacity-40'
                  )}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCat}
                  className={clsx(
                    'flex-1 py-2.5 rounded-xl bg-[#7e7ef1] hover:bg-[#6c6ce8] text-white text-xs font-bold shadow-md shadow-[#7e7ef1]/25 transition cursor-pointer disabled:opacity-50',
                    guideStep === 4 && 'ring-4 ring-[#7e7ef1]/40'
                  )}
                >
                  {isSubmittingCat
                    ? 'Menyimpan...'
                    : editingCustomCategory
                    ? 'Simpan Perubahan'
                    : 'Tambah Kategori'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-100">
            <h3 className="text-base font-extrabold text-slate-900">
              Hapus Kategori &ldquo;{deletingCategory.name}&rdquo;?
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Transaksi atau aturan rutin yang memakai kategori ini akan otomatis dipindahkan ke kategori{' '}
              <span className="font-bold text-slate-700">
                {deletingCategory.type === 'INCOME' ? 'Side Hustle' : 'Tidak Terduga'}
              </span>{' '}
              agar data keuanganmu tetap utuh.
            </p>
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                disabled={isDeletingCat}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeletingCat}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition cursor-pointer disabled:opacity-50"
              >
                {isDeletingCat ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
