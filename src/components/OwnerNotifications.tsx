'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  RefreshCw,
  Search,
  Scissors,
  Package,
  CreditCard,
  Trash2,
  Edit3,
  Plus,
  X,
  Volume2,
  VolumeX,
  AlertTriangle,
  Megaphone,
} from 'lucide-react';
import { OwnerBroadcastPanel } from '@/components/BroadcastNotices';

export interface NotificationLogEntry {
  id: string;
  timestamp: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  label: string;
  details: string;
}

const LAST_SEEN_KEY = 'jobwork_erp_notif_last_seen';
const SOUND_KEY = 'jobwork_erp_notif_sound';

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Browser autoplay policies may block sound before first gesture
  }
}

function formatTimeAgo(ts: string): string {
  const ms = Date.now() - new Date(ts).getTime();
  if (Number.isNaN(ms) || ms < 0) return 'Just now';
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

function getActionMeta(entry: NotificationLogEntry) {
  const a = String(entry.action || '').toUpperCase();
  const r = String(entry.actor_role || '').toLowerCase();
  if (r === 'cutting_master') {
    return { label: 'Cutting Master', bg: '#eef2ff', color: '#4338ca', icon: Scissors };
  }
  if (r === 'warehouse' || a === 'RECEIVE') {
    return { label: a === 'RECEIVE' ? 'Received' : 'Warehouse', bg: '#ecfdf5', color: '#047857', icon: Package };
  }
  if (a === 'PAYMENT') {
    return { label: 'Payment', bg: '#fef3c7', color: '#b45309', icon: CreditCard };
  }
  if (a === 'DELETE' || a === 'PERMANENT_DELETE' || a === 'EMPTY_TRASH') {
    return { label: 'Deleted', bg: '#fef2f2', color: '#b91c1c', icon: Trash2 };
  }
  if (a === 'EDIT' || a === 'RESTORE') {
    return { label: a === 'RESTORE' ? 'Restored' : 'Updated', bg: '#f1f5f9', color: '#334155', icon: Edit3 };
  }
  return { label: a || 'Activity', bg: '#eef2ff', color: '#4f46e5', icon: Plus };
}

export function useOwnerNotifications(enabled: boolean) {
  const [logs, setLogs] = useState<NotificationLogEntry[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [lastSeenTs, setLastSeenTs] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [popupAlert, setPopupAlert] = useState<NotificationLogEntry | null>(null);
  const [loading, setLoading] = useState(false);

  const knownIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundEnabledRef = useRef(true);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    try {
      const savedSeen = Number(localStorage.getItem(LAST_SEEN_KEY) || '0');
      if (!Number.isNaN(savedSeen)) setLastSeenTs(savedSeen);
      const savedSound = localStorage.getItem(SOUND_KEY);
      if (savedSound === 'false') setSoundEnabled(false);
    } catch {}
  }, [enabled]);

  const fetchNotifications = async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [auditRes, appRes] = await Promise.all([
        fetch('/api/production/audit', { cache: 'no-store' }),
        fetch('/api/production/approvals', { cache: 'no-store' }),
      ]);
      if (auditRes.ok) {
        const json = await auditRes.json();
        if (json.success && Array.isArray(json.logs)) {
          const nextLogs: NotificationLogEntry[] = json.logs.slice(0, 200);

          if (initializedRef.current) {
            const newEntries = nextLogs.filter((l) => !knownIdsRef.current.has(l.id));
            if (newEntries.length > 0) {
              const latest = newEntries[0];
              setPopupAlert(latest);
              if (soundEnabledRef.current) {
                playAlertChime();
              }
              if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
              popupTimerRef.current = setTimeout(() => setPopupAlert(null), 7000);
            }
          } else {
            initializedRef.current = true;
          }

          knownIdsRef.current = new Set(nextLogs.map((l) => l.id));
          setLogs(nextLogs);
        }
      }
      if (appRes.ok) {
        const appJson = await appRes.json();
        if (appJson.success) {
          setPendingApprovals(Number(appJson.totalPending) || 0);
        }
      }
    } catch {
      // silent retry on next poll
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!enabled) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => {
      clearInterval(interval);
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, [enabled]);

  const unreadCount = useMemo(() => {
    if (!lastSeenTs) return Math.min(logs.length, 99);
    return logs.filter((l) => {
      const t = new Date(l.timestamp).getTime();
      return !Number.isNaN(t) && t > lastSeenTs;
    }).length;
  }, [logs, lastSeenTs]);

  const markAllRead = () => {
    const latestMs =
      logs.length > 0
        ? Math.max(Date.now(), new Date(logs[0].timestamp).getTime() || Date.now())
        : Date.now();
    setLastSeenTs(latestMs);
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(latestMs));
    } catch {}
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_KEY, String(next));
      } catch {}
      if (next) playAlertChime();
      return next;
    });
  };

  const isUnread = (entry: NotificationLogEntry) => {
    if (!lastSeenTs) return true;
    const t = new Date(entry.timestamp).getTime();
    return !Number.isNaN(t) && t > lastSeenTs;
  };

  return {
    logs,
    pendingApprovals,
    unreadCount,
    soundEnabled,
    popupAlert,
    loading,
    dismissPopup: () => setPopupAlert(null),
    markAllRead,
    toggleSound,
    isUnread,
    refresh: fetchNotifications,
  };
}

