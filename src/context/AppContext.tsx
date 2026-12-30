"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Locale, UserProfile, ToastMessage, PurchaseItemPreview } from "@/types";
import { getCurrentSessionUser, logoutAction } from "@/actions/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import en from "@/locales/en.json";
import ka from "@/locales/ka.json";

const DICTS = { en, ka };
const DEFAULT_DISCORD_URL = "https://discord.gg/KJqF4MDw2";

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: typeof en;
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
  discordUrl: string;
  setDiscordUrl: (url: string) => void;
  toasts: ToastMessage[];
  pushToast: (text: string, type?: ToastMessage["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialUser,
  initialDiscordUrl,
}: {
  children: React.ReactNode;
  initialUser?: UserProfile | null;
  initialDiscordUrl?: string;
}) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [user, setUser] = useState<UserProfile | null>(initialUser ?? null);
  const [authLoading, setAuthLoading] = useState<boolean>(initialUser === undefined);
  const [purchaseItem, setPurchaseItem] = useState<PurchaseItemPreview | null>(null);
  const [activeSkinUrl, setActiveSkinUrlState] = useState<string>(initialUser?.activeSkinUrl || "/images/default-skin.png");
  const [activeCapeUrl, setActiveCapeUrlState] = useState<string | null>(initialUser?.activeCapeUrl || null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [discordUrl, setDiscordUrl] = useState<string>(initialDiscordUrl || DEFAULT_DISCORD_URL);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const setActiveSkinUrl = useCallback((url: string) => {
    setActiveSkinUrlState(url || "/images/default-skin.png");
  }, []);
  const setActiveCapeUrl = useCallback((url: string | null) => {
    setActiveCapeUrlState(url);
  }, []);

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

  // Load the saved locale, migrating unsupported legacy preferences to English.
  useEffect(() => {
    try {
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.get("lang") === "en") {
        window.localStorage.setItem("hive_locale", "en");
        setLocaleState("en");
        document.documentElement.lang = "en";
        currentUrl.searchParams.delete("lang");
        window.history.replaceState(
          window.history.state,
          "",
          `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
        );
        return;
      }

      const saved = window.localStorage.getItem("hive_locale");
      if (saved === "ka") {
        setLocaleState("ka");
        document.documentElement.lang = "ka";
      } else {
        if (saved !== "en") {
          window.localStorage.setItem("hive_locale", "en");
        }
        setLocaleState("en");
        document.documentElement.lang = "en";
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Keep Discord invite link synced in real time via Supabase Realtime
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel("site-settings-discord")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "site_settings",
              filter: "key=eq.discord_invite",
            },
            (payload: { new?: unknown }) => {
              const nextVal = (payload.new as { value?: { url?: string } } | null)?.value;
              if (nextVal?.url && typeof nextVal.url === "string") {
                setDiscordUrl(nextVal.url);
              }
            }
          )
          .subscribe()
      : null;

    return () => {
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  // Hydrate REAL Supabase Auth session on page load & keep in sync on auth state changes
  useEffect(() => {
    if (initialUser === undefined) {
      void refreshUser();
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: listener } = supabase.auth.onAuthStateChange((event: string) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
        setPurchaseItem(null);
      } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        void refreshUser();
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [refreshUser, initialUser]);

  const setLocale = useCallback((loc: Locale) => {
    const safeLoc: Locale = loc === "ka" ? "ka" : "en";
    setLocaleState(safeLoc);
    try {
      window.localStorage.setItem("hive_locale", safeLoc);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.lang = safeLoc;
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
    pushToast(locale === "ka" ? "გამოხვედით ანგარიშიდან" : "Signed out", "info");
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
        discordUrl,
        setDiscordUrl,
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
