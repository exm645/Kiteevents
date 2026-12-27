import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { syncUserProfile } from '../lib/firestoreService';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isStaff: boolean;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const STAFF_ROLES = new Set(['owner', 'admin', 'support', 'staff']);

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        if (!currentUser) {
          setIsStaff(false);
          setAuthReady(true);
          return;
        }
        void currentUser
          .getIdTokenResult()
          .then((tokenResult) => {
            if (!active) return;
            const claims = tokenResult.claims;
            const verified = claims.email_verified === true;
            const role = typeof claims.role === 'string' ? claims.role : '';
            setIsStaff(verified && (claims.admin === true || STAFF_ROLES.has(role)));
          })
          .catch(() => {
            if (active) setIsStaff(false);
          })
          .finally(() => {
            if (active) setAuthReady(true);
          });
        void syncUserProfile(currentUser).catch((err) => {
          console.warn('Profile sync deferred:', err);
        });
      },
      (err) => {
        console.error('Auth listener error:', err);
        setIsStaff(false);
        setAuthReady(true);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      try {
        await syncUserProfile(result.user);
      } catch (syncErr) {
        console.warn('Signed in, but profile sync failed:', syncErr);
      }
      return result.user;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider value={{ user, authReady, signingIn, isStaff, signInWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
