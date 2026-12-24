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
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const isConfigured = isFirebaseClientConfigured();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [error, setError] = useState<string | null>(null);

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
          : "Gagal menginisialisasi Firebase Auth.";
      queueMicrotask(() => {
        setError(message);
        setLoading(false);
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
          setProfile(null);
          setLoading(false);
          return;
        }

        setLoading(true);
        unsubscribeProfile = subscribeUserProfile(
          user.uid,
          (nextProfile) => {
            setProfile(nextProfile);
            setError(null);
            setLoading(false);
          },
          (profileError) => {
            setProfile(null);
            setError(profileError.message);
            setLoading(false);
          },
        );
      },
      (authError) => {
        setError(authError.message);
        setLoading(false);
      },
    );

    return () => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
      unsubscribeAuth();
    };
  }, [isConfigured]);

  const handleSignOut = useCallback(async () => {
    if (!isConfigured) {
      return;
    }
    await signOutCurrentUser();
  }, [isConfigured]);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      profile,
      loading,
      error,
      isConfigured,
      signOut: handleSignOut,
    }),
    [firebaseUser, profile, loading, error, isConfigured, handleSignOut],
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
