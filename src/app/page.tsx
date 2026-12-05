'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db/dexie';
import { initializeAppData, deduplicateAndSyncCategories, deduplicateAndSyncBudgets } from '@/lib/db/initialData';
import {
  syncPendingTransactions,
  syncPendingCategories,
  syncBudgetsToCloud,
  hydrateFromCloud,
  SyncStatus,
} from '@/lib/db/sync';
import { LEGACY_CATEGORY_ID_MAP } from '@/lib/constants/defaults';
import { supabase } from '@/lib/supabase/client';
import { calculateSafeToSpend } from '@/lib/utils/payday';
import { TopHeader } from '@/components/layout/TopHeader';
import { BottomNav, NavTab } from '@/components/layout/BottomNav';
import { SafeToSpendCard } from '@/components/dashboard/SafeToSpendCard';
import { UpcomingRecurringBanner } from '@/components/dashboard/UpcomingRecurringBanner';
import { CategoryBudgetGrid, CategoryBudgetDisplay } from '@/components/dashboard/CategoryBudgetGrid';
import { TodayTransactions } from '@/components/dashboard/TodayTransactions';
import { TransactionModal } from '@/components/transaction/TransactionModal';
import { SoftLockModal } from '@/components/paywall/SoftLockModal';
import { ProfileSettingsModal } from '@/components/profile/ProfileSettingsModal';
import { PwaInstallModal } from '@/components/pwa/PwaInstallModal';
import { BudgetView, CustomCategoryInput } from '@/components/views/BudgetView';
import { AutomationView } from '@/components/views/AutomationView';
import { ReportsView } from '@/components/views/ReportsView';
import { ProfileView } from '@/components/views/ProfileView';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { DesktopNoticeBanner } from '@/components/common/DesktopNoticeBanner';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import {
  WhatsNewModal,
  CURRENT_UPDATE_VERSION,
  UPDATE_STORAGE_KEY,
} from '@/components/common/WhatsNewModal';
import { isMaintenanceActive } from '@/config/maintenance';
import { encryptSalary, decryptSalary } from '@/lib/crypto/salaryCipher';
import { formatRupiah } from '@/lib/utils/currency';
import { TransactionType, Transaction, Profile, Category, RecurringRule, Budget } from '@/types';
import { format, differenceInCalendarDays, parseISO } from 'date-fns';
import confetti from 'canvas-confetti';

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProfileViewOpen, setIsProfileViewOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('SYNCED');
  const [authChecking, setAuthChecking] = useState(true);
  const [ruleToMarkPaid, setRuleToMarkPaid] = useState<RecurringRule | null>(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [googleAvatarUrl, setGoogleAvatarUrl] = useState<string | null>(null);
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [hasSeenCurrentUpdate, setHasSeenCurrentUpdate] = useState<boolean | null>(null);
  const [customCategoryGuideStep, setCustomCategoryGuideStep] = useState<number | null>(null);

  const markCurrentUpdateSeen = (userId?: string) => {
    setHasSeenCurrentUpdate(true);
    const isRealUser = !!userId && userId !== 'user-usep-default' && userId !== 'guest-user';

    if (typeof window !== 'undefined') {
      try {
        if (isRealUser) {
          localStorage.setItem(`${UPDATE_STORAGE_KEY}_${userId}`, CURRENT_UPDATE_VERSION);
        } else {
          localStorage.setItem(UPDATE_STORAGE_KEY, CURRENT_UPDATE_VERSION);
        }
      } catch {}
    }

    if (supabase && isRealUser) {
      void supabase.auth
        .updateUser({
          data: { seen_update_version: CURRENT_UPDATE_VERSION },
        })
        .catch((err) => {
          console.warn('Failed to persist seen_update_version to Supabase:', err);
        });
    }
  };

  // Show What's New modal once per account & update version after auth check completes
  useEffect(() => {
    if (authChecking || hasSeenCurrentUpdate !== false || isMaintenanceActive()) return;
    const timer = setTimeout(() => {
      setIsWhatsNewOpen(true);
    }, 350);
    return () => clearTimeout(timer);
  }, [authChecking, hasSeenCurrentUpdate]);

  const handleCloseWhatsNew = () => {
    markCurrentUpdateSeen(profile?.id);
    setIsWhatsNewOpen(false);
  };

  const handleStartCustomCategoryGuide = () => {
    markCurrentUpdateSeen(profile?.id);
    setIsWhatsNewOpen(false);
    setIsProfileViewOpen(false);
    if (activeTab === 'budget') {
      setCustomCategoryGuideStep(2);
    } else {
      setCustomCategoryGuideStep(1);
    }
  };

  // Listen for beforeinstallprompt on Android/Chrome & handle first-time visitor PWA guide
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (!isStandalone) {
      try {
        const dismissed = localStorage.getItem('sisain_pwa_prompt_dismissed');
        const seenUpdate = localStorage.getItem(UPDATE_STORAGE_KEY) === CURRENT_UPDATE_VERSION;
        if (!dismissed && seenUpdate) {
          const timer = setTimeout(() => {
            setIsPwaModalOpen(true);
          }, 2500);
          return () => {
            clearTimeout(timer);
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
          };
        }
      } catch {}
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  // Auth gate & profile sync
  useEffect(() => {
    let isMounted = true;

    async function checkAuthAndSync() {
      if (isMaintenanceActive()) {
        if (isMounted) setAuthChecking(false);
        return;
      }

      if (typeof window !== 'undefined') {
        const isGuest = localStorage.getItem('sisain_guest') || localStorage.getItem('ninetopay_guest');
        if (isGuest === 'true') {
          await initializeAppData().catch(console.error);
          await deduplicateAndSyncBudgets().catch(console.error);
          const seenLocal = localStorage.getItem(UPDATE_STORAGE_KEY) === CURRENT_UPDATE_VERSION;
          if (isMounted) {
            setHasSeenCurrentUpdate(seenLocal);
            setAuthChecking(false);
          }
          return;
        }
      }

      if (!supabase) {
        router.replace('/login');
        return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          router.replace('/login');
          return;
        }

        const user = session.user;
        const seenInMetadata = user.user_metadata?.seen_update_version === CURRENT_UPDATE_VERSION;
        const seenInLocal =
          typeof window !== 'undefined' &&
          localStorage.getItem(`${UPDATE_STORAGE_KEY}_${user.id}`) === CURRENT_UPDATE_VERSION;

        if (seenInMetadata && typeof window !== 'undefined') {
          try {
            localStorage.setItem(`${UPDATE_STORAGE_KEY}_${user.id}`, CURRENT_UPDATE_VERSION);
          } catch {}
        } else if (!seenInMetadata && seenInLocal) {
          void supabase.auth
            .updateUser({ data: { seen_update_version: CURRENT_UPDATE_VERSION } })
            .catch(() => {});
        }

        if (isMounted) {
          setHasSeenCurrentUpdate(seenInMetadata || seenInLocal);
        }
        const userEmail = user.email || '';
        const userFullName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          userEmail.split('@')[0] ||
          'Pengguna';

        // FAST PATH: Jika user sudah punya profil lokal di Dexie, buka UI langsung (<100ms)!
        const existingLocalProfile = await db.profiles.toCollection().first();
        if (existingLocalProfile && existingLocalProfile.id === user.id) {
          if (isMounted) setAuthChecking(false);
        }

        // 1. Fetch or create profile in Supabase
        const { data: remoteProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        const userAvatar =
          user.user_metadata?.avatar_url ||
          user.user_metadata?.picture ||
          user.identities?.find((i) => i.identity_data?.avatar_url)?.identity_data?.avatar_url ||
          user.identities?.find((i) => i.identity_data?.picture)?.identity_data?.picture ||
          (remoteProfile?.avatar_url?.includes('googleusercontent.com') ? remoteProfile.avatar_url : null) ||
          null;

        if (isMounted && userAvatar) {
          setGoogleAvatarUrl(userAvatar);
        }

        let finalProfile: Profile;

        if (remoteProfile) {
          const decryptedSalary = await decryptSalary(remoteProfile.monthly_salary, user.id);

          finalProfile = {
            ...remoteProfile,
            monthly_salary: decryptedSalary,
            full_name: (remoteProfile.full_name && remoteProfile.full_name !== 'Pengguna Baru' && remoteProfile.full_name !== 'Usep')
              ? remoteProfile.full_name
              : userFullName,
            avatar_url: remoteProfile.avatar_url || userAvatar || '/pics/boy.png',
          };

          // Auto-migrate unencrypted legacy salary in Supabase to encrypted format di background
          if (
            typeof remoteProfile.monthly_salary === 'number' ||
            (typeof remoteProfile.monthly_salary === 'string' && !remoteProfile.monthly_salary.startsWith('enc_v1:'))
          ) {
            void (async () => {
              try {
                const encSalary = await encryptSalary(decryptedSalary, user.id);
                await supabase.from('profiles').update({ monthly_salary: encSalary }).eq('id', user.id);
              } catch {}
            })();
          }

          if (finalProfile.full_name !== remoteProfile.full_name || finalProfile.avatar_url !== remoteProfile.avatar_url) {
            void (async () => {
              try {
                await supabase
                  .from('profiles')
                  .update({
                    full_name: finalProfile.full_name,
                    avatar_url: finalProfile.avatar_url,
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', user.id);
              } catch {}
            })();
          }
        } else {
          const encryptedZeroSalary = await encryptSalary(0, user.id);
          finalProfile = {
            id: user.id,
            email: userEmail,
            full_name: userFullName,
            avatar_url: userAvatar || '/pics/boy.png',
            monthly_salary: 0,
            payday_date: 25,
            subscription_status: 'TRIAL',
            trial_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            subscription_ends_at: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };

          await supabase.from('profiles').upsert(
            {
              ...finalProfile,
              monthly_salary: encryptedZeroSalary,
            },
            { onConflict: 'id' }
          );

          await supabase.from('wallets').upsert(
            { user_id: user.id, name: 'Dompet Utama', is_default: true },
            { onConflict: 'user_id' }
          );
        }

        // 2. Claim old local transactions to authenticated user instead of deleting
        if (!existingLocalProfile || existingLocalProfile.id !== user.id) {
          await db.transaction('rw', [db.profiles, db.transactions, db.budgets, db.recurringRules, db.categories], async () => {
            await db.profiles.clear();
            await db.transactions
              .where('user_id')
              .equals('user-usep-default')
              .modify({ user_id: user.id, is_synced: false });
            await db.budgets.where('user_id').equals('user-usep-default').delete();
            await db.recurringRules.where('user_id').equals('user-usep-default').delete();
            await db.categories
              .filter((c) => c.user_id !== null && c.user_id !== user.id)
              .delete();
          });
        }

        // 3. Put authenticated user profile into Dexie
        await db.profiles.put(finalProfile);

        // 4. Ensure default categories & budgets exist and deduplicate in Dexie
        await deduplicateAndSyncCategories();
        await deduplicateAndSyncBudgets(user.id);

        // Unblock UI jika sebelumnya belum terbuka (misal login baru)
        if (isMounted) setAuthChecking(false);

        // 5. ASYNCHRONOUS BACKGROUND SYNC (Non-blocking):
        // Jalankan sinkronisasi cloud di latar belakang tanpa menahan loading screen.
        // useLiveQuery Dexie akan memperbarui UI secara reaktif begitu data masuk!
        void (async () => {
          try {
            if (isMounted) setSyncStatus('PENDING');
            await hydrateFromCloud(user.id);
            await syncPendingCategories();
            await syncBudgetsToCloud(user.id);
            await syncPendingTransactions();
            if (isMounted) setSyncStatus('SYNCED');
          } catch (syncErr) {
            console.error('Background sync error:', syncErr);
            if (isMounted) setSyncStatus('ERROR');
          }
        })();

      } catch (err) {
        console.error('Error during auth check and sync:', err);
      } finally {
        if (isMounted) setAuthChecking(false);
      }
    }

    checkAuthAndSync();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // Online/Offline sync listener
  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus('PENDING');
      syncPendingCategories()
        .then(() => syncPendingTransactions())
        .then(() => setSyncStatus('SYNCED'))
        .catch(() => setSyncStatus('ERROR'));
    };

    const handleOffline = () => setSyncStatus('OFFLINE');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Live queries from Dexie
  const profile = useLiveQuery(() => db.profiles.toCollection().first());
  const rawCategories = useLiveQuery(() => db.categories.toArray());
  const rawBudgets = useLiveQuery(() => db.budgets.toArray());
  const rawTransactions = useLiveQuery(() => db.transactions.orderBy('created_at').reverse().toArray());
  const rawRecurringRules = useLiveQuery(() => db.recurringRules.toArray());

  // Clean and deduplicate categories & budgets on mount
  useEffect(() => {
    deduplicateAndSyncCategories().catch(console.error);
    deduplicateAndSyncBudgets().catch(console.error);
  }, []);

  // Filter unique categories by normalized name and type
  const categories = useMemo(() => {
    const list = rawCategories || [];
    const seen = new Set<string>();
    const unique: Category[] = [];
    for (const cat of list) {
      const key = `${cat.type}_${cat.name.trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(cat);
      }
    }
    return unique;
  }, [rawCategories]);

  // Deduplikasi budgets per valid category_id
  const budgets = useMemo(() => {
    const list = rawBudgets || [];
    const map = new Map<string, Budget>();
    for (const b of list) {
      if (!b.category_id) continue;
      const catId = LEGACY_CATEGORY_ID_MAP[b.category_id] || b.category_id;
      const existing = map.get(catId);
      if (!existing) {
        map.set(catId, { ...b, category_id: catId });
      } else {
        const existingTime = existing.updated_at
          ? new Date(existing.updated_at).getTime()
          : existing.created_at
          ? new Date(existing.created_at).getTime()
          : 0;
        const bTime = b.updated_at
          ? new Date(b.updated_at).getTime()
          : b.created_at
          ? new Date(b.created_at).getTime()
          : 0;
        if (bTime >= existingTime) {
          map.set(catId, { ...b, category_id: catId });
        }
      }
    }
    return Array.from(map.values());
  }, [rawBudgets]);
  const transactions = useMemo(() => rawTransactions || [], [rawTransactions]);
  const recurringRules = useMemo(() => rawRecurringRules || [], [rawRecurringRules]);

  // Check Subscription Status (TRIAL / ACTIVE vs EXPIRED)
  const isProOrTrial = useMemo(() => {
    if (!profile) return true;
    const now = new Date();
    if (profile.subscription_status === 'ACTIVE') {
      if (!profile.subscription_ends_at) return true;
      return new Date(profile.subscription_ends_at) > now;
    }
    if (profile.subscription_status === 'TRIAL') {
      if (!profile.trial_ends_at) return true;
      return new Date(profile.trial_ends_at) > now;
    }
    return false;
  }, [profile]);

  // Safe-to-Spend & Budget Metric
  const safeToSpendSummary = useMemo(() => {
    const salary = profile?.monthly_salary ?? 0;
    const paydayDate = profile?.payday_date || 25;

    return calculateSafeToSpend({
      monthlySalary: salary,
      paydayDate,
      transactions,
      recurringRules,
      budgets,
    });
  }, [profile, transactions, recurringRules, budgets]);

  // Spending per category map for current cycle
  const categorySpendingMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'EXPENSE') {
        const cur = map.get(tx.category_id) || 0;
        map.set(tx.category_id, cur + tx.amount);
      }
    }
    return map;
  }, [transactions]);

  // 4 Top Category Budget displays for Dashboard grid
  const categoryBudgetDisplays = useMemo<CategoryBudgetDisplay[]>(() => {
    const budgetMap = new Map(budgets.map((b) => [b.category_id, b.monthly_limit]));
    const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');

    return expenseCategories.slice(0, 4).map((cat) => ({
      category: cat,
      budgetLimit: budgetMap.get(cat.id) || 1000000,
      spentAmount: categorySpendingMap.get(cat.id) || 0,
    }));
  }, [categories, budgets, categorySpendingMap]);

  // Upcoming bill rules and summary info for the reminder banner (Tagihan / Expense only)
  const upcomingRecurringSummary = useMemo(() => {
    if (!recurringRules || recurringRules.length === 0) return null;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentMonthPrefix = format(now, 'yyyy-MM');

    // Filter active EXPENSE rules only (income does not trigger reminder notifications)
    const activeExpenseRules = recurringRules.filter((r) => {
      if (!r.is_active) return false;
      const cat = categories.find((c) => c.id === r.category_id);
      return cat?.type !== 'INCOME';
    });
    if (activeExpenseRules.length === 0) return null;

    const rulesWithDetails = activeExpenseRules.map((rule) => {
      const isPaidByLastExecuted = Boolean(
        rule.last_executed_at && rule.last_executed_at.startsWith(currentMonthPrefix)
      );

      const isPaidByTransaction = transactions.some(
        (tx) =>
          tx.recurring_rule_id === rule.id &&
          tx.transaction_date &&
          tx.transaction_date.startsWith(currentMonthPrefix)
      );

      const isPaidThisMonth = isPaidByLastExecuted || isPaidByTransaction;

      let dueDate: Date;
      let daysRemaining: number;

      if (!isPaidThisMonth) {
        dueDate = new Date(currentYear, currentMonth, rule.execution_day);
        daysRemaining = differenceInCalendarDays(dueDate, now);
      } else {
        dueDate = new Date(currentYear, currentMonth + 1, rule.execution_day);
        daysRemaining = differenceInCalendarDays(dueDate, now);
      }

      return {
        rule,
        isPaidThisMonth,
        dueDate,
        daysRemaining,
      };
    });

    // Unpaid bills for current month have top priority
    const unpaidRules = rulesWithDetails.filter((item) => !item.isPaidThisMonth);
    if (unpaidRules.length > 0) {
      unpaidRules.sort((a, b) => a.daysRemaining - b.daysRemaining);
      const nearest = unpaidRules[0];
      const totalAmount = unpaidRules.reduce((sum, item) => sum + item.rule.amount, 0);

      return {
        nearestRule: nearest.rule,
        nearestDaysRemaining: nearest.daysRemaining,
        totalUpcomingCount: unpaidRules.length,
        totalUpcomingAmount: totalAmount,
      };
    }

    // If all bills are paid this month, only show if next month's bill is very near (<= 3 days)
    const nextRules = [...rulesWithDetails].sort((a, b) => a.daysRemaining - b.daysRemaining);
    if (nextRules.length > 0 && nextRules[0].daysRemaining <= 3) {
      const nearest = nextRules[0];
      return {
        nearestRule: nearest.rule,
        nearestDaysRemaining: nearest.daysRemaining,
        totalUpcomingCount: 1,
        totalUpcomingAmount: nearest.rule.amount,
      };
    }

    return null;
  }, [recurringRules, transactions, categories]);

  // Handlers
  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setIsAddModalOpen(true);
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTransaction(tx);
    setIsAddModalOpen(true);
  };

  const handleSaveTransaction = async (data: {
    id?: string;
    amount: number;
    type: TransactionType;
    categoryId: string;
    notes: string;
    transactionDate: string;
  }) => {
    const existing = await db.profiles.toCollection().first();
    const userId = existing?.id || profile?.id || 'guest-user';
    const isEditing = Boolean(data.id);
    const txId = data.id || crypto.randomUUID();
    const validCategoryId = LEGACY_CATEGORY_ID_MAP[data.categoryId] || data.categoryId;

    if (isEditing) {
      await db.transactions.update(txId, {
        category_id: validCategoryId,
        amount: data.amount,
        type: data.type,
        transaction_date: data.transactionDate,
        notes: data.notes || null,
        is_synced: false,
      });

      if (supabase && userId !== 'user-usep-default' && userId !== 'guest-user') {
        await supabase
          .from('transactions')
          .update({
            category_id: validCategoryId,
            amount: data.amount,
            type: data.type,
            transaction_date: data.transactionDate,
            notes: data.notes || null,
          })
          .eq('id', txId);
      }
    } else {
      const newTx: Transaction = {
        id: txId,
        user_id: userId,
        wallet_id: 'wallet-default',
        category_id: validCategoryId,
        amount: data.amount,
        type: data.type,
        transaction_date: data.transactionDate,
        notes: data.notes || null,
        created_at: new Date().toISOString(),
        is_synced: false,
      };

      // Save locally in Dexie (<100ms)
      await db.transactions.put(newTx);

      // Micro-celebration
      try {
        confetti({
          particleCount: 25,
          spread: 60,
          origin: { y: 0.8 },
        });
      } catch {}

      // Trigger sync in background
      if (navigator.onLine && supabase && userId !== 'user-usep-default' && userId !== 'guest-user') {
        syncPendingTransactions().catch(() => {});
      }
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await db.transactions.delete(id);
    const existing = await db.profiles.toCollection().first();
    const userId = existing?.id || profile?.id;
    if (supabase && userId && userId !== 'user-usep-default' && userId !== 'guest-user') {
      await supabase.from('transactions').delete().eq('id', id);
    }
  };

  const handleSaveBudget = async (categoryId: string, monthlyLimit: number) => {
    const validCatId = LEGACY_CATEGORY_ID_MAP[categoryId] || categoryId;
    const userId = profile?.id || 'user-usep-default';
    const existingList = await db.budgets.where('category_id').equals(validCatId).toArray();

    const existingUuid = existingList.find((b) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id)
    );
    const budgetId = existingUuid?.id || existingList[0]?.id || crypto.randomUUID();

    // Hapus SEMUA duplikat kategori ini di Dexie agar tuntas tidak ada ghost record lama
    if (existingList.length > 0) {
      await db.budgets.where('category_id').equals(validCatId).delete();
    }

    // Simpan ke Dexie lokal secara instan (<2ms)
    const now = new Date().toISOString();
    await db.budgets.put({
      id: budgetId,
      user_id: userId,
      category_id: validCatId,
      monthly_limit: monthlyLimit,
      created_at: existingList[0]?.created_at || now,
      updated_at: now,
    });

    // Background sync ke Supabase (Non-blocking, tidak menahan UI)
    if (supabase && userId !== 'user-usep-default' && userId !== 'guest-user') {
      (async () => {
        try {
          if (monthlyLimit <= 0) {
            // Jika limit 0 / dihapus, delete dari Supabase agar tidak melanggar CHECK (monthly_limit > 0)
            await supabase
              .from('budgets')
              .delete()
              .eq('user_id', userId)
              .eq('category_id', validCatId);
          } else {
            await supabase.from('budgets').upsert(
              {
                id: budgetId,
                user_id: userId,
                category_id: validCatId,
                monthly_limit: monthlyLimit,
                updated_at: now,
              },
              { onConflict: 'user_id, category_id' }
            );
          }
        } catch (syncErr) {
          console.warn('Background sync budget to Supabase deferred/failed:', syncErr);
        }
      })();
    }
  };

  const handleCreateCategory = async (input: CustomCategoryInput) => {
    const userId = profile?.id || 'user-usep-default';
    const categoryId = crypto.randomUUID();
    const now = new Date().toISOString();

    const newCategory: Category = {
      id: categoryId,
      user_id: userId,
      name: input.name,
      icon: input.icon,
      color: input.color,
      type: input.type,
      created_at: now,
      is_synced: false,
    };

    await db.categories.put(newCategory);

    // Sync ke Supabase terlebih dahulu jika online, baru budget agar FK aman
    if (supabase && userId !== 'user-usep-default' && userId !== 'guest-user') {
      void (async () => {
        try {
          const { error } = await supabase.from('categories').upsert(
            {
              id: newCategory.id,
              user_id: userId,
              name: newCategory.name,
              icon: newCategory.icon,
              color: newCategory.color,
              type: newCategory.type,
              created_at: now,
            },
            { onConflict: 'id' }
          );
          if (!error) {
            await db.categories.update(newCategory.id, { is_synced: true });
          }
        } catch (err) {
          console.warn('Background sync create category failed:', err);
        }
      })();
    }

    if (input.type === 'EXPENSE' && input.monthlyLimit && input.monthlyLimit > 0) {
      await handleSaveBudget(categoryId, input.monthlyLimit);
    }
  };

  const handleUpdateCategory = async (
    categoryId: string,
    input: Pick<CustomCategoryInput, 'name' | 'icon' | 'color'>
  ) => {
    const existing = await db.categories.get(categoryId);
    if (!existing || existing.user_id === null) return;

    const userId = profile?.id || existing.user_id;
    await db.categories.update(categoryId, {
      name: input.name,
      icon: input.icon,
      color: input.color,
      is_synced: false,
    });

    if (supabase && userId && userId !== 'user-usep-default' && userId !== 'guest-user') {
      void (async () => {
        try {
          const { error } = await supabase
            .from('categories')
            .update({
              name: input.name,
              icon: input.icon,
              color: input.color,
            })
            .eq('id', categoryId)
            .eq('user_id', userId);
          if (!error) {
            await db.categories.update(categoryId, { is_synced: true });
          }
        } catch (err) {
          console.warn('Background sync update category failed:', err);
        }
      })();
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    const existing = await db.categories.get(categoryId);
    if (!existing || existing.user_id === null) return;

    const userId = profile?.id || existing.user_id;
    const fallbackCategoryId =
      existing.type === 'INCOME'
        ? 'c0000001-0000-0000-0000-000000000008' // Side Hustle
        : 'c0000001-0000-0000-0000-000000000009'; // Tidak Terduga

    await db.transaction('rw', [db.transactions, db.budgets, db.recurringRules, db.categories], async () => {
      await db.transactions
        .where('category_id')
        .equals(categoryId)
        .modify({ category_id: fallbackCategoryId, is_synced: false });
      await db.recurringRules
        .filter((rule) => rule.category_id === categoryId)
        .modify({ category_id: fallbackCategoryId });
      await db.budgets.where('category_id').equals(categoryId).delete();
      await db.categories.delete(categoryId);
    });

    if (supabase && userId && userId !== 'user-usep-default' && userId !== 'guest-user') {
      void (async () => {
        try {
          await supabase
            .from('transactions')
            .update({ category_id: fallbackCategoryId })
            .eq('user_id', userId)
            .eq('category_id', categoryId);
          await supabase
            .from('recurring_rules')
            .update({ category_id: fallbackCategoryId })
            .eq('user_id', userId)
            .eq('category_id', categoryId);
          await supabase
            .from('budgets')
            .delete()
            .eq('user_id', userId)
            .eq('category_id', categoryId);
          await supabase
            .from('categories')
            .delete()
            .eq('id', categoryId)
            .eq('user_id', userId);
        } catch (err) {
          console.warn('Background sync delete category failed:', err);
        }
      })();
    }
  };

  const handleAddRecurringRule = async (data: {
    title: string;
    amount: number;
    categoryId: string;
    executionDay: number;
  }) => {
    const ruleId = crypto.randomUUID();
    const userId = profile?.id || 'user-usep-default';

    const newRule = {
      id: ruleId,
      user_id: userId,
      wallet_id: 'wallet-default',
      category_id: data.categoryId,
      title: data.title,
      amount: data.amount,
      execution_day: data.executionDay,
      is_active: true,
      last_executed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await db.recurringRules.put(newRule);

    if (supabase && userId !== 'user-usep-default') {
      (async () => {
        try {
          const { data: wallets } = await supabase
            .from('wallets')
            .select('id')
            .eq('user_id', userId)
            .limit(1);

          let defaultWalletId = wallets?.[0]?.id;
          if (!defaultWalletId) {
            const { data: newWallet } = await supabase
              .from('wallets')
              .insert({ user_id: userId, name: 'Dompet Utama', is_default: true })
              .select('id')
              .single();
            defaultWalletId = newWallet?.id;
          }

          if (defaultWalletId) {
            await supabase.from('recurring_rules').insert({
              ...newRule,
              wallet_id: defaultWalletId,
            });
          }
        } catch (err) {
          console.warn('Background sync add recurring rule deferred:', err);
        }
      })();
    }
  };

  const handleDeleteRecurringRule = async (ruleId: string) => {
    await db.recurringRules.delete(ruleId);
    if (supabase && profile?.id && profile.id !== 'user-usep-default') {
      void (async () => {
        try {
          await supabase.from('recurring_rules').delete().eq('id', ruleId);
        } catch (err) {
          console.warn('Background sync delete recurring rule deferred:', err);
        }
      })();
    }
  };

  const handleUpdateRecurringRule = async (data: {
    id: string;
    title: string;
    amount: number;
    categoryId: string;
    executionDay: number;
    isActive?: boolean;
  }) => {
    const validCategoryId = LEGACY_CATEGORY_ID_MAP[data.categoryId] || data.categoryId;
    const now = new Date().toISOString();
    const updatePayload: Partial<RecurringRule> = {
      title: data.title,
      amount: data.amount,
      category_id: validCategoryId,
      execution_day: data.executionDay,
      updated_at: now,
    };
    if (data.isActive !== undefined) {
      updatePayload.is_active = data.isActive;
    }

    // Update lokal Dexie instan (<2ms)
    await db.recurringRules.update(data.id, updatePayload);

    // Non-blocking background sync ke Supabase
    if (supabase && profile?.id && profile.id !== 'user-usep-default') {
      void (async () => {
        try {
          await supabase
            .from('recurring_rules')
            .update({
              title: data.title,
              amount: data.amount,
              category_id: validCategoryId,
              execution_day: data.executionDay,
              is_active: data.isActive,
              updated_at: now,
            })
            .eq('id', data.id);
        } catch (err) {
          console.warn('Background sync update recurring rule deferred:', err);
        }
      })();
    }
  };

  const handleConfirmMarkAsPaid = async () => {
    if (!ruleToMarkPaid) return;
    setIsMarkingPaid(true);

    try {
      const existing = await db.profiles.toCollection().first();
      const userId = existing?.id || profile?.id || 'guest-user';
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const txId = crypto.randomUUID();
      const validCategoryId = LEGACY_CATEGORY_ID_MAP[ruleToMarkPaid.category_id] || ruleToMarkPaid.category_id;

      const targetCat = categories.find((c) => c.id === validCategoryId);
      const isIncome = targetCat?.type === 'INCOME';
      const txType: TransactionType = isIncome ? 'INCOME' : 'EXPENSE';
      const notesPrefix = isIncome ? '[Pemasukan Rutin]' : '[Tagihan]';

      // 1. Save Transaction to local Dexie
      const newTx: Transaction = {
        id: txId,
        user_id: userId,
        wallet_id: ruleToMarkPaid.wallet_id || 'wallet-default',
        category_id: validCategoryId,
        amount: ruleToMarkPaid.amount,
        type: txType,
        transaction_date: todayStr,
        notes: `${notesPrefix} ${ruleToMarkPaid.title}`,
        is_recurring_instance: true,
        recurring_rule_id: ruleToMarkPaid.id,
        created_at: new Date().toISOString(),
        is_synced: false,
      };

      await db.transactions.put(newTx);

      // 2. Update recurring rule in Dexie
      await db.recurringRules.update(ruleToMarkPaid.id, {
        last_executed_at: todayStr,
        updated_at: new Date().toISOString(),
      });

      // 3. Sync to Supabase if authenticated
      if (supabase && userId !== 'user-usep-default' && userId !== 'guest-user') {
        const { data: wallets } = await supabase
          .from('wallets')
          .select('id')
          .eq('user_id', userId)
          .limit(1);
        const defaultWalletId = wallets?.[0]?.id || newTx.wallet_id;

        await supabase.from('transactions').insert({
          id: txId,
          user_id: userId,
          wallet_id: defaultWalletId,
          category_id: validCategoryId,
          amount: ruleToMarkPaid.amount,
          type: txType,
          transaction_date: todayStr,
          notes: `${notesPrefix} ${ruleToMarkPaid.title}`,
          is_recurring_instance: true,
          recurring_rule_id: ruleToMarkPaid.id,
        });

        await supabase
          .from('recurring_rules')
          .update({
            last_executed_at: todayStr,
            updated_at: new Date().toISOString(),
          })
          .eq('id', ruleToMarkPaid.id);
      }

      setRuleToMarkPaid(null);
    } catch (err) {
      console.error('Error marking bill as paid:', err);
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const handleSaveProfile = async (data: {
    fullName: string;
    monthlySalary: number;
    paydayDate: number;
    avatarUrl?: string | null;
  }) => {
    const existing = await db.profiles.toCollection().first();
    const profileId = existing?.id || profile?.id;
    if (profileId) {
      const updateData: Partial<Profile> = {
        full_name: data.fullName,
        monthly_salary: data.monthlySalary,
        payday_date: data.paydayDate,
        updated_at: new Date().toISOString(),
      };
      if (data.avatarUrl !== undefined) {
        updateData.avatar_url = data.avatarUrl;
      }

      await db.profiles.update(profileId, updateData);

      if (supabase && profileId !== 'user-usep-default') {
        void (async () => {
          try {
            const encryptedSalary = await encryptSalary(data.monthlySalary, profileId);
            await supabase
              .from('profiles')
              .update({
                ...updateData,
                monthly_salary: encryptedSalary,
              })
              .eq('id', profileId);
          } catch (err) {
            console.warn('Background sync profile to Supabase deferred:', err);
          }
        })();
      }
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sisain_guest');
      localStorage.removeItem('ninetopay_guest');
    }
    await db.transaction('rw', [db.profiles, db.transactions, db.budgets, db.recurringRules, db.categories], async () => {
      await db.profiles.clear();
      await db.transactions.clear();
      await db.budgets.clear();
      await db.recurringRules.clear();
      await db.categories.filter((c) => c.user_id !== null).delete();
    });
    router.replace('/login');
  };

  if (authChecking) {
    return <LoadingScreen />;
  }

  return (
    <main className="min-h-screen bg-slate-100 flex flex-col items-center justify-center py-0 sm:py-6 selection:bg-[#7e7ef1]/20">
      {/* Desktop Notice Banner */}
      <DesktopNoticeBanner />

      {/* Mobile-First Frame Container (iPhone 14/15 size max-w-md) with iOS Safe-Area support */}
      <div className="w-full max-w-md bg-[#FAFBFD] min-h-screen sm:min-h-[844px] sm:rounded-3xl sm:shadow-2xl sm:border sm:border-slate-200/80 flex flex-col relative overflow-hidden pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
        
        {/* Top Header */}
        <TopHeader
          userName={profile?.full_name || 'Pengguna'}
          avatarUrl={profile?.avatar_url || googleAvatarUrl || undefined}
          syncStatus={syncStatus}
          onSyncClick={() => {
            setSyncStatus('PENDING');
            syncPendingTransactions()
              .then(() => setSyncStatus('SYNCED'))
              .catch(() => setSyncStatus('ERROR'));
          }}
          onAvatarClick={() => {
            setIsProfileViewOpen(true);
          }}
        />

        {/* Tab Body Content or Profile View */}
        {isProfileViewOpen ? (
          <div className="flex-1 px-4 overflow-y-auto pt-2">
            <ProfileView
              profile={profile || null}
              googleAvatarUrl={googleAvatarUrl}
              onBack={() => setIsProfileViewOpen(false)}
              onOpenEdit={() => setIsProfileModalOpen(true)}
              onOpenSultanModal={() => setIsPaywallOpen(true)}
              onOpenPwaGuide={() => setIsPwaModalOpen(true)}
              onLogout={handleLogout}
            />
          </div>
        ) : (
          <div className="flex-1 px-4 overflow-y-auto">
            {activeTab === 'home' && (
            <div className="space-y-4 pt-1">
              {/* Hero Safe-to-Spend Card */}
              <SafeToSpendCard
                summary={safeToSpendSummary}
                onCardClick={() => {
                  if (safeToSpendSummary.totalMonthlySalary <= 0) {
                    setIsProfileModalOpen(true);
                  } else {
                    setActiveTab('budget');
                  }
                }}
              />

              {/* Upcoming Bill Reminder Banner */}
              {upcomingRecurringSummary && (
                <UpcomingRecurringBanner
                  rule={upcomingRecurringSummary.nearestRule}
                  daysRemaining={upcomingRecurringSummary.nearestDaysRemaining}
                  totalUpcomingCount={upcomingRecurringSummary.totalUpcomingCount}
                  totalUpcomingAmount={upcomingRecurringSummary.totalUpcomingAmount}
                  onClick={() => setActiveTab('automation')}
                  onMarkAsPaid={(rule) => setRuleToMarkPaid(rule)}
                />
              )}

              {/* Category Budget 2-Column Grid */}
              <CategoryBudgetGrid
                items={categoryBudgetDisplays}
                onViewAllClick={() => setActiveTab('budget')}
                onItemClick={() => setActiveTab('budget')}
              />

              {/* Transaction History List with Date Range Filter */}
              <TodayTransactions
                transactions={transactions}
                categories={categories}
                onItemClick={handleEditTransaction}
                onViewAllClick={() => setActiveTab('reports')}
              />
            </div>
          )}

          {activeTab === 'budget' && (
            <BudgetView
              categories={categories}
              budgets={budgets}
              categorySpendingMap={categorySpendingMap}
              isProOrTrial={isProOrTrial}
              onLockedFeatureClick={() => setIsPaywallOpen(true)}
              onSaveBudget={handleSaveBudget}
              onCreateCategory={handleCreateCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              guideStep={customCategoryGuideStep}
              onGuideStepChange={setCustomCategoryGuideStep}
            />
          )}

          {activeTab === 'automation' && (
            <AutomationView
              recurringRules={recurringRules}
              categories={categories}
              transactions={transactions}
              isProOrTrial={isProOrTrial}
              onLockedFeatureClick={() => setIsPaywallOpen(true)}
              onAddRule={handleAddRecurringRule}
              onUpdateRule={handleUpdateRecurringRule}
              onDeleteRule={handleDeleteRecurringRule}
              onMarkAsPaid={(rule) => setRuleToMarkPaid(rule)}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              transactions={transactions}
              categories={categories}
              userName={profile?.full_name || 'Pengguna'}
              isProOrTrial={isProOrTrial}
              onLockedFeatureClick={() => setIsPaywallOpen(true)}
              onItemClick={handleEditTransaction}
            />
          )}
        </div>
      )}

        {/* Floating Dock Bottom Navigation */}
        <BottomNav
          activeTab={activeTab}
          onTabChange={(tab) => {
            setIsProfileViewOpen(false);
            setActiveTab(tab);
            if (tab === 'budget' && customCategoryGuideStep === 1) {
              setCustomCategoryGuideStep(2);
            }
          }}
          onOpenAddModal={handleOpenAddModal}
          highlightBudgetTab={customCategoryGuideStep === 1}
          onSkipGuide={() => setCustomCategoryGuideStep(null)}
        />

        {/* Add / Edit Transaction Drawer / Numpad Modal */}
        <TransactionModal
          isOpen={isAddModalOpen}
          categories={categories}
          editingTransaction={editingTransaction}
          onClose={() => {
            setIsAddModalOpen(false);
            setEditingTransaction(null);
          }}
          onSave={handleSaveTransaction}
          onDelete={handleDeleteTransaction}
        />

        {/* What's New Update Notification Modal */}
        <WhatsNewModal
          isOpen={isWhatsNewOpen}
          onClose={handleCloseWhatsNew}
          onStartCustomCategoryGuide={handleStartCustomCategoryGuide}
        />

        {/* Sultan / Membership Modal */}
        <SoftLockModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          status={profile?.subscription_status || 'TRIAL'}
          trialDaysLeft={
            profile?.trial_ends_at
              ? Math.max(0, differenceInCalendarDays(parseISO(profile.trial_ends_at), new Date()))
              : 30
          }
          subscriptionEndsAt={profile?.subscription_ends_at}
          userEmail={profile?.email || 'user@sisa.in'}
          adminWaNumber={process.env.NEXT_PUBLIC_ADMIN_WA_NUMBER || '6281234567890'}
          bcaNumber={process.env.NEXT_PUBLIC_PAYMENT_BCA_NO || '1234567890'}
          bcaName={process.env.NEXT_PUBLIC_PAYMENT_BCA_NAME || 'Zul'}
          ewalletNumber={process.env.NEXT_PUBLIC_PAYMENT_EWALLET || '08123456789'}
        />

        {/* Profile & Payday Settings Modal */}
        <ProfileSettingsModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          profile={profile || null}
          googleAvatarUrl={googleAvatarUrl}
          onSaveProfile={handleSaveProfile}
          onOpenPaywall={() => setIsPaywallOpen(true)}
          onLogout={handleLogout}
        />

        {/* Confirmation Modal for Marking Bill as Paid / Received */}
        <ConfirmModal
          isOpen={Boolean(ruleToMarkPaid)}
          title={
            categories.find((c) => c.id === ruleToMarkPaid?.category_id)?.type === 'INCOME'
              ? 'Tandai Sudah Masuk?'
              : 'Tandai Sudah Dibayar?'
          }
          message={
            ruleToMarkPaid ? (() => {
              const isIncome = categories.find((c) => c.id === ruleToMarkPaid.category_id)?.type === 'INCOME';
              return (
                <span>
                  {isIncome ? 'Catat pemasukan rutin ' : 'Catat pembayaran tagihan '}
                  <strong className="text-slate-800 font-semibold">&quot;{ruleToMarkPaid.title}&quot;</strong>{' '}
                  sebesar{' '}
                  <strong className={isIncome ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                    {formatRupiah(ruleToMarkPaid.amount)}
                  </strong>{' '}
                  ke {isIncome ? 'pemasukan' : 'pengeluaran'} hari ini?
                  <br />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Transaksi {isIncome ? 'pemasukan' : 'pengeluaran'} baru akan dicatat dan jadwal bulan ini akan selesai.
                  </span>
                </span>
              );
            })() : ''
          }
          confirmText={
            categories.find((c) => c.id === ruleToMarkPaid?.category_id)?.type === 'INCOME'
              ? 'Ya, Sudah Masuk'
              : 'Ya, Sudah Bayar'
          }
          cancelText="Batal"
          loadingText="Memproses..."
          variant={
            categories.find((c) => c.id === ruleToMarkPaid?.category_id)?.type === 'INCOME'
              ? 'primary'
              : 'warning'
          }
          isLoading={isMarkingPaid}
          onConfirm={handleConfirmMarkAsPaid}
          onClose={() => setRuleToMarkPaid(null)}
        />

        {/* PWA Install Guideline Modal */}
        <PwaInstallModal
          isOpen={isPwaModalOpen}
          onClose={() => setIsPwaModalOpen(false)}
          deferredPrompt={deferredPrompt}
          onInstallSuccess={() => setDeferredPrompt(null)}
        />
      </div>
    </main>
  );
}
