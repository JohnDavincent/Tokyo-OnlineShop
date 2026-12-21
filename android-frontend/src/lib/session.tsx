import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { restoreSession, subscribeSession, type Tokens } from './api';

const SessionContext = createContext<{ tokens: Tokens | null; ready: boolean }>({ tokens: null, ready: false });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeSession(setTokens);
    restoreSession()
      .then((value) => { if (active) setTokens(value); })
      .catch(() => {})
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; unsubscribe(); };
  }, []);

  return <SessionContext.Provider value={{ tokens, ready }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}
