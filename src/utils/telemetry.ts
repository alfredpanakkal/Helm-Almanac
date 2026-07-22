import { db } from '../firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export interface UserSession {
  id: string;
  sessionId: string;
  userEmail?: string | null;
  userId?: string | null;
  ip: string;
  userAgent: string;
  deviceType: string;
  lat: number;
  lon: number;
  activeTab: string;
  startedAt: any;
  lastPingAt: any;
  durationSeconds: number;
  isOnline: boolean;
}

// Retrieve or initialize session ID
export function getSessionId(): string {
  let id = sessionStorage.getItem('helm_session_id');
  if (!id) {
    id = 'sess_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    sessionStorage.setItem('helm_session_id', id);
  }
  return id;
}

let heartbeatTimer: any = null;
let startTime = Date.now();

export async function initTelemetrySession(
  userEmail: string | null,
  userId: string | null,
  observer: { lat: number; lon: number },
  activeTab: string
) {
  const sessionId = getSessionId();
  startTime = Date.now();

  let clientInfo = { ip: '127.0.0.1', userAgent: navigator.userAgent, deviceType: 'Desktop' };

  try {
    const res = await fetch('/api/client-info');
    if (res.ok) {
      const data = await res.json();
      clientInfo = {
        ip: data.ip || '127.0.0.1',
        userAgent: data.userAgent || navigator.userAgent,
        deviceType: data.deviceType || 'Desktop'
      };
    }
  } catch (err) {
    console.warn('[Telemetry] Could not fetch client info:', err);
  }

  const sessionRef = doc(db, 'user_sessions', sessionId);

  const updateSession = async (isLeaving = false) => {
    const duration = Math.floor((Date.now() - startTime) / 1000);
    try {
      await setDoc(sessionRef, {
        sessionId,
        userEmail: userEmail || null,
        userId: userId || null,
        ip: clientInfo.ip,
        userAgent: clientInfo.userAgent,
        deviceType: clientInfo.deviceType,
        lat: observer.lat,
        lon: observer.lon,
        activeTab,
        startedAt: serverTimestamp(),
        lastPingAt: serverTimestamp(),
        durationSeconds: duration,
        isOnline: !isLeaving
      }, { merge: true });
    } catch (err) {
      console.error('[Telemetry] Error updating session:', err);
    }
  };

  // Initial log
  await updateSession(false);

  // Heartbeat every 10s
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(() => {
    updateSession(false);
  }, 10000);

  const handleUnload = () => {
    updateSession(true);
  };

  window.addEventListener('beforeunload', handleUnload);

  return () => {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    window.removeEventListener('beforeunload', handleUnload);
    updateSession(true);
  };
}
