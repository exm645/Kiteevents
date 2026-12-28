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
    isSignedIn: boolean;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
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
      isSignedIn: Boolean(auth.currentUser),
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function buildPermissionDeniedMessage(path?: string | null, operationType?: string | null): string {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return 'Please sign in with your Google account to complete this action.';
  }
  if (!currentUser.emailVerified) {
    return 'Your account email is not verified yet. Verify your email or sign in with a verified Google account, then try again.';
  }
  const normalizedPath = (path || '').toLowerCase();
  const op = (operationType || '').toLowerCase();
  const detail = path ? ` [${op || 'access'} ${path}]` : '';
  if (op === 'delete') {
    return `Delete blocked by Firestore security rules${detail} (permission-denied). Confirm you are signed in with a verified Admin account (claim admin: true), no passes are checked in, and the latest firestore.rules are published on the active database. Try Sign Out → Sign In to refresh your token.`;
  }
  if (
    normalizedPath.startsWith('bookings') ||
    normalizedPath.startsWith('consents') ||
    normalizedPath.includes('/tiers/')
  ) {
    if (op === 'create' || op === 'write' || !op) {
      return `Your booking could not be authorized${detail}. Please confirm the event is currently Published (not postponed, cancelled, or sold out) and try again. If the issue persists, sign out and back in to refresh your session.`;
    }
    return `This booking update could not be authorized${detail} (permission-denied). Confirm your account has verified Admin, refunds.process/checkin.manage Staff, or booking-owner access, that no individual passes are already checked in (for customer cancel), and that the latest firestore.rules are published. Try Sign Out → Sign In.`;
  }
  return `Your account does not have permission for this action${detail}. If your role was recently updated, sign out and sign back in to refresh your session.`;
}

export function parseFriendlyError(error: unknown, fallback = 'Unable to complete this request. Please try again.'): string {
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
  if (combined.includes('auth/requires-recent-login')) {
    return 'Your session has expired for security. Please sign out and sign back in to continue.';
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
  if (combined.includes('unavailable') || combined.includes('deadline-exceeded')) {
    return 'The cloud service is temporarily unavailable or timed out. Check your connection and retry in a moment.';
  }
  if (combined.includes('aborted')) {
    return 'Another guest booked or updated this event at the same moment. Please review availability and try again.';
  }
  if (combined.includes('failed-precondition')) {
    return 'This action cannot be completed right now because required data or index state is not ready. Please refresh and try again.';
  }

  let parsedPath: string | null = null;
  let parsedOperation: string | null = null;
  let parsedError = raw;
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed.error && typeof parsed.error === 'string') {
      parsedError = parsed.error;
      parsedPath = typeof parsed.path === 'string' ? parsed.path : null;
      parsedOperation = typeof parsed.operationType === 'string' ? parsed.operationType : null;
    }
  } catch {
    // Plain error message
  }

  if (
    parsedError.includes('Missing or insufficient permissions') ||
    parsedError.includes('permission-denied') ||
    combined.includes('permission-denied')
  ) {
    return buildPermissionDeniedMessage(parsedPath, parsedOperation);
  }
  return parsedError || fallback;
}
