"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type SessionInfo = {
  customer: { name: string; username: string } | null;
  cartCount: number;
  wishlist: string[];
};

type SessionContextValue = SessionInfo & {
  loading: boolean;
  refresh: () => Promise<void>;
  setWishlist: (ids: string[]) => void;
};

const empty: SessionInfo = { customer: null, cartCount: 0, wishlist: [] };

const SessionContext = createContext<SessionContextValue>({
  ...empty,
  loading: true,
  refresh: async () => undefined,
  setWishlist: () => undefined,
});

/** Customer state for statically cached pages: loaded in the browser from /api/me. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [info, setInfo] = useState<SessionInfo>(empty);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (res.ok) setInfo((await res.json()) as SessionInfo);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ ...info, loading, refresh, setWishlist: (wishlist: string[]) => setInfo((i) => ({ ...i, wishlist })) }),
    [info, loading, refresh],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
