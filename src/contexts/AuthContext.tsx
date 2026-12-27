import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { fetchOwnProfile, fetchStaffRecord, syncUserProfile } from '../lib/firestoreService';
import { hasStaffPermission } from '../lib/domain';
import type { AccountRole, StaffPermission, StaffRecord, UserProfileRecord } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  accessLoading: boolean;
  signingIn: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  role: AccountRole;
  staffRecord: StaffRecord | null;
  userProfile: UserProfileRecord | null;
  hasPermission: (permission: StaffPermission) => boolean;
  refreshAccess: (forceTokenRefresh?: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessLoading, setAccessLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [staffRecord, setStaffRecord] = useState<StaffRecord | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);

  const loadAccessForUser = useCallback(async (currentUser: User, forceTokenRefresh = false) => {
    setAccessLoading(true);
    try {
      const tokenResult = await currentUser.getIdTokenResult(forceTokenRefresh);
      const claims = tokenResult.claims;
      const claimAdmin =
        claims.admin === true ||
        claims.role === 'owner' ||
        claims.role === 'admin';
      const emailVerified = claims.email_verified === true || currentUser.emailVerified;
      const verifiedAdmin = Boolean(emailVerified && claimAdmin);
      setIsAdmin(verifiedAdmin);

      const [profile, staff] = await Promise.all([
        fetchOwnProfile(currentUser.uid).catch(() => null),
        fetchStaffRecord(currentUser.uid).catch(() => null),
      ]);
      setUserProfile(profile);
      setStaffRecord(staff && staff.active ? staff : null);
    } catch (err) {
      console.warn('Could not resolve user role claims:', err);
      setIsAdmin(false);
      setStaffRecord(null);
    } finally {
      setAccessLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setAuthReady(true);
        if (currentUser) {
          void syncUserProfile(currentUser)
            .catch((err) => {
              console.warn('Profile sync deferred:', err);
            })
            .finally(() => {
              void loadAccessForUser(currentUser, false);
            });
        } else {
          setIsAdmin(false);
          setStaffRecord(null);
          setUserProfile(null);
          setAccessLoading(false);
        }
      },
      (err) => {
        console.error('Auth listener error:', err);
        setAuthReady(true);
        setAccessLoading(false);
      }
    );
    return unsubscribe;
  }, [loadAccessForUser]);

  const refreshAccess = useCallback(
    async (forceTokenRefresh = true) => {
      if (!auth.currentUser) return;
      await loadAccessForUser(auth.currentUser, forceTokenRefresh);
    },
    [loadAccessForUser]
  );

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      try {
        await syncUserProfile(result.user);
      } catch (syncErr) {
        console.warn('Signed in, but profile sync failed:', syncErr);
      }
      await loadAccessForUser(result.user, true);
      return result.user;
    } finally {
      setSigningIn(false);
    }
  }, [loadAccessForUser]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setIsAdmin(false);
    setStaffRecord(null);
    setUserProfile(null);
  }, []);

  const isStaff = Boolean(staffRecord && staffRecord.active);
  const role: AccountRole = isAdmin ? 'admin' : isStaff ? 'staff' : 'customer';

  const hasPermission = useCallback(
    (permission: StaffPermission) => hasStaffPermission(isAdmin, staffRecord, permission),
    [isAdmin, staffRecord]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        accessLoading,
        signingIn,
        isAdmin,
        isStaff,
        role,
        staffRecord,
        userProfile,
        hasPermission,
        refreshAccess,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
