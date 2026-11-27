import React, { createContext, useContext, useState, useCallback } from 'react';

export interface ClerkUserLike {
  id?: string;
  unsafeMetadata?: Record<string, any>;
  update?: (params: any) => Promise<any>;
}

export interface ClerkAuthBridgeValue {
  isLoaded: boolean;
  isSignedIn: boolean;
  user: ClerkUserLike | null;
  clerkReady: boolean;
  shouldLoadClerk: boolean;
  pendingSignIn: boolean;
  requestClerkLoad: (openAfterLoad?: boolean) => void;
  clearPendingSignIn: () => void;
  userButtonMountEl: HTMLElement | null;
  setUserButtonMountEl: (el: HTMLElement | null) => void;
  syncClerkState: (next: {
    isLoaded: boolean;
    isSignedIn: boolean;
    user: ClerkUserLike | null;
  }) => void;
}

function hasLikelyClerkSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (localStorage.getItem('cinestream_clerk_active') === '1') return true;
    if (document.cookie.includes('__session') || document.cookie.includes('__client_uat')) {
      return true;
    }
    if (window.location.pathname.startsWith('/mylist')) return true;
  } catch {
    // Ignore storage access errors
  }
  return false;
}

const ClerkBridgeContext = createContext<ClerkAuthBridgeValue>({
  isLoaded: false,
  isSignedIn: false,
  user: null,
  clerkReady: false,
  shouldLoadClerk: false,
  pendingSignIn: false,
  requestClerkLoad: () => {},
  clearPendingSignIn: () => {},
  userButtonMountEl: null,
  setUserButtonMountEl: () => {},
  syncClerkState: () => {},
});

export const ClerkBridgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [shouldLoadClerk, setShouldLoadClerk] = useState<boolean>(() => hasLikelyClerkSession());
  const [pendingSignIn, setPendingSignIn] = useState(false);
  const [userButtonMountEl, setUserButtonMountEl] = useState<HTMLElement | null>(null);
  const [authState, setAuthState] = useState<{
    isLoaded: boolean;
    isSignedIn: boolean;
    user: ClerkUserLike | null;
    clerkReady: boolean;
  }>({
    isLoaded: false,
    isSignedIn: false,
    user: null,
    clerkReady: false,
  });

  const requestClerkLoad = useCallback((openAfterLoad = false) => {
    setShouldLoadClerk(true);
    if (openAfterLoad) {
      setPendingSignIn(true);
    }
  }, []);

  const clearPendingSignIn = useCallback(() => {
    setPendingSignIn(false);
  }, []);

  const syncClerkState = useCallback(
    (next: {
      isLoaded: boolean;
      isSignedIn: boolean;
      user: ClerkUserLike | null;
    }) => {
      try {
        if (next.isLoaded) {
          if (next.isSignedIn) {
            localStorage.setItem('cinestream_clerk_active', '1');
          } else {
            localStorage.removeItem('cinestream_clerk_active');
          }
        }
      } catch {
        // Ignore storage errors
      }
      setAuthState({
        isLoaded: next.isLoaded,
        isSignedIn: next.isSignedIn,
        user: next.user,
        clerkReady: true,
      });
    },
    []
  );

  return (
    <ClerkBridgeContext.Provider
      value={{
        ...authState,
        shouldLoadClerk,
        pendingSignIn,
        requestClerkLoad,
        clearPendingSignIn,
        userButtonMountEl,
        setUserButtonMountEl,
        syncClerkState,
      }}
    >
      {children}
    </ClerkBridgeContext.Provider>
  );
};

export function useClerkAuth() {
  return useContext(ClerkBridgeContext);
}

