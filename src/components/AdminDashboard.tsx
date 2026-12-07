import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, onSnapshot, doc, deleteDoc, getDocs, getDoc, updateDoc } from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { ObserverPosition } from '../types';
import { AccuracyTab } from './AccuracyTab';
import { 
  Users, 
  Clock, 
  Globe, 
  Monitor, 
  Smartphone, 
  Search, 
  RefreshCw, 
  Trash2, 
  Download, 
  CheckCircle, 
  AlertCircle, 
  ShieldCheck, 
  Activity, 
  MapPin, 
  Database, 
  Award,
  Sliders,
  X,
  Eye,
  MessageSquarePlus,
  CheckCircle2,
  Filter,
  HelpCircle,
  Lightbulb,
  Compass,
  GitPullRequest,
  MessageCircle
} from 'lucide-react';

export interface AdminDashboardProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
  userEmail: string | null;
  isAdmin: boolean;
}

interface FeedbackData {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  userPhoto?: string;
  category: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: any;
  observerContext?: {
    lat: number;
    lon: number;
    formattedLat?: string;
    formattedLon?: string;
    date: string;
    time: string;
    timezone: number;
  };
}

interface SessionData {
  id: string;
  sessionId: string;
  userEmail?: string | null;
  userId?: string | null;
  ip?: string;
  userAgent?: string;
  deviceType?: string;
  lat?: number;
  lon?: number;
  activeTab?: string;
  startedAt?: any;
  lastPingAt?: any;
  durationSeconds?: number;
  isOnline?: boolean;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  observer,
  onChangeObserver,
  userEmail,
  isAdmin
}) => {
  const [adminSubTab, setAdminSubTab] = useState<'sessions' | 'benchmarks' | 'system' | 'feedback'>('sessions');
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackData[]>([]);
  const [feedbackFilterCategory, setFeedbackFilterCategory] = useState<string>('all');
  const [feedbackFilterStatus, setFeedbackFilterStatus] = useState<string>('all');
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'authenticated' | 'mobile'>('all');
  const [totalVisits, setTotalVisits] = useState<number | null>(null);
  const [selectedSession, setSelectedSession] = useState<SessionData | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<'testing' | 'connected' | 'error'>('testing');
  
  type SessionSortKey = 'status' | 'userEmail' | 'ip' | 'deviceType' | 'duration' | 'lastActive';
  type SortDirection = 'asc' | 'desc';
  const [sessionSort, setSessionSort] = useState<{ key: SessionSortKey, direction: SortDirection }>({ key: 'lastActive', direction: 'desc' });

  // Real-time listener for feedback collection
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'feedback'),
      (snapshot) => {
        const list: FeedbackData[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...docSnap.data()
          } as FeedbackData);
        });

        list.sort((a, b) => {
          const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return timeB - timeA;
        });

        setFeedbackList(list);
      },
      (err) => {
        console.error('[Admin] Error fetching feedback:', err);
      }
    );

    return () => unsubscribe();
  }, []);

  // Real-time listener for user_sessions collection
  useEffect(() => {
    setLoading(true);
    const unsubscribe = onSnapshot(
      collection(db, 'user_sessions'),
      (snapshot) => {
        const list: SessionData[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...docSnap.data()
          } as SessionData);
        });

        // Sort by lastPingAt or duration descending
        list.sort((a, b) => {
          const timeA = a.lastPingAt?.toMillis ? a.lastPingAt.toMillis() : (a.durationSeconds || 0);
          const timeB = b.lastPingAt?.toMillis ? b.lastPingAt.toMillis() : (b.durationSeconds || 0);
          return timeB - timeA;
        });

        setSessions(list);
        setLoading(false);
      },
      (err) => {
        console.error('[Admin] Error fetching user sessions:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Fetch total site visits counter
  useEffect(() => {
    const fetchSiteStats = async () => {
      try {
        const docRef = doc(db, 'logs', 'site_stats');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setTotalVisits(docSnap.data().totalVisits || 0);
          setDbStatus('connected');
        } else {
          setDbStatus('connected');
        }
      } catch (err) {
        console.error('[Admin] Error fetching site stats:', err);
        setDbStatus('error');
      }
    };
    fetchSiteStats();
  }, []);

  // Helper formatting duration
  const formatDuration = (seconds?: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    const h = Math.floor(m / 60);
    const remM = m % 60;

    if (h > 0) {
      return `${h}h ${remM}m ${s}s`;
    }
    if (m > 0) {
      return `${m}m ${s}s`;
    }
    return `${s}s`;
  };

  // Helper formatting timestamp
  const formatTime = (ts: any) => {
    if (!ts) return 'N/A';
    
    let dateObj: Date;
    if (ts.toDate) {
      dateObj = ts.toDate();
    } else if (typeof ts === 'number') {
      dateObj = new Date(ts);
    } else {
      return 'Just now';
    }
    
    const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = dateObj.getDate().toString().padStart(2, '0');
    const m = months[dateObj.getMonth()];
    const y = dateObj.getFullYear();
    const dateStr = `${d}${m}${y}`;
    
    return `${dateStr} ${timeStr}`;
  };

  const isSessionOnline = (session: SessionData): boolean => {
    if (!session.isOnline || !session.lastPingAt) return false;
    const lastPingMs = typeof session.lastPingAt.toMillis === 'function'
      ? session.lastPingAt.toMillis()
      : new Date(session.lastPingAt).getTime();
    const ageMs = Date.now() - lastPingMs;
    return Number.isFinite(lastPingMs) && ageMs >= -60000 && ageMs < 120000;
  };

  // Filtered and sorted session list
  const filteredSessions = sessions.filter((sess) => {
    const matchesSearch =
      (sess.userEmail || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sess.userId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sess.ip || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sess.sessionId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sess.userAgent || '').toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'online') return isSessionOnline(sess);
    if (statusFilter === 'authenticated') return Boolean(sess.userId || sess.userEmail);
    if (statusFilter === 'mobile') return sess.deviceType === 'Mobile';

    return true;
  }).sort((a, b) => {
    let cmp = 0;
    if (sessionSort.key === 'status') {
      const onlineA = isSessionOnline(a);
      const onlineB = isSessionOnline(b);
      cmp = (onlineA === onlineB) ? 0 : (onlineA ? 1 : -1);
    } else if (sessionSort.key === 'userEmail') {
      const emailA = a.userEmail || a.userId || '';
      const emailB = b.userEmail || b.userId || '';
      cmp = emailA.localeCompare(emailB);
    } else if (sessionSort.key === 'ip') {
      const ipA = a.ip || '';
      const ipB = b.ip || '';
      cmp = ipA.localeCompare(ipB);
    } else if (sessionSort.key === 'deviceType') {
      const devA = a.deviceType || '';
      const devB = b.deviceType || '';
      cmp = devA.localeCompare(devB);
    } else if (sessionSort.key === 'duration') {
      cmp = (a.durationSeconds || 0) - (b.durationSeconds || 0);
    } else if (sessionSort.key === 'lastActive') {
      const timeA = a.lastPingAt?.toMillis ? a.lastPingAt.toMillis() : 0;
      const timeB = b.lastPingAt?.toMillis ? b.lastPingAt.toMillis() : 0;
      cmp = timeA - timeB;
    }
    return sessionSort.direction === 'asc' ? cmp : -cmp;
  });

  const handleSort = (key: SessionSortKey) => {
    setSessionSort(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const renderSortIndicator = (key: SessionSortKey) => {
    if (sessionSort.key !== key) return null;
    return <span className="ml-1">{sessionSort.direction === 'asc' ? '↑' : '↓'}</span>;
  };

  // Calculate high level metrics
  const now = Date.now();
  const onlineCount = sessions.filter(isSessionOnline).length;
  const uniqueIps = new Set(sessions.map(s => s.ip).filter(Boolean)).size;
  const totalDuration = sessions.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0);
  const avgDurationSeconds = sessions.length > 0 ? Math.round(totalDuration / sessions.length) : 0;

  // Actions
  const handleDeleteSession = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'user_sessions', id));
      setDeleteConfirmId(null);
      if (selectedSession?.id === id) setSelectedSession(null);
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const handleClearInactiveSessions = async () => {
    if (!window.confirm('Are you sure you want to delete all offline user sessions from Firestore?')) return;
    try {
      const offline = sessions.filter(s => !isSessionOnline(s));
      for (const s of offline) {
        await deleteDoc(doc(db, 'user_sessions', s.id));
      }
    } catch (err) {
      console.error('Failed clearing offline sessions:', err);
    }
  };

  const handleExportCSV = () => {
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['SessionID', 'User ID / Email', 'IP (legacy)', 'Device', 'IsOnline', 'DurationSec', 'Lat (legacy)', 'Lon (legacy)', 'ActiveTab'];
    const rows = sessions.map(s => [
      escapeCsv(s.sessionId),
      escapeCsv(s.userEmail || s.userId || 'Anonymous'),
      escapeCsv(s.ip || ''),
      escapeCsv(s.deviceType || 'Desktop'),
      escapeCsv(isSessionOnline(s) ? 'Yes' : 'No'),
      escapeCsv(s.durationSeconds || 0),
      escapeCsv(typeof s.lat === 'number' ? s.lat : ''),
      escapeCsv(typeof s.lon === 'number' ? s.lon : ''),
      escapeCsv(s.activeTab || 'almanac')
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.map(escapeCsv).join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `helm_sessions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportToGoogleSheets = async () => {
    const confirmed = window.confirm(`Are you sure you want to export ${filteredSessions.length} sessions to a new Google Sheet?`);
    if (!confirmed) return;

    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.addScope('https://www.googleapis.com/auth/spreadsheets');
      
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;

      if (!token) throw new Error("Failed to get Google access token");

      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          properties: {
            title: `Helm Almanac - Sessions Export ${new Date().toLocaleDateString()}`
          }
        })
      });
      
      if (!createRes.ok) throw new Error("Failed to create spreadsheet");
      const spreadsheet = await createRes.json();
      
      const values = [
        ['Status', 'User / ID', 'IP (legacy)', 'Device', 'Duration', 'Last Active'],
        ...filteredSessions.map(sess => [
          isSessionOnline(sess) ? 'Online' : 'Offline',
          sess.userEmail || sess.userId || 'Anonymous',
          sess.ip || 'Unknown',
          sess.deviceType || 'Unknown',
          formatDuration(sess.durationSeconds),
          formatTime(sess.lastPingAt)
        ])
      ];

      const updateRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheet.spreadsheetId}/values/Sheet1!A1:F${values.length}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ values })
      });

      if (!updateRes.ok) throw new Error("Failed to update spreadsheet data");

      alert(`Successfully exported data to Google Sheets!`);
      window.open(spreadsheet.spreadsheetUrl, '_blank');
    } catch (error) {
      console.error("Export failed:", error);
      alert("Export to Google Sheets failed. See console for details.");
    }
  };

  const handleUpdateFeedbackStatus = async (id: string, newStatus: 'new' | 'reviewed' | 'resolved') => {
    try {
      await updateDoc(doc(db, 'feedback', id), { status: newStatus });
    } catch (err) {
      console.error('Failed to update feedback status:', err);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback message?')) return;
    try {
      await deleteDoc(doc(db, 'feedback', id));
    } catch (err) {
      console.error('Failed to delete feedback:', err);
    }
  };

  const handleExportFeedbackCSV = () => {
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['FeedbackID', 'User', 'Email', 'Category', 'Subject', 'Message', 'Status', 'CreatedAt', 'Context'];
    const rows = feedbackList.map(f => [
      escapeCsv(f.id),
      escapeCsv(f.userName || 'N/A'),
      escapeCsv(f.userEmail || 'N/A'),
      escapeCsv(f.category),
      escapeCsv(f.subject),
      escapeCsv(f.message),
      escapeCsv(f.status),
      escapeCsv(f.createdAt?.toDate ? f.createdAt.toDate().toISOString() : 'N/A'),
      escapeCsv(f.observerContext ? `${f.observerContext.formattedLat || f.observerContext.lat}, ${f.observerContext.formattedLon || f.observerContext.lon}` : 'None')
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.map(escapeCsv).join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `helm_feedback_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportFeedbackToGoogleSheets = async () => {
    const confirmed = window.confirm(`Are you sure you want to export ${feedbackList.length} feedback messages to a new Google Sheet?`);
    if (!confirmed) return;

    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.addScope('https://www.googleapis.com/auth/spreadsheets');
      
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;

      if (!token) throw new Error("Failed to get Google access token");

      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          properties: {
            title: `Helm Almanac - Feedback Export ${new Date().toLocaleDateString()}`
          }
        })
      });
      
      if (!createRes.ok) throw new Error("Failed to create spreadsheet");
      const spreadsheet = await createRes.json();
      
      const values = [
        ['ID', 'User', 'Email', 'Category', 'Subject', 'Message', 'Status', 'Created At', 'Context'],
        ...feedbackList.map(f => [
          f.id,
          f.userName || 'N/A',
          f.userEmail || 'N/A',
          f.category,
          f.subject,
          f.message,
          f.status,
          f.createdAt?.toDate ? f.createdAt.toDate().toISOString() : 'N/A',
          f.observerContext ? `${f.observerContext.formattedLat || f.observerContext.lat}, ${f.observerContext.formattedLon || f.observerContext.lon}` : 'None'
        ])
      ];

      const updateRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheet.spreadsheetId}/values/Sheet1!A1:I${values.length}?valueInputOption=USER_ENTERED`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ values })
      });

      if (!updateRes.ok) throw new Error("Failed to update spreadsheet data");

      alert(`Successfully exported feedback to Google Sheets!`);
      window.open(spreadsheet.spreadsheetUrl, '_blank');
    } catch (error) {
      console.error("Export failed:", error);
      alert("Export to Google Sheets failed. See console for details.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="p-5 sm:p-6 rounded-2xl border border-[var(--brass)]/30 bg-[var(--paper)] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--brass)]/15 text-[var(--brass)]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif font-bold text-xl text-[var(--ink)]">
                  Admin Dashboard & Telemetry
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded bg-[var(--brass)]/15 text-[var(--brass)] border border-[var(--brass)]/30">
                  Live System
                </span>
              </div>
              <p className="text-xs text-[var(--ink-soft)] font-sans">
                Real-time active users, duration tracking, IP monitoring, and accuracy benchmarks.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAdminSubTab('sessions')}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                adminSubTab === 'sessions'
                  ? 'border-[var(--brass)] bg-[var(--brass)] text-[var(--bg-dark)] font-semibold shadow-sm'
                  : 'border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>User Sessions ({sessions.length})</span>
            </button>

            <button
              onClick={() => setAdminSubTab('benchmarks')}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                adminSubTab === 'benchmarks'
                  ? 'border-[var(--brass)] bg-[var(--brass)] text-[var(--bg-dark)] font-semibold shadow-sm'
                  : 'border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)]'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Accuracy Benchmark</span>
            </button>

            <button
              onClick={() => setAdminSubTab('system')}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                adminSubTab === 'system'
                  ? 'border-[var(--brass)] bg-[var(--brass)] text-[var(--bg-dark)] font-semibold shadow-sm'
                  : 'border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>System Health</span>
            </button>

            <button
              onClick={() => setAdminSubTab('feedback')}
              className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                adminSubTab === 'feedback'
                  ? 'border-[var(--brass)] bg-[var(--brass)] text-[var(--bg-dark)] font-semibold shadow-sm'
                  : 'border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink-soft)]'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Feedback Log ({feedbackList.length})</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--ink-soft)]">
              <span>Online Users</span>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            </div>
            <div className="text-xl font-mono font-bold text-[var(--ink)]">
              {onlineCount} <span className="text-xs font-normal text-[var(--ink-soft)]">active</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--ink-soft)]">
              <span>Total Sessions</span>
              <Users className="w-3.5 h-3.5 text-[var(--brass)]" />
            </div>
            <div className="text-xl font-mono font-bold text-[var(--ink)]">
              {sessions.length} <span className="text-xs font-normal text-[var(--ink-soft)]">tracked</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--ink-soft)]">
              <span>Avg Session Duration</span>
              <Clock className="w-3.5 h-3.5 text-[var(--brass)]" />
            </div>
            <div className="text-xl font-mono font-bold text-[var(--ink)]">
              {formatDuration(avgDurationSeconds)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--ink-soft)]">
              <span>Total Site Visits</span>
              <Globe className="w-3.5 h-3.5 text-[var(--brass)]" />
            </div>
            <div className="text-xl font-mono font-bold text-[var(--ink)]">
              {totalVisits !== null ? totalVisits : '...'}
            </div>
          </div>
        </div>
      </div>

      {/* SUB TAB 1: USER SESSIONS MANAGEMENT */}
      {adminSubTab === 'sessions' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-soft)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by Email, IP address, Device, or Session ID..."
                className="w-full pl-9 pr-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink)] focus:outline-none focus:border-[var(--brass)]"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border cursor-pointer transition-all ${
                  statusFilter === 'all'
                    ? 'border-[var(--brass)] bg-[var(--brass)]/15 text-[var(--brass)] font-semibold'
                    : 'border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                All ({sessions.length})
              </button>
              <button
                onClick={() => setStatusFilter('online')}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border cursor-pointer transition-all flex items-center gap-1 ${
                  statusFilter === 'online'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 font-semibold'
                    : 'border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>Online ({onlineCount})</span>
              </button>
              <button
                onClick={() => setStatusFilter('authenticated')}
                className={`px-2.5 py-1 text-xs font-mono rounded-md border cursor-pointer transition-all ${
                  statusFilter === 'authenticated'
                    ? 'border-[var(--brass)] bg-[var(--brass)]/15 text-[var(--brass)] font-semibold'
                    : 'border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                Authenticated
              </button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportToGoogleSheets}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer flex items-center gap-1.5 transition-all"
                title="Export sessions to Google Sheets"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">To Sheets</span>
              </button>
              <button
                onClick={handleExportCSV}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer flex items-center gap-1.5 transition-all"
                title="Export sessions to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
              <button
                onClick={handleClearInactiveSessions}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 cursor-pointer flex items-center gap-1.5 transition-all"
                title="Delete offline sessions"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear Offline</span>
              </button>
            </div>
          </div>

          {/* Sessions Table */}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--paper-dim)] text-[11px] font-mono text-[var(--ink-soft)] uppercase tracking-wider">
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('status')}>
                      Status {renderSortIndicator('status')}
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('userEmail')}>
                      User / Email {renderSortIndicator('userEmail')}
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('ip')}>
                      IP (legacy) {renderSortIndicator('ip')}
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('deviceType')}>
                      Device / Tab {renderSortIndicator('deviceType')}
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors">
                      Observer Location
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('duration')}>
                      Duration Used {renderSortIndicator('duration')}
                    </th>
                    <th className="p-3 font-medium cursor-pointer hover:bg-[var(--line)] transition-colors" onClick={() => handleSort('lastActive')}>
                      Last Active {renderSortIndicator('lastActive')}
                    </th>
                    <th className="p-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-xs font-sans">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[var(--ink-soft)] font-mono">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[var(--brass)]" />
                        Loading user sessions from Firestore...
                      </td>
                    </tr>
                  ) : filteredSessions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[var(--ink-soft)] font-mono">
                        No sessions found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredSessions.map((sess) => (
                      <tr key={sess.id} className="hover:bg-[var(--paper-dim)]/50 transition-colors">
                        {/* Status */}
                        <td className="p-3">
                          {isSessionOnline(sess) ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              Online
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono text-[var(--ink-soft)] bg-[var(--paper-dim)] border border-[var(--line)]">
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                              Offline
                            </span>
                          )}
                        </td>

                        {/* User / Email */}
                        <td className="p-3 font-mono">
                          <div className="font-semibold text-[var(--ink)]">
                            {sess.userEmail || sess.userId || 'Anonymous Visitor'}
                          </div>
                          <div className="text-[10px] text-[var(--ink-soft)] truncate max-w-[140px]" title={sess.sessionId}>
                            ID: {sess.sessionId}
                          </div>
                        </td>

                        {/* Legacy IP field */}
                        <td className="p-3 font-mono">
                          <span className="px-1.5 py-0.5 rounded bg-[var(--paper-dim)] border border-[var(--line)] text-[var(--ink)]">
                            {sess.ip || 'Not collected'}
                          </span>
                        </td>

                        {/* Device / Active Tab */}
                        <td className="p-3">
                          <div className="flex items-center gap-1.5 text-[var(--ink)] font-medium">
                            {sess.deviceType === 'Mobile' ? (
                              <Smartphone className="w-3.5 h-3.5 text-[var(--brass)]" />
                            ) : (
                              <Monitor className="w-3.5 h-3.5 text-[var(--brass)]" />
                            )}
                            <span>{sess.deviceType || 'Desktop'}</span>
                          </div>
                          <div className="text-[10px] font-mono text-[var(--brass)] capitalize">
                            Tab: {sess.activeTab || 'almanac'}
                          </div>
                        </td>

                        {/* Observer Location */}
                        <td className="p-3 font-mono text-[11px] text-[var(--ink-soft)]">
                          {typeof sess.lat === 'number' && typeof sess.lon === 'number' ? (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[var(--brass)]" />
                              <span>{sess.lat.toFixed(2)}°, {sess.lon.toFixed(2)}°</span>
                            </div>
                          ) : (
                            <span>N/A</span>
                          )}
                        </td>

                        {/* Duration Used */}
                        <td className="p-3 font-mono font-bold text-[var(--brass)]">
                          {formatDuration(sess.durationSeconds)}
                        </td>

                        {/* Last Active */}
                        <td className="p-3 font-mono text-[11px] text-[var(--ink-soft)]">
                          {formatTime(sess.lastPingAt)}
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setSelectedSession(sess)}
                              className="p-1.5 rounded hover:bg-[var(--brass)]/15 text-[var(--ink-soft)] hover:text-[var(--brass)] cursor-pointer transition-all"
                              title="Inspect session details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteSession(sess.id)}
                              className="p-1.5 rounded hover:bg-red-500/15 text-[var(--ink-soft)] hover:text-red-500 cursor-pointer transition-all"
                              title="Delete session record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 2: ACCURACY BENCHMARKS */}
      {adminSubTab === 'benchmarks' && (
        <AccuracyTab observer={observer} onChangeObserver={onChangeObserver} />
      )}

      {/* SUB TAB 3: SYSTEM HEALTH & TELEMETRY */}
      {adminSubTab === 'system' && (
        <div className="p-6 rounded-2xl border border-[var(--line)] bg-[var(--paper)] space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--line)]">
            <div>
              <h3 className="font-serif font-bold text-lg text-[var(--ink)]">
                System Infrastructure & Diagnostics
              </h3>
              <p className="text-xs text-[var(--ink-soft)] font-sans">
                Core computational engines, database status, and system specs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span className="text-xs font-mono font-semibold text-emerald-600">Operational</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-3">
              <h4 className="text-xs font-mono font-bold text-[var(--brass)] uppercase tracking-wider">
                Astronomical Engine
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Library:</span>
                  <span className="font-mono font-semibold text-[var(--ink)]">Astronomy Engine</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Version:</span>
                  <span className="font-mono text-[var(--brass)] font-semibold">v2.1.19</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Epoch Support:</span>
                  <span className="font-mono text-[var(--ink)]">J2000.0 & Modern</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[var(--ink-soft)]">Precision target:</span>
                  <span className="font-mono text-emerald-600 font-semibold">Sub-Arcminute (&lt; 0.1′)</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--line)] bg-[var(--paper-dim)] space-y-3">
              <h4 className="text-xs font-mono font-bold text-[var(--brass)] uppercase tracking-wider">
                Database & Backend Services
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Database Provider:</span>
                  <span className="font-mono font-semibold text-[var(--ink)]">Firebase Firestore</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Database Status:</span>
                  <span className="font-mono font-semibold text-emerald-600 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    Connected
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--ink-soft)]">Authenticated Admin:</span>
                  <span className="font-mono text-[var(--brass)] font-semibold">
                    {userEmail || 'Administrator'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[var(--ink-soft)]">Deployment Architecture:</span>
                  <span className="font-mono text-[var(--ink)]">Static SPA (Vercel) / Client Direct</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 4: FEEDBACK & ADVICE LOG */}
      {adminSubTab === 'feedback' && (
        <div className="p-6 rounded-2xl border border-[var(--line)] bg-[var(--paper)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
            <div>
              <h3 className="font-serif font-bold text-lg text-[var(--ink)]">
                Feedback, Questions & Advice Log
              </h3>
              <p className="text-xs text-[var(--ink-soft)] font-sans">
                Review questions, suggestions, PR requests, and calculation advice submitted by users.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportFeedbackToGoogleSheets}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer flex items-center gap-1.5 transition-all"
                title="Export feedback to Google Sheets"
              >
                <Database className="w-3.5 h-3.5 text-[var(--brass)]" />
                <span>To Sheets</span>
              </button>
              <button
                onClick={handleExportFeedbackCSV}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer flex items-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-[var(--brass)]" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[var(--paper-dim)] border border-[var(--line)] rounded-xl text-xs font-mono">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-[var(--ink-soft)]">
                <Filter className="w-3.5 h-3.5 text-[var(--brass)]" />
                <span>Category:</span>
              </div>
              <select
                value={feedbackFilterCategory}
                onChange={(e) => setFeedbackFilterCategory(e.target.value)}
                className="px-2.5 py-1 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="all">All Categories ({feedbackList.length})</option>
                <option value="question">Questions</option>
                <option value="feature">Feature Suggestions</option>
                <option value="accuracy">Math & Nav Advice</option>
                <option value="contribution">Pull Requests / Code</option>
                <option value="general">General Feedback</option>
              </select>

              <div className="flex items-center gap-1.5 text-[var(--ink-soft)] ml-2">
                <span>Status:</span>
              </div>
              <select
                value={feedbackFilterStatus}
                onChange={(e) => setFeedbackFilterStatus(e.target.value)}
                className="px-2.5 py-1 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] outline-none focus:border-[var(--brass)]"
              >
                <option value="all">All Statuses</option>
                <option value="new">New Only</option>
                <option value="reviewed">Reviewed Only</option>
                <option value="resolved">Resolved Only</option>
              </select>
            </div>

            <div className="text-[11px] text-[var(--ink-soft)]">
              Showing {feedbackList.filter(f => 
                (feedbackFilterCategory === 'all' || f.category === feedbackFilterCategory) &&
                (feedbackFilterStatus === 'all' || f.status === feedbackFilterStatus)
              ).length} messages
            </div>
          </div>

          {/* Feedback Cards List */}
          <div className="space-y-3">
            {feedbackList
              .filter(f => 
                (feedbackFilterCategory === 'all' || f.category === feedbackFilterCategory) &&
                (feedbackFilterStatus === 'all' || f.status === feedbackFilterStatus)
              )
              .length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[var(--line)] rounded-xl text-xs font-mono text-[var(--ink-soft)]">
                  No feedback messages found matching the selected filters.
                </div>
              ) : (
                feedbackList
                  .filter(f => 
                    (feedbackFilterCategory === 'all' || f.category === feedbackFilterCategory) &&
                    (feedbackFilterStatus === 'all' || f.status === feedbackFilterStatus)
                  )
                  .map((item) => (
                    <div 
                      key={item.id}
                      className="p-4 rounded-xl border border-[var(--line)] bg-[var(--card)] space-y-3 transition-all hover:border-[var(--brass)]/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--line)]/60">
                        <div className="flex items-center gap-2">
                          {item.userPhoto ? (
                            <img src={item.userPhoto} alt={item.userName || ''} className="w-6 h-6 rounded-full border border-[var(--brass)]" />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-[var(--brass)]/20 text-[var(--brass)] flex items-center justify-center text-xs font-bold font-mono">
                              {(item.userName || item.userEmail || 'U')[0].toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="font-semibold text-xs text-[var(--ink)]">{item.userName || 'Anonymous User'}</span>
                            <span className="text-[11px] text-[var(--ink-soft)] font-mono ml-2">&lt;{item.userEmail || 'N/A'}&gt;</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 font-mono text-[10px]">
                          {/* Category Badge */}
                          <span className="px-2 py-0.5 rounded border border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink-soft)] uppercase font-semibold">
                            {item.category}
                          </span>

                          {/* Status Badge Dropdown */}
                          <select
                            value={item.status}
                            onChange={(e) => handleUpdateFeedbackStatus(item.id, e.target.value as any)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer border outline-none ${
                              item.status === 'new'
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                                : item.status === 'reviewed'
                                ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400'
                                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            <option value="new">NEW</option>
                            <option value="reviewed">REVIEWED</option>
                            <option value="resolved">RESOLVED</option>
                          </select>

                          {/* Delete Button */}
                          <button
                            onClick={() => handleDeleteFeedback(item.id)}
                            className="p-1 text-red-400 hover:text-red-600 cursor-pointer"
                            title="Delete Feedback"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Subject & Message Body */}
                      <div className="space-y-1.5">
                        <h4 className="font-semibold text-sm text-[var(--ink)] font-serif">{item.subject}</h4>
                        <p className="text-xs text-[var(--ink-soft)] leading-relaxed whitespace-pre-wrap font-sans bg-[var(--paper-dim)]/50 p-3 rounded-lg border border-[var(--line)]/40">
                          {item.message}
                        </p>
                      </div>

                      {/* Observer Context & Timestamp Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] font-mono text-[var(--ink-soft)]">
                        <div>
                          {item.observerContext ? (
                            <span className="inline-flex items-center gap-1 text-[var(--brass)] bg-[var(--brass)]/10 px-2 py-0.5 rounded border border-[var(--brass)]/20">
                              <MapPin className="w-3 h-3" />
                              Position Context: {item.observerContext.formattedLat || `${item.observerContext.lat}°`}, {item.observerContext.formattedLon || `${item.observerContext.lon}°`} @ {item.observerContext.date} {item.observerContext.time}
                            </span>
                          ) : (
                            <span className="opacity-60">No location attached</span>
                          )}
                        </div>

                        <span>
                          Submitted: {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : 'Recently'}
                        </span>
                      </div>
                    </div>
                  ))
              )}
          </div>
        </div>
      )}

      {/* Session Details Modal */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg p-6 rounded-2xl border border-[var(--brass)] bg-[var(--paper)] shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[var(--brass)]" />
                <h3 className="font-serif font-bold text-base text-[var(--ink)]">
                  Session Inspection Details
                </h3>
              </div>
              <button
                onClick={() => setSelectedSession(null)}
                className="p-1 rounded hover:bg-[var(--paper-dim)] text-[var(--ink-soft)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)] space-y-1">
                <div className="text-[var(--ink-soft)]">Session Identifier:</div>
                <div className="text-[var(--brass)] font-bold break-all">{selectedSession.sessionId}</div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)]">
                  <div className="text-[var(--ink-soft)]">User ID / Email:</div>
                  <div className="text-[var(--ink)] font-semibold">{selectedSession.userEmail || selectedSession.userId || 'Anonymous'}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)]">
                  <div className="text-[var(--ink-soft)]">IP (legacy):</div>
                  <div className="text-[var(--ink)] font-semibold">{selectedSession.ip || 'Not collected'}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)]">
                  <div className="text-[var(--ink-soft)]">Device Type:</div>
                  <div className="text-[var(--ink)] font-semibold">{selectedSession.deviceType || 'Desktop'}</div>
                </div>
                <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)]">
                  <div className="text-[var(--ink-soft)]">Duration Active:</div>
                  <div className="text-[var(--brass)] font-bold">{formatDuration(selectedSession.durationSeconds)}</div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)] space-y-1">
                <div className="text-[var(--ink-soft)]">User Agent:</div>
                <div className="text-[var(--ink)] text-[10px] break-all leading-normal">{selectedSession.userAgent || 'N/A'}</div>
              </div>

              <div className="p-3 rounded-lg bg-[var(--paper-dim)] border border-[var(--line)] flex justify-between items-center">
                <span className="text-[var(--ink-soft)]">Observer Assumed Position:</span>
                <span className="text-[var(--brass)] font-semibold">
                  {typeof selectedSession.lat === 'number' && typeof selectedSession.lon === 'number' ? `${selectedSession.lat.toFixed(2)}°, ${selectedSession.lon.toFixed(2)}°` : 'Not collected'}
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setSelectedSession(null)}
                className="px-4 py-2 text-xs font-mono rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] hover:border-[var(--brass)] text-[var(--ink)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
