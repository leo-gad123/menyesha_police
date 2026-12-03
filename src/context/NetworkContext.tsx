import NetInfo from '@react-native-community/netinfo';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface NetworkContextValue {
  isOnline: boolean;
  isConnectionKnown: boolean;
  refreshConnection: () => Promise<boolean>;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isConnectionKnown, setIsConnectionKnown] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const reachable = state.isConnected !== false && state.isInternetReachable !== false;
      setIsOnline(reachable);
      setIsConnectionKnown(true);
    });
    NetInfo.fetch().then((state) => {
      setIsOnline(state.isConnected !== false && state.isInternetReachable !== false);
      setIsConnectionKnown(true);
    });
    return unsubscribe;
  }, []);

  const refreshConnection = useCallback(async () => {
    const state = await NetInfo.fetch();
    const reachable = state.isConnected !== false && state.isInternetReachable !== false;
    setIsOnline(reachable);
    setIsConnectionKnown(true);
    return reachable;
  }, []);

  const value = useMemo(
    () => ({ isOnline, isConnectionKnown, refreshConnection }),
    [isOnline, isConnectionKnown, refreshConnection],
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork(): NetworkContextValue {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used inside NetworkProvider.');
  }
  return context;
}
