"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Locale, UserProfile, ToastMessage, PurchaseItemPreview } from "@/types";
import { DEFAULT_USER } from "@/data/mockData";
import ka from "@/locales/ka.json";
import en from "@/locales/en.json";
import ru from "@/locales/ru.json";

const DICTS = { ka, en, ru };

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: typeof ka;
  user: UserProfile | null;
  loginMock: (username: string, email?: string) => void;
  logoutMock: () => void;
  purchaseItem: PurchaseItemPreview | null;
  openPurchaseModal: (item: PurchaseItemPreview | null) => void;
  confirmPurchaseMock: () => boolean;
  topUpMock: (amountHC: number) => void;
  authModal: "login" | "register" | null;
  setAuthModal: (mode: "login" | "register" | null) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: ToastMessage["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ka");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [purchaseItem, setPurchaseItem] = useState<PurchaseItemPreview | null>(null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    try {
      window.localStorage.setItem("hive_locale", loc);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = loc;
  }, []);

  const pushToast = useCallback((text: string, type: ToastMessage["type"] = "success") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const loginMock = useCallback(
    (username: string, email?: string) => {
      setUser({
        ...DEFAULT_USER,
        username: username || DEFAULT_USER.username,
        email: email || DEFAULT_USER.email,
      });
      setAuthModal(null);
      pushToast(DICTS[locale].auth.successLogin, "success");
    },
    [locale, pushToast]
  );

  const logoutMock = useCallback(() => {
    setUser(null);
    setPurchaseItem(null);
    pushToast(
      locale === "ka" ? "გამოხვედით ანგარიშიდან" : locale === "ru" ? "Вы вышли из аккаунта" : "Signed out",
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
    (amountHC: number) => {
      if (!user) {
        setAuthModal("login");
        return;
      }
      const now = new Date().toISOString().slice(0, 10);
      setUser({
        ...user,
        hiveCoins: user.hiveCoins + amountHC,
        purchases: [
          {
            id: `TOP-${Date.now().toString().slice(-4)}`,
            item: `+${amountHC.toLocaleString()} Hive Coins`,
            category: "coins",
            amountHC,
            date: now,
            status: "completed",
          },
          ...user.purchases,
        ],
      });
      pushToast(`${DICTS[locale].store.topUpSuccess} (+${amountHC.toLocaleString()} HC)`, "success");
    },
    [user, locale, pushToast]
  );

  const confirmPurchaseMock = useCallback(() => {
    if (!user || !purchaseItem) return false;
    if (purchaseItem.isTopUp || purchaseItem.category === "coins") {
      topUpMock(purchaseItem.priceHC + (purchaseItem.bonusHC || 0));
      setPurchaseItem(null);
      return true;
    }
    if (purchaseItem.priceHC > user.hiveCoins) {
      pushToast(DICTS[locale].store.insufficient, "error");
      return false;
    }
    const now = new Date().toISOString().slice(0, 10);
    setUser({
      ...user,
      hiveCoins: user.hiveCoins - purchaseItem.priceHC,
      purchases: [
        {
          id: `ORD-${Date.now().toString().slice(-4)}`,
          item: purchaseItem.name,
          category: purchaseItem.category,
          amountHC: purchaseItem.priceHC,
          date: now,
          status: "completed",
        },
        ...user.purchases,
      ],
    });
    setPurchaseItem(null);
    pushToast(DICTS[locale].store.purchaseSuccess, "success");
    return true;
  }, [user, purchaseItem, locale, pushToast, topUpMock]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t: DICTS[locale],
        user,
        loginMock,
        logoutMock,
        purchaseItem,
        openPurchaseModal,
        confirmPurchaseMock,
        topUpMock,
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