export function NotificationBell({
  logs,
  pendingApprovals,
  unreadCount,
  soundEnabled,
  isUnread,
  onMarkAllRead,
  onToggleSound,
  onOpenAll,
  onOpenApprovals,
}: {
  logs: NotificationLogEntry[];
  pendingApprovals: number;
  unreadCount: number;
  soundEnabled: boolean;
  isUnread: (e: NotificationLogEntry) => boolean;
  onMarkAllRead: () => void;
  onToggleSound: () => void;
  onOpenAll: () => void;
  onOpenApprovals: () => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const totalBadge = unreadCount + pendingApprovals;

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl border text-slate-700 hover:bg-slate-50 transition"
        style={{ borderColor: totalBadge > 0 ? '#fecaca' : '#e5e7eb', background: totalBadge > 0 ? '#fef2f2' : '#fff' }}
        title="Notifications & Activity Alerts"
        aria-label="Notifications"
      >
        <Bell className={`w-4 h-4 ${totalBadge > 0 ? 'text-rose-600' : 'text-slate-600'}`} />
        {totalBadge > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow">
            {totalBadge > 99 ? '99+' : totalBadge}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-full sm:mt-2 sm:w-96 rounded-2xl border bg-white shadow-2xl overflow-hidden z-[250]"
          style={{ borderColor: '#e5e7eb' }}
        >
          <div className="px-4 py-3 border-b flex items-center justify-between bg-slate-950 text-white" style={{ borderColor: '#1e293b' }}>
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-black">Live Alerts ({unreadCount} unread)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSound}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                title={soundEnabled ? 'Mute alert sound' : 'Unmute alert sound'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-rose-400" />}
              </button>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center gap-1"
              >
                <CheckCheck className="w-3 h-3" /> Read All
              </button>
            </div>
          </div>

          {pendingApprovals > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenApprovals();
              }}
              className="w-full px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-900 hover:bg-amber-100 transition"
            >
              <span className="font-bold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {pendingApprovals} item(s) waiting in Approval Queue
              </span>
              <span className="font-black text-amber-700">Open →</span>
            </button>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {logs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No activity notifications yet.
              </div>
            ) : (
              logs.slice(0, 8).map((entry) => {
                const meta = getActionMeta(entry);
                const Icon = meta.icon;
                const unread = isUnread(entry);
                return (
                  <div
                    key={entry.id}
                    className={`px-4 py-3 flex items-start gap-2.5 text-xs ${unread ? 'bg-indigo-50/40' : 'bg-white'}`}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 truncate">
                          {entry.actor_name}{' '}
                          <span className="text-[10px] font-semibold text-slate-400">
                            ({entry.actor_role})
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">
                          {formatTimeAgo(entry.timestamp)}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-700 truncate mt-0.5">{entry.label}</div>
                      {entry.details && (
                        <div className="text-[11px] text-slate-500 truncate">{entry.details}</div>
                      )}
                    </div>
                    {unread && <span className="w-2 h-2 rounded-full bg-indigo-600 mt-1.5 flex-shrink-0" />}
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenAll();
            }}
            className="w-full py-2.5 text-center text-xs font-bold text-indigo-700 bg-slate-50 hover:bg-indigo-50 border-t transition"
            style={{ borderColor: '#e5e7eb' }}
          >
            View All Notifications →
          </button>
        </div>
      )}
    </div>
  );
}

