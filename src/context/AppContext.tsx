"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Locale, CartItem, UserProfile, ToastMessage, StoreCategory } from "@/types";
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
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, "quantity">) => void;
  updateQty: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  checkoutMock: () => boolean;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  authModal: "login" | "register" | null;
  setAuthModal: (mode: "login" | "register" | null) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: ToastMessage["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ka");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setCartOpen] = useState(false);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hive_locale") as Locale | null;
      if (saved && (saved === "ka" || saved === "en" || saved === "ru")) {
        setLocaleState(saved);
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
    pushToast(locale === "ka" ? "გამოხვედით ანგარიშიდან" : locale === "ru" ? "Вы вышли из аккаунта" : "Signed out", "info");
  }, [locale, pushToast]);

  const addToCart = useCallback(
    (item: Omit<CartItem, "quantity">) => {
      setCart((prev) => {
        const existing = prev.find((c) => c.id === item.id);
        if (existing) {
          return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
        }
        return [...prev, { ...item, quantity: 1 }];
      });
      pushToast(`${item.name} — ${DICTS[locale].store.addedToCart}`, "success");
    },
    [locale, pushToast]
  );

  const updateQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const checkoutMock = useCallback(() => {
    if (!user) {
      setCartOpen(false);
      setAuthModal("login");
      return false;
    }
    const total = cart.reduce((acc, c) => acc + c.priceHC * c.quantity, 0);
    if (total > user.hiveCoins) {
      pushToast(DICTS[locale].store.insufficient, "error");
      return false;
    }
    const now = new Date().toISOString().slice(0, 10);
    const newRecords = cart.map((c, idx) => ({
      id: `ORD-${Date.now().toString().slice(-4)}${idx}`,
      item: `${c.name} x${c.quantity}`,
      category: c.category as StoreCategory,
      amountHC: c.priceHC * c.quantity,
      date: now,
      status: "completed" as const,
    }));
    setUser({
      ...user,
      hiveCoins: user.hiveCoins - total,
      purchases: [...newRecords, ...user.purchases],
    });
    setCart([]);
    setCartOpen(false);
    pushToast(DICTS[locale].store.purchaseSuccess, "success");
    return true;
  }, [user, cart, locale, pushToast]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t: DICTS[locale],
        user,
        loginMock,
        logoutMock,
        cart,
        addToCart,
        updateQty,
        removeFromCart,
        checkoutMock,
        isCartOpen,
        setCartOpen,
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
