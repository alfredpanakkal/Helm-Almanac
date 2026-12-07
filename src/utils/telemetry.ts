import { db, auth } from '../firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export interface UserSession {
  id: string;
  sessionId: string;
  userId?: string | null;
  userAgent: string;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet';
  activeTab: string;
  startedAt: any;
  lastPingAt: any;
  durationSeconds: number;
  isOnline: boolean;
}

export function getSessionId(): string {
  const randomPart = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().replace(/-/g, '')
    : Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  return 'sess_' + Date.now() + '_' + randomPart;
}

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

export async function initTelemetrySession(
  getUserId: () => string | null,
  getActiveTab: () => string
): Promise<() => Promise<void>> {
  const sessionUserId = getUserId();
  const sessionId = getSessionId();
  const startTime = Date.now();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 500) : 'Unknown Browser';
  let deviceType: UserSession['deviceType'] = 'Desktop';
  if (/tablet|ipad/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile/i.test(ua)) deviceType = 'Mobile';

  const sessionRef = doc(db, 'user_sessions', sessionId);
  let disposed = false;
  let writeInFlight: Promise<void> | null = null;

  const updateSession = async (isLeaving = false, isInitial = false): Promise<void> => {
    if (disposed && !isLeaving) return;
    if ((auth.currentUser?.uid ?? null) !== sessionUserId) return;
    if (writeInFlight) {
      await writeInFlight;
      if (isLeaving) return updateSession(true);
      return;
    }
    // Capture identity at session creation so auth changes cannot rewrite ownership.
    const userId = sessionUserId;
    // Never send email, IP, or precise observer coordinates to public telemetry.
    const payload: Record<string, unknown> = {
      sessionId,
      userId,
      userAgent: ua,
      deviceType,
      activeTab: getActiveTab().slice(0, 32),
      lastPingAt: serverTimestamp(),
      durationSeconds: Math.min(604800, Math.max(0, Math.floor((Date.now() - startTime) / 1000))),
      isOnline: !isLeaving
    };
    if (isInitial) payload.startedAt = serverTimestamp();

    const write = setDoc(sessionRef, payload, { merge: true })
      .catch(err => { console.error('[Telemetry] Error updating session:', err); });
    writeInFlight = write;
    try {
      await write;
    } finally {
      if (writeInFlight === write) writeInFlight = null;
    }
  };

  await updateSession(false, true);

  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(() => {
    void updateSession();
  }, 60000);

  const handlePageHide = () => {
    void updateSession(true);
  };
  window.addEventListener('pagehide', handlePageHide);

  return async () => {
    if (disposed) return;
    // Flush the final status while the session's owner is still authenticated,
    // but never let an offline Firestore request block sign-out indefinitely.
    if ((auth.currentUser?.uid ?? null) === sessionUserId && (typeof navigator === 'undefined' || navigator.onLine)) {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        updateSession(true),
        new Promise<void>(resolve => { timeoutId = setTimeout(resolve, 1500); })
      ]);
      if (timeoutId) clearTimeout(timeoutId);
    }
    disposed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    window.removeEventListener('pagehide', handlePageHide);
  };
}
