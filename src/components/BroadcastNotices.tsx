'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Megaphone,
  Send,
  Trash2,
  CheckCircle2,
  Clock,
  Users,
  Pin,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  X,
  Eye,
  EyeOff,
  Bell,
} from 'lucide-react';

export interface BroadcastNoticeItem {
  id: string;
  title: string;
  message: string;
  audience: string;
  sticky: boolean;
  target_contractors?: { id?: string; name: string }[];
  created_at: string;
  created_by: string;
  seen_by?: { key: string; name: string; role: string; seen_at: string }[];
  acknowledged?: boolean;
}

const TEMPLATES = [
  {
    label: 'Maal jaldi jama karwao',
    title: 'Pending Maal Reminder',
    message: 'Please apna pending maal jaldi se jaldi shop/factory me jama karwao.',
    sticky: false,
    audience: 'pending_contractors',
  },
  {
    label: 'Aaj shop band hai',
    title: 'Shop Closed Today',
    message: 'Aaj shop/factory band rahegi. Delivery ya receiving kal hogi.',
    sticky: true,
    audience: 'all_team',
  },
  {
    label: 'Kal time pe aana',
    title: 'Urgent Schedule Update',
    message: 'Kal subah time se shop pe aa jana, urgent kaam hai.',
    sticky: false,
    audience: 'all_team',
  },
];

const AUDIENCE_LABELS: Record<string, string> = {
  all_contractors: 'All Contractors',
  pending_contractors: 'Pending Pcs Contractors',
  selected_contractors: 'Selected Contractors',
  cutting_masters: 'Cutting Masters',
  warehouse: 'Warehouse Staff',
  all_team: 'Everyone (Team & Contractors)',
};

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

function norm(s: unknown): string {
  return String(s || '').trim().toLowerCase();
}