export function LiveAlertPopup({
  entry,
  onDismiss,
  onOpenNotifications,
}: {
  entry: NotificationLogEntry | null;
  onDismiss: () => void;
  onOpenNotifications: () => void;
}) {
  if (!entry) return null;
  const meta = getActionMeta(entry);
  const Icon = meta.icon;

  return (
    <div
      role="alert"
      className="fixed bottom-20 md:bottom-5 right-4 z-[350] max-w-sm w-[92vw] rounded-2xl border bg-slate-950 text-white shadow-2xl p-3.5 flex items-start gap-3 animate-fade-in"
      style={{ borderColor: '#334155' }}
    >
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: meta.bg, color: meta.color }}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-amber-300 text-[10px] uppercase tracking-wider">
            New Alert · {meta.label}
          </span>
          <button type="button" onClick={onDismiss} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="font-bold text-white mt-0.5 truncate">
          {entry.actor_name} · {entry.label}
        </div>
        {entry.details && (
          <div className="text-[11px] text-slate-300 truncate mt-0.5">{entry.details}</div>
        )}
        <button
          type="button"
          onClick={() => {
            onDismiss();
            onOpenNotifications();
          }}
          className="mt-2 text-[11px] font-bold text-indigo-300 hover:text-white"
        >
          Open Notifications →
        </button>
      </div>
    </div>
  );
}

