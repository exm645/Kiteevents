import { auth } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFriendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(error instanceof Error)) return fallback;
  const raw = error.message || '';
  const code = (error as { code?: string }).code || '';
  const combined = `${code} ${raw}`;

  if (combined.includes('Quota exceeded')) {
    return 'Daily cloud quota reached. Please try again tomorrow after midnight Pacific.';
  }
  if (combined.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Sign-in is blocked for "${host}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (combined.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (combined.includes('auth/cancelled-popup-request')) {
    return 'Another sign-in window is already open. Please close it and try again.';
  }
  if (combined.includes('auth/popup-blocked')) {
    return 'Popup was blocked by the browser. Please allow popups for this site to sign in with Google.';
  }
  if (combined.includes('auth/operation-not-allowed')) {
    return 'Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.';
  }
  if (combined.includes('auth/network-request-failed')) {
    return 'Network error while contacting Google Sign-In. Check your connection or ad blocker and try again.';
  }
  if (combined.includes('auth/invalid-api-key') || combined.includes('auth/internal-error')) {
    return 'Firebase authentication configuration could not be verified. Please refresh and try again.';
  }
  if (combined.includes('auth/web-storage-unsupported')) {
    return 'Your browser is blocking storage/cookies needed for Google Sign-In. Try enabling cookies or exiting strict private mode.';
  }
  if (combined.includes('auth/user-disabled')) {
    return 'This account has been disabled in Firebase Authentication.';
  }
  if (combined.includes('Missing or insufficient permissions') || combined.includes('permission-denied')) {
    return 'You do not have permission to perform this action. Make sure you are signed in with a verified Google account.';
  }
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by cloud security rules. Please verify your sign-in status.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return raw || fallback;
}
