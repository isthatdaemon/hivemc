"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface ChristmasContextValue {
  christmasEnabled: boolean;
  setChristmasEnabled: (enabled: boolean) => void;
  refreshChristmasStatus: () => Promise<void>;
}

const ChristmasContext = createContext<ChristmasContextValue>({
  christmasEnabled: false,
  setChristmasEnabled: () => {},
  refreshChristmasStatus: async () => {},
});

export function ChristmasProvider({
  initialEnabled,
  children,
}: {
  initialEnabled: boolean;
  children: React.ReactNode;
}) {
  const [christmasEnabled, setChristmasEnabled] = useState<boolean>(initialEnabled);

  // Sync data-christmas attribute on <html> so CSS theme accents turn on/off cleanly
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (christmasEnabled) {
      document.documentElement.setAttribute("data-christmas", "true");
    } else {
      document.documentElement.removeAttribute("data-christmas");
    }
    return () => {
      document.documentElement.removeAttribute("data-christmas");
    };
  }, [christmasEnabled]);

  const refreshChristmasStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/site-settings", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data && typeof json.data.christmasEvent === "boolean") {
        setChristmasEnabled(json.data.christmasEvent);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  // Subscribe to Supabase Realtime updates on public.site_settings for instant propagation
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel("site-settings-christmas")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "site_settings",
            filter: "key=eq.christmas_event",
          },
          (payload) => {
            const nextVal = (payload.new as { value?: { enabled?: boolean } } | null)?.value;
            if (nextVal && typeof nextVal.enabled === "boolean") {
              setChristmasEnabled(nextVal.enabled);
            } else if (payload.eventType === "DELETE") {
              setChristmasEnabled(false);
            }
          }
        )
        .subscribe();
    } catch {
      // Fallback refresh below handles environments without Realtime
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshChristmasStatus();
      }
    };
    window.addEventListener("focus", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [refreshChristmasStatus]);

  return (
    <ChristmasContext.Provider
      value={{ christmasEnabled, setChristmasEnabled, refreshChristmasStatus }}
    >
      {children}
    </ChristmasContext.Provider>
  );
}

export function useChristmas() {
  return useContext(ChristmasContext);
}
