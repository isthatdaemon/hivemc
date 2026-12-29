"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Locale, UserProfile, ToastMessage, PurchaseItemPreview } from "@/types";
import { getCurrentSessionUser, logoutAction } from "@/actions/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import ka from "@/locales/ka.json";
import en from "@/locales/en.json";
import ru from "@/locales/ru.json";

const DICTS = { ka, en, ru };

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: typeof ka;
  user: UserProfile | null;
  authLoading: boolean;
  refreshUser: () => Promise<UserProfile | null>;
  logoutMock: () => Promise<void>;
  purchaseItem: PurchaseItemPreview | null;
  openPurchaseModal: (item: PurchaseItemPreview | null) => void;
  confirmPurchaseMock: () => boolean;
  topUpMock: (amountHC: number) => void;
  activeSkinUrl: string;
  setActiveSkinUrl: (url: string) => void;
  activeCapeUrl: string | null;
  setActiveCapeUrl: (url: string | null) => void;
  authModal: "login" | "register" | null;
  setAuthModal: (mode: "login" | "register" | null) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: ToastMessage["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children, initialUser }: { children: React.ReactNode; initialUser?: UserProfile | null }) {
  const [locale, setLocaleState] = useState<Locale>("ka");
  const [user, setUser] = useState<UserProfile | null>(initialUser ?? null);
  const [authLoading, setAuthLoading] = useState<boolean>(initialUser === undefined);
  const [purchaseItem, setPurchaseItem] = useState<PurchaseItemPreview | null>(null);
  const [activeSkinUrl, setActiveSkinUrlState] = useState<string>(initialUser?.activeSkinUrl || "/images/default-skin.png");
  const [activeCapeUrl, setActiveCapeUrlState] = useState<string | null>(initialUser?.activeCapeUrl || null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);

  const setActiveSkinUrl = useCallback((url: string) => {
    setActiveSkinUrlState(url || "/images/default-skin.png");
  }, []);
  const setActiveCapeUrl = useCallback((url: string | null) => {
    setActiveCapeUrlState(url);
  }, []);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((text: string, type: ToastMessage["type"] = "success") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const profile = await getCurrentSessionUser();
      setUser(profile);
      setActiveSkinUrlState(profile?.activeSkinUrl || "/images/default-skin.png");
      setActiveCapeUrlState(profile?.activeCapeUrl || null);
      return profile;
    } catch {
      setUser(null);
      setActiveSkinUrlState("/images/default-skin.png");
      setActiveCapeUrlState(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Load saved locale
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hive_locale") as Locale | null;
      if (saved && (saved === "ka" || saved === "en" || saved === "ru")) {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Hydrate REAL Supabase Auth session on page load & keep in sync on auth state changes
  useEffect(() => {
    if (initialUser === undefined) {
      refreshUser();
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange((event: string) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
        setPurchaseItem(null);
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        refreshUser();
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [refreshUser, initialUser]);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    try {
      window.localStorage.setItem("hive_locale", loc);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = loc;
  }, []);

  const logoutMock = useCallback(async () => {
    try {
      await logoutAction();
      const supabase = getSupabaseBrowserClient();
      if (supabase) await supabase.auth.signOut();
    } catch {
      // Ignore signout cleanup errors
    }
    setUser(null);
    setActiveSkinUrlState("/images/default-skin.png");
    setActiveCapeUrlState(null);
    setPurchaseItem(null);
    pushToast(
      locale === "ka"
        ? "გამოხვედით ანგარიშიდან"
        : locale === "ru"
          ? "Вы вышли из аккаунта"
          : "Signed out",
      "info"
    );
  }, [locale, pushToast]);

  const openPurchaseModal = useCallback(
    (item: PurchaseItemPreview | null) => {
      if (item && !user) {
        setAuthModal("login");
        pushToast(DICTS[locale].auth.storeRestricted, "info");
        return;
      }
      setPurchaseItem(item);
    },
    [user, locale, pushToast]
  );

  const topUpMock = useCallback(
    (_amountHC: number) => {
      pushToast(
        locale === "ka"
          ? "რეალური გადახდის სისტემა დროებით გამორთულია."
          : locale === "ru"
            ? "Онлайн-оплата временно отключена до подключения провайдера."
            : "Real-money top-ups are disabled until a payment provider is connected.",
        "info"
      );
    },
    [locale, pushToast]
  );

  const confirmPurchaseMock = useCallback(() => {
    if (!user || !purchaseItem) return false;
    if (purchaseItem.isTopUp || purchaseItem.category === "coins") {
      topUpMock(purchaseItem.priceHC + (purchaseItem.bonusHC || 0));
      setPurchaseItem(null);
      return false;
    }
    if (purchaseItem.priceHC > user.hiveCoins) {
      pushToast(DICTS[locale].store.insufficient, "error");
      return false;
    }
    // Live purchases are executed server-side via purchaseProductAction (atomic Postgres RPC)
    pushToast(DICTS[locale].store.purchaseSuccess, "info");
    setPurchaseItem(null);
    return true;
  }, [user, purchaseItem, locale, pushToast, topUpMock]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t: DICTS[locale],
        user,
        authLoading,
        refreshUser,
        logoutMock,
        purchaseItem,
        openPurchaseModal,
        confirmPurchaseMock,
        topUpMock,
        activeSkinUrl,
        setActiveSkinUrl,
        activeCapeUrl,
        setActiveCapeUrl,
        authModal,
        setAuthModal,
        toasts,
        pushToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
