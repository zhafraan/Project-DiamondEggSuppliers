"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  getActiveDemoRole,
  getDemoProfileForRole,
  resetDemoDatabase,
  setActiveDemoRole,
  subscribeDemoDb,
  subscribeDemoRole,
  type DemoRole,
} from "@/lib/demo/ui-testing-store";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import {
  signOutCurrentUser,
  subscribeUserProfile,
} from "@/lib/firebase/auth-service";
import type { UserProfile } from "@/types/domain";

export interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  isDemoMode: boolean;
  enterDemoMode: (role: DemoRole) => UserProfile;
  switchDemoRole: (role: DemoRole) => UserProfile;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const isConfigured = isFirebaseClientConfigured();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseProfile, setFirebaseProfile] = useState<UserProfile | null>(
    null,
  );
  const [firebaseLoading, setFirebaseLoading] = useState<boolean>(isConfigured);
  const [error, setError] = useState<string | null>(null);

  const [demoRole, setDemoRole] = useState<DemoRole | null>(null);
  const [demoProfile, setDemoProfile] = useState<UserProfile | null>(null);
  const [demoHydrated, setDemoHydrated] = useState(false);

  useEffect(() => {
    const syncDemo = () => {
      const active = getActiveDemoRole();
      setDemoRole(active);
      setDemoProfile(active ? getDemoProfileForRole(active) : null);
      setDemoHydrated(true);
    };

    syncDemo();
    const unsubRole = subscribeDemoRole(syncDemo);
    const unsubDb = subscribeDemoDb(syncDemo);
    return () => {
      unsubRole();
      unsubDb();
    };
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      return;
    }

    let unsubscribeProfile: (() => void) | null = null;
    let auth;
    try {
      auth = getFirebaseAuth();
    } catch (initError) {
      const message =
        initError instanceof Error
          ? initError.message
          : "Gagal memuat layanan autentikasi.";
      queueMicrotask(() => {
        setError(message);
        setFirebaseLoading(false);
      });
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (user) => {
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }

        setFirebaseUser(user);
        setError(null);

        if (!user) {
          setFirebaseProfile(null);
          setFirebaseLoading(false);
          return;
        }

        setFirebaseLoading(true);
        unsubscribeProfile = subscribeUserProfile(
          user.uid,
          (nextProfile) => {
            setFirebaseProfile(nextProfile);
            setError(null);
            setFirebaseLoading(false);
          },
          (profileError) => {
            setFirebaseProfile(null);
            setError(profileError.message);
            setFirebaseLoading(false);
          },
        );
      },
      (authError) => {
        setError(authError.message);
        setFirebaseLoading(false);
      },
    );

    return () => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
      unsubscribeAuth();
    };
  }, [isConfigured]);

  const enterDemoMode = useCallback((role: DemoRole): UserProfile => {
    const profile = setActiveDemoRole(role);
    setDemoRole(role);
    setDemoProfile(profile);
    setError(null);
    return profile!;
  }, []);

  const switchDemoRole = useCallback(
    (role: DemoRole): UserProfile => enterDemoMode(role),
    [enterDemoMode],
  );

  const exitDemoMode = useCallback(() => {
    setActiveDemoRole(null);
    setDemoRole(null);
    setDemoProfile(null);
  }, []);

  const resetDemoData = useCallback(() => {
    resetDemoDatabase();
    const active = getActiveDemoRole();
    if (active) {
      setDemoProfile(getDemoProfileForRole(active));
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (getActiveDemoRole() !== null) {
      setActiveDemoRole(null);
      setDemoRole(null);
      setDemoProfile(null);
      return;
    }
    if (!isConfigured) {
      return;
    }
    await signOutCurrentUser();
  }, [isConfigured]);

  const isDemoMode = demoRole !== null && demoProfile !== null;
  const effectiveProfile = isDemoMode ? demoProfile : firebaseProfile;
  const effectiveLoading = isDemoMode
    ? false
    : !demoHydrated || firebaseLoading;

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser: isDemoMode ? null : firebaseUser,
      profile: effectiveProfile,
      loading: effectiveLoading,
      error: isDemoMode ? null : error,
      isConfigured,
      isDemoMode,
      enterDemoMode,
      switchDemoRole,
      exitDemoMode,
      resetDemoData,
      signOut: handleSignOut,
    }),
    [
      isDemoMode,
      firebaseUser,
      effectiveProfile,
      effectiveLoading,
      error,
      isConfigured,
      enterDemoMode,
      switchDemoRole,
      exitDemoMode,
      resetDemoData,
      handleSignOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth harus dipanggil di dalam AuthProvider.");
  }
  return ctx;
}
