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
  isDeactivated: boolean;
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
  const [accessLoading, setAccessLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [staffRecord, setStaffRecord] = useState<StaffRecord | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);

  const accessReqIdRef = React.useRef(0);
  const lastUidRef = React.useRef<string | null>(null);
  const popupInFlightRef = React.useRef(false);

  const loadAccessForUser = useCallback(async (currentUser: User, forceTokenRefresh = false) => {
    const reqId = ++accessReqIdRef.current;
    setAccessLoading(true);
    try {
      let tokenResult = await currentUser.getIdTokenResult(forceTokenRefresh);
      let claims = tokenResult.claims;
      if (!forceTokenRefresh && currentUser.emailVerified && claims.email_verified !== true) {
        tokenResult = await currentUser.getIdTokenResult(true);
        claims = tokenResult.claims;
      }
      if (reqId !== accessReqIdRef.current) return;

      const claimAdmin =
        claims.admin === true ||
        claims.role === 'owner' ||
        claims.role === 'admin';
      const tokenEmailVerified = claims.email_verified === true;
      const verifiedAdmin = Boolean(tokenEmailVerified && claimAdmin);
      if (claimAdmin && !tokenEmailVerified) {
        console.warn('Admin claim present but ID token email_verified is false — Firestore rules will reject writes until verified token is issued.');
      }

      const [profile, staff] = await Promise.all([
        fetchOwnProfile(currentUser.uid).catch(() => null),
        fetchStaffRecord(currentUser.uid).catch(() => null),
      ]);
      if (reqId !== accessReqIdRef.current) return;

      setIsAdmin(verifiedAdmin);
      setUserProfile(profile);
      setStaffRecord(staff && staff.active ? staff : null);
    } catch (err) {
      if (reqId !== accessReqIdRef.current) return;
      console.warn('Could not resolve user role claims:', err);
      setIsAdmin(false);
      setStaffRecord(null);
      setUserProfile(null);
    } finally {
      if (reqId === accessReqIdRef.current) {
        setAccessLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        if (!active) return;
        const nextUid = currentUser?.uid ?? null;
        if (nextUid !== lastUidRef.current) {
          // Immediately clear previous user's role state so nothing ever leaks between accounts.
          accessReqIdRef.current += 1;
          lastUidRef.current = nextUid;
          setIsAdmin(false);
          setStaffRecord(null);
          setUserProfile(null);
        }
        setUser(currentUser);
        if (currentUser) {
          // If signInWithGoogle() popup is actively completing, let it run the single fresh
          // force-refreshed access resolution instead of racing with a cached token read.
          if (popupInFlightRef.current) {
            setAccessLoading(true);
            setAuthReady(true);
            return;
          }
          setAccessLoading(true);
          setAuthReady(true);
          void syncUserProfile(currentUser)
            .catch((err) => {
              console.warn('Profile sync deferred:', err);
            })
            .finally(() => {
              if (active && !popupInFlightRef.current) {
                void loadAccessForUser(currentUser, false);
              }
            });
        } else {
          setIsAdmin(false);
          setStaffRecord(null);
          setUserProfile(null);
          setAuthReady(true);
          setAccessLoading(false);
        }
      },
      (err) => {
        console.error('Auth listener error:', err);
        if (!active) return;
        setAuthReady(true);
        setAccessLoading(false);
      }
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadAccessForUser]);

  const refreshAccess = useCallback(
    async (forceTokenRefresh = true) => {
      if (!auth.currentUser) return;
      await loadAccessForUser(auth.currentUser, forceTokenRefresh);
    },
    [loadAccessForUser]
  );

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (popupInFlightRef.current) return null;
    popupInFlightRef.current = true;
    setSigningIn(true);
    setAccessLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      try {
        await syncUserProfile(result.user);
      } catch (syncErr) {
        console.warn('Signed in, but profile sync failed:', syncErr);
      }
      await loadAccessForUser(result.user, true);
      return result.user;
    } catch (err) {
      if (!auth.currentUser) {
        setAccessLoading(false);
      }
      throw err;
    } finally {
      popupInFlightRef.current = false;
      setSigningIn(false);
    }
  }, [loadAccessForUser]);

  const logout = useCallback(async () => {
    accessReqIdRef.current += 1;
    lastUidRef.current = null;
    await signOut(auth);
    setIsAdmin(false);
    setStaffRecord(null);
    setUserProfile(null);
    setAccessLoading(false);
  }, []);

  const isDeactivated = Boolean(userProfile && userProfile.accountStatus === 'deactivated' && !isAdmin);
  // Strict single-role separation: Admin, Staff, and Customer are mutually exclusive.
  const isStaff = Boolean(!isAdmin && !isDeactivated && staffRecord && staffRecord.active);
  const role: AccountRole = isAdmin ? 'admin' : isStaff ? 'staff' : 'customer';

  const hasPermission = useCallback(
    (permission: StaffPermission) => (isDeactivated ? false : hasStaffPermission(isAdmin, staffRecord, permission)),
    [isAdmin, isDeactivated, staffRecord]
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
        isDeactivated,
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