export function NotificationsSection({
  logs,
  pendingApprovals,
  unreadCount,
  soundEnabled,
  loading,
  isUnread,
  onMarkAllRead,
  onToggleSound,
  onRefresh,
  onOpenApprovals,
  contractors = [],
  lots = [],
}: {
  logs: NotificationLogEntry[];
  pendingApprovals: number;
  unreadCount: number;
  soundEnabled: boolean;
  loading: boolean;
  isUnread: (e: NotificationLogEntry) => boolean;
  onMarkAllRead: () => void;
  onToggleSound: () => void;
  onRefresh: () => void;
  onOpenApprovals: () => void;
  contractors?: any[];
  lots?: any[];
}) {
  const [sectionTab, setSectionTab] = useState<'alerts' | 'broadcast'>('alerts');
  const [filter, setFilter] = useState<'all' | 'unread' | 'cutting_master' | 'warehouse' | 'payment' | 'delete'>('all');
  const [query, setQuery] = useState('');

  const pendingByContractor = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of lots || []) {
      if (l.deleted || l.approval_status === 'pending_approval' || l.approval_status === 'rejected') continue;
      const status = String(l.status || '').trim().toLowerCase();
      if (status === 'unassigned') continue;
      const c = String(l.contractor || '').trim().toLowerCase();
      if (!c || c === 'unassigned') continue;
      const given = Number(l.given_qty ?? l.pieces) || 0;
      const rec = Number(l.received_qty ?? 0) || 0;
      const rej = Number(l.rejection_qty ?? 0) || 0;
      const sh = Number(l.shortage_qty ?? 0) || 0;
      const pending = Math.max(0, given - (rec + rej + sh));
      if (pending > 0) map[c] = (map[c] || 0) + pending;
    }
    return map;
  }, [lots]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filter === 'unread' && !isUnread(entry)) return false;
      if (filter === 'cutting_master' && entry.actor_role !== 'cutting_master') return false;
      if (filter === 'warehouse' && entry.actor_role !== 'warehouse' && entry.action !== 'RECEIVE') return false;
      if (filter === 'payment' && entry.action !== 'PAYMENT') return false;
      if (filter === 'delete' && !['DELETE', 'PERMANENT_DELETE', 'EMPTY_TRASH'].includes(entry.action)) return false;
      if (!q) return true;
      return (
        String(entry.actor_name || '').toLowerCase().includes(q) ||
        String(entry.label || '').toLowerCase().includes(q) ||
        String(entry.details || '').toLowerCase().includes(q) ||
        String(entry.actor_role || '').toLowerCase().includes(q)
      );
    });
  }, [logs, filter, query, isUnread]);

  return (
    <div className="px-4 sm:px-6 pb-10 pt-4 space-y-4">
      {/* Sub-Tab Switch: Activity Alerts vs Broadcast Notice */}
      <div className="inline-flex rounded-2xl border bg-white p-1 gap-1" style={{ borderColor: '#e5e7eb' }}>
        <button
          type="button"
          onClick={() => setSectionTab('alerts')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
            sectionTab === 'alerts' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          Activity Alerts
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black leading-none">
              {unreadCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('broadcast')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
            sectionTab === 'broadcast' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          Broadcast Notice
        </button>
      </div>

      {sectionTab === 'broadcast' ? (
        <OwnerBroadcastPanel contractors={contractors} pendingByContractor={pendingByContractor} />
      ) : (
        <>
      {/* Header Controls */}
      <div className="rounded-2xl border bg-white p-4 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#e5e7eb' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900">
              Notifications &amp; Live Alerts ({unreadCount} unread)
            </div>
            <div className="text-xs text-slate-500">
              Auto-refreshes every 15 seconds for all Master, Warehouse, Manager &amp; Staff actions
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
              soundEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
            style={{ borderColor: '#e5e7eb' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Pending Approvals Callout */}
      {pendingApprovals > 0 && (
        <div className="rounded-2xl border bg-amber-50 border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{pendingApprovals} entry(s) are currently waiting in your Pending Approval Queue.</span>
          </div>
          <button
            type="button"
            onClick={onOpenApprovals}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            Review Approvals →
          </button>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { id: 'all', label: `All (${logs.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'cutting_master', label: 'Cutting Master' },
            { id: 'warehouse', label: 'Warehouse / Receive' },
            { id: 'payment', label: 'Payments' },
            { id: 'delete', label: 'Deletes' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search user, lot, payment…"
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border bg-white"
            style={{ borderColor: '#e5e7eb' }}
          />
        </div>
      </div>

      {/* Feed */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <BellOff className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-xs font-semibold text-slate-500">No matching notifications</div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((entry) => {
              const meta = getActionMeta(entry);
              const Icon = meta.icon;
              const unread = isUnread(entry);
              const formattedDate = new Date(entry.timestamp).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={entry.id}
                  className={`p-4 flex items-start gap-3 text-xs ${unread ? 'bg-indigo-50/40' : 'bg-white'}`}
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{entry.actor_name}</span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">
                        {entry.actor_role}
                      </span>
                      {unread && (
                        <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-black">
                          NEW
                        </span>
                      )}
                      <span className="ml-auto text-[10px] text-slate-400 whitespace-nowrap">
                        {formatTimeAgo(entry.timestamp)} · {formattedDate}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-800">{entry.label}</div>
                    {entry.details && (
                      <div className="text-[11px] text-slate-500">{entry.details}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
