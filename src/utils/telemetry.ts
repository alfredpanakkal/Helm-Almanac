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

export function getSessionId(scope = 'guest'): string {
  const storageKey = 'helm_session_id:' + scope;
  let id = sessionStorage.getItem(storageKey);
  if (!id) {
    id = 'sess_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    sessionStorage.setItem(storageKey, id);
  }
  return id;
}

let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

export async function initTelemetrySession(
  getUserId: () => string | null,
  getActiveTab: () => string
): Promise<() => void> {
  const sessionUserId = getUserId();
  const sessionId = getSessionId(sessionUserId || 'guest');
  const startTime = Date.now();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 500) : 'Unknown Browser';
  let deviceType: UserSession['deviceType'] = 'Desktop';
  if (/tablet|ipad/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile/i.test(ua)) deviceType = 'Mobile';

  const sessionRef = doc(db, 'user_sessions', sessionId);
  let disposed = false;

  const updateSession = async (isLeaving = false, isInitial = false) => {
    if (disposed && !isLeaving) return;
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

    try {
      await setDoc(sessionRef, payload, { merge: true });
    } catch (err) {
      console.error('[Telemetry] Error updating session:', err);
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

  return () => {
    disposed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    window.removeEventListener('pagehide', handlePageHide);
  };
}