export function OwnerBroadcastPanel({
  contractors = [],
  pendingByContractor = {},
}: {
  contractors?: any[];
  pendingByContractor?: Record<string, number>;
}) {
  const [notices, setNotices] = useState<BroadcastNoticeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [title, setTitle] = useState('Pending Maal Reminder');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<string>('all_contractors');
  const [sticky, setSticky] = useState(false);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const contractorOptions = useMemo(() => {
    return (contractors || [])
      .filter((c) => {
        const t = norm(c.type || c.role || 'contractor');
        return t !== 'cutting_master' && t !== 'master' && !c.deleted && c.name;
      })
      .map((c) => {
        const name = String(c.name).trim();
        const pending = pendingByContractor[norm(name)] || 0;
        return { id: c.id, name, pending };
      })
      .sort((a, b) => b.pending - a.pending || a.name.localeCompare(b.name));
  }, [contractors, pendingByContractor]);

  const pendingCount = useMemo(
    () => contractorOptions.filter((c) => c.pending > 0).length,
    [contractorOptions]
  );

  const loadNotices = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/production/notices', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setNotices(Array.isArray(data.notices) ? data.notices : []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotices();
  }, []);

  const applyTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    setTitle(tpl.title);
    setMessage(tpl.message);
    setSticky(tpl.sticky);
    setAudience(tpl.audience);
    setError('');
  };

  const toggleContractor = (name: string) => {
    setSelectedNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!message.trim()) {
      setError('Please enter a message to broadcast.');
      return;
    }
    if (audience === 'selected_contractors' && selectedNames.length === 0) {
      setError('Please select at least one contractor.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/production/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          title: title.trim() || 'Owner Notice',
          message: message.trim(),
          audience,
          sticky,
          selected_contractors: audience === 'selected_contractors' ? selectedNames : [],
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error || 'Could not send notice.');
      } else {
        setSuccessMsg('Notice broadcasted inside the app!');
        setMessage('');
        setSelectedNames([]);
        setSticky(false);
        await loadNotices();
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch {
      setError('Network error while sending notice.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/production/notices?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setNotices((prev) => prev.filter((n) => n.id !== id));
      }
    } catch {
      // silent
    }
  };

  return (
    <div className="space-y-4">
      {/* Compose Broadcast Card */}
      <form
        onSubmit={handleSend}
        className="rounded-2xl border bg-white p-4 sm:p-5 space-y-4"
        style={{ borderColor: '#e5e7eb' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">Send In-App Notice (1-Click)</div>
              <div className="text-[11px] text-slate-500">
                Appears as an instant popup & banner inside selected users&apos; app · ₹0 Free
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={loadNotices}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-600 hover:bg-slate-50"
            style={{ borderColor: '#e5e7eb' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Ready Templates */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Quick Templates
          </div>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100 transition-colors"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Audience Selector */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Send To
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all_contractors', label: `All Contractors (${contractorOptions.length})` },
              { id: 'pending_contractors', label: `Pending Pcs Only (${pendingCount})` },
              { id: 'selected_contractors', label: 'Pick Specific' },
              { id: 'cutting_masters', label: 'Cutting Masters' },
              { id: 'warehouse', label: 'Warehouse Staff' },
              { id: 'all_team', label: 'Everyone' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAudience(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                  audience === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Specific Contractor Picker */}
        {audience === 'selected_contractors' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
              <span>Select Contractors ({selectedNames.length} picked)</span>
              {selectedNames.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedNames([])}
                  className="text-indigo-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            {contractorOptions.length === 0 ? (
              <div className="text-xs text-slate-400">No contractors found.</div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                {contractorOptions.map((c) => {
                  const active = selectedNames.includes(c.name);
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggleContractor(c.name)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {c.name}
                      {c.pending > 0 ? ` (${c.pending} pcs)` : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Title & Message */}
        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Notice Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Pending Maal Reminder"
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-indigo-200"
              style={{ borderColor: '#e5e7eb' }}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Message
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="Write your notice here (e.g. Please apna pending maal jaldi jama karwao)..."
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none focus:ring-2 focus:ring-indigo-200 resize-none"
              style={{ borderColor: '#e5e7eb' }}
            />
          </div>
        </div>

        {/* Sticky Toggle + Send */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sticky}
              onChange={(e) => setSticky(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Pin className="w-3.5 h-3.5 text-amber-500" />
            Keep as Sticky Top Banner
          </label>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg,#4f46e5,#6366f1)' }}
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? 'Sending...' : 'Send Notice Now'}
          </button>
        </div>

        {error && (
          <div className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
            <CheckCircle2 className="w-4 h-4" />
            {successMsg}
          </div>
        )}
      </form>

      {/* Sent Notices History & Seen Status */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between" style={{ borderColor: '#e5e7eb' }}>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Users className="w-4 h-4 text-slate-500" />
            Sent Notices & Read Receipts ({notices.length})
          </div>
        </div>

        {notices.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No notices sent yet. Use the form above to broadcast to your team or contractors.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notices.map((n) => {
              const seen = Array.isArray(n.seen_by) ? n.seen_by : [];
              const targets = Array.isArray(n.target_contractors) ? n.target_contractors : [];
              const hasTargetCount = targets.length > 0;
              const seenNormSet = new Set(seen.map((s) => norm(s.name)));
              const notSeenTargets = targets.filter((t) => !seenNormSet.has(norm(t.name)));
              const isExpanded = expandedId === n.id;

              return (
                <div key={n.id} className="p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">{n.title}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                          {AUDIENCE_LABELS[n.audience] || n.audience}
                        </span>
                        {n.sticky && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            <Pin className="w-2.5 h-2.5" />
                            Sticky Banner
                          </span>
                        )}
                      </div>
                      <div className="text-slate-700 whitespace-pre-wrap">{n.message}</div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTimeAgo(n.created_at)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : n.id)}
                          className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Seen: {seen.length}
                          {hasTargetCount ? ` / ${targets.length}` : ''}
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      title="Delete / Remove Notice"
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-1 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Seen ({seen.length})
                        </div>
                        {seen.length === 0 ? (
                          <div className="text-[11px] text-slate-400">Nobody has acknowledged yet.</div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {seen.map((s) => (
                              <span
                                key={s.key}
                                className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold"
                              >
                                {s.name} · {formatTimeAgo(s.seen_at)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {hasTargetCount && (
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1">
                            <EyeOff className="w-3 h-3" />
                            Not Seen Yet ({notSeenTargets.length})
                          </div>
                          {notSeenTargets.length === 0 ? (
                            <div className="text-[11px] text-emerald-600 font-semibold">
                              Everyone targeted has seen this notice!
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {notSeenTargets.map((t) => (
                                <span
                                  key={t.id || t.name}
                                  className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold"
                                >
                                  {t.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function InAppNoticeReceiver({ enabled }: { enabled: boolean }) {
  const [notices, setNotices] = useState<BroadcastNoticeItem[]>([]);
  const [popupNotice, setPopupNotice] = useState<BroadcastNoticeItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dismissedPopupIds, setDismissedPopupIds] = useState<string[]>([]);
  const [ackingId, setAckingId] = useState<string | null>(null);
  const dismissedRef = useRef<Set<string>>(new Set());

  const fetchMyNotices = async () => {
    if (!enabled) return;
    try {
      const res = await fetch('/api/production/notices', { cache: 'no-store' });
      const data = await res.json();
      if (!data.success || !Array.isArray(data.notices)) return;
      const list: BroadcastNoticeItem[] = data.notices;
      setNotices(list);

      const firstUnread = list.find((n) => !n.acknowledged && !dismissedRef.current.has(n.id));
      if (firstUnread) {
        setPopupNotice((prev) => (prev?.id === firstUnread.id ? prev : firstUnread));
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    if (!enabled) return;
    fetchMyNotices();
    const timer = setInterval(fetchMyNotices, 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  if (!enabled) return null;

  const unreadCount = notices.filter((n) => !n.acknowledged).length;
  const stickyNotices = notices.filter((n) => n.sticky);

  const handleAcknowledge = async (id: string) => {
    setAckingId(id);
    try {
      const res = await fetch('/api/production/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'acknowledge', id }),
      });
      const data = await res.json();
      if (data.success) {
        setNotices((prev) =>
          prev.map((n) => (n.id === id ? { ...n, acknowledged: true } : n))
        );
        dismissedRef.current.add(id);
        setDismissedPopupIds((prev) => [...prev, id]);
        setPopupNotice((prev) => (prev?.id === id ? null : prev));
      }
    } catch {
      // silent
    } finally {
      setAckingId(null);
    }
  };

  const dismissPopupOnly = (id: string) => {
    dismissedRef.current.add(id);
    setDismissedPopupIds((prev) => [...prev, id]);
    setPopupNotice(null);
  };

  return (
    <>
      {/* Sticky Top Banner for Important Active Notices */}
      {stickyNotices.length > 0 && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[260] w-[calc(100%-1.5rem)] max-w-xl space-y-1.5 pointer-events-auto">
          {stickyNotices.slice(0, 1).map((n) => (
            <div
              key={n.id}
              className="rounded-2xl border border-amber-300 bg-amber-50/95 backdrop-blur px-4 py-2.5 shadow-lg flex items-start gap-2.5 text-xs text-amber-950"
            >
              <Pin className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <span className="font-bold mr-1.5">{n.title}:</span>
                <span>{n.message}</span>
              </div>
              {!n.acknowledged && (
                <button
                  type="button"
                  onClick={() => handleAcknowledge(n.id)}
                  disabled={ackingId === n.id}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold flex-shrink-0 hover:bg-amber-700"
                >
                  OK
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Live Popup Modal for New Unacknowledged Notice */}
      {popupNotice && !dismissedPopupIds.includes(popupNotice.id) && (
        <div className="fixed inset-0 z-[290] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden border border-indigo-100">
            <div
              className="px-5 py-4 text-white flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg,#4f46e5,#6366f1)' }}
            >
              <div className="flex items-center gap-2">
                <Megaphone className="w-5 h-5" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-indigo-100">
                    Message from Owner
                  </div>
                  <div className="text-sm font-black leading-tight">{popupNotice.title}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissPopupOnly(popupNotice.id)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">
                {popupNotice.message}
              </div>
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatTimeAgo(popupNotice.created_at)}
              </div>
              <button
                type="button"
                onClick={() => handleAcknowledge(popupNotice.id)}
                disabled={ackingId === popupNotice.id}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
              >
                {ackingId === popupNotice.id ? 'Saving...' : 'Got it / Samajh gaya'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Notices Button (Only shown when there are notices) */}
      {notices.length > 0 && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="fixed bottom-20 left-4 md:bottom-5 md:left-5 z-[250] inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900 text-white text-xs font-bold shadow-xl hover:bg-slate-800 transition-colors"
        >
          <Bell className="w-3.5 h-3.5" />
          Notices
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black leading-none">
              {unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Notice History Drawer / Modal */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[295] bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-black text-slate-900">Owner Notices ({notices.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {notices.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 space-y-1.5 text-xs ${n.acknowledged ? 'bg-white' : 'bg-indigo-50/40'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{n.title}</span>
                    <span className="text-[10px] text-slate-400 whitespace-nowrap">
                      {formatTimeAgo(n.created_at)}
                    </span>
                  </div>
                  <div className="text-slate-700 whitespace-pre-wrap">{n.message}</div>
                  <div className="pt-1 flex items-center justify-between">
                    {n.sticky ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                        <Pin className="w-3 h-3" /> Important
                      </span>
                    ) : (
                      <span />
                    )}
                    {n.acknowledged ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                        <CheckCircle2 className="w-3 h-3" /> Seen
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAcknowledge(n.id)}
                        disabled={ackingId === n.id}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700"
                      >
                        Got it
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
