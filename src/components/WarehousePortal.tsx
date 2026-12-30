'use client';

import React, { useEffect, useState } from 'react';
import { Package, CheckCircle2, RefreshCw, Clock, XCircle, X } from 'lucide-react';

interface LotItem {
  lot_no: number;
  date: string;
  code: string;
  size?: string;
  worker_name: string;
  given_qty?: number;
  pieces?: number;
  received_qty?: number;
  rejection_qty?: number;
  shortage_qty?: number;
  status?: string;
}

interface ReceiptItem {
  id: string;
  date: string;
  lot_no: number;
  code: string;
  worker_name: string;
  good_recd: number;
  rejection: number;
  shortage: number;
  location?: string;
  approval_status?: 'pending_approval' | 'approved' | 'rejected';
  submitted_by_name?: string;
}

interface Props {
  staffName: string;
}

export default function WarehousePortal({ staffName }: Props) {
  const [lots, setLots] = useState<LotItem[]>([]);
  const [receipts, setReceipts] = useState<ReceiptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [targetLot, setTargetLot] = useState<LotItem | null>(null);
  const [goodQty, setGoodQty] = useState('');
  const [rejQty, setRejQty] = useState('0');
  const [shortQty, setShortQty] = useState('0');
  const [location, setLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/production/lots', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setLots(json.lots || []);
        setReceipts(json.receive_receipts || []);
      }
    } catch {
      showToast('Failed to load lots');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getPending = (l: LotItem) => {
    const g = Number(l.given_qty ?? l.pieces) || 0;
    const r = Number(l.received_qty ?? 0) || 0;
    const j = Number(l.rejection_qty ?? 0) || 0;
    const s = Number(l.shortage_qty ?? 0) || 0;
    return Math.max(0, g - r - j - s);
  };

  const pendingLots = lots
    .filter((l) => l.status !== 'cut_only' && getPending(l) > 0)
    .sort((a, b) => Number(b.lot_no) - Number(a.lot_no));

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetLot) return;
    setSaving(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lot_no: targetLot.lot_no,
          add_received_qty: Number(goodQty) || 0,
          add_rejection_qty: Number(rejQty) || 0,
          add_shortage_qty: Number(shortQty) || 0,
          receive_location: location,
          received_date: recDate,
          closure_note: notes.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setTargetLot(null);
        setGoodQty('');
        setRejQty('0');
        setShortQty('0');
        setNotes('');
        showToast('Submitted to Owner Pending Approval Queue!');
        await loadData();
      } else {
        showToast(json.error || 'Could not submit receive entry');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-12" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
      {toast && (
        <div className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="bg-slate-900 text-white px-4 py-5">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black">Warehouse Receive Portal</div>
              <div className="text-xs text-emerald-300">{staffName} · Approvals Queue Mode</div>
            </div>
          </div>
          <button onClick={loadData} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
          Receive entries go to the Owner&apos;s <b>Pending Approval Queue</b> before updating stock &amp; balances.
        </div>

        {/* Pending Lots */}
        <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
          <div className="px-4 py-3 border-b text-xs font-bold text-slate-800" style={{ borderColor: '#f3f4f6' }}>
            Pending Lots to Receive ({pendingLots.length})
          </div>
          <div className="divide-y divide-slate-100">
            {pendingLots.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No pending lots right now.</div>
            ) : (
              pendingLots.map((l) => {
                const pend = getPending(l);
                return (
                  <div key={l.lot_no} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px]">
                          #{l.lot_no}
                        </span>
                        <span className="font-bold text-slate-900 truncate">{l.code}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {l.worker_name} · Pending: <b className="text-amber-600">{pend} pcs</b>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setTargetLot(l);
                        setGoodQty(String(pend));
                        setRejQty('0');
                        setShortQty('0');
                        setNotes('');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 flex-shrink-0"
                    >
                      Receive
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Submitted Receipts */}
        <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
          <div className="px-4 py-3 border-b text-xs font-bold text-slate-800" style={{ borderColor: '#f3f4f6' }}>
            Recent Receive Submissions ({receipts.length})
          </div>
          <div className="divide-y divide-slate-100">
            {receipts.slice(0, 15).map((r) => {
              const st = r.approval_status || 'approved';
              return (
                <div key={r.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-800">
                      {r.id} · Lot #{r.lot_no} ({r.worker_name})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Good: {r.good_recd} · Rej: {r.rejection} · {r.location || 'Warehouse'} · {r.date}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      st === 'pending_approval'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : st === 'rejected'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {st === 'pending_approval' && <Clock className="w-2.5 h-2.5" />}
                    {st === 'rejected' && <XCircle className="w-2.5 h-2.5" />}
                    {st === 'pending_approval' ? 'Pending' : st === 'rejected' ? 'Rejected' : 'Approved'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Receive Modal */}
      {targetLot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
          <div className="w-full max-w-sm rounded-2xl border bg-white overflow-hidden shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
            <div className="px-5 py-4 border-b flex items-center justify-between bg-slate-900 text-white">
              <div>
                <div className="text-sm font-bold">Receive Lot #{targetLot.lot_no}</div>
                <div className="text-[11px] text-emerald-300">
                  {targetLot.worker_name} · Pending: {getPending(targetLot)} pcs
                </div>
              </div>
              <button onClick={() => setTargetLot(null)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleReceive} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Good Pcs</label>
                  <input type="number" min={0} value={goodQty} onChange={(e) => setGoodQty(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border font-black text-emerald-700" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Rejection</label>
                  <input type="number" min={0} value={rejQty} onChange={(e) => setRejQty(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border font-bold text-rose-600" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Shortage</label>
                  <input type="number" min={0} value={shortQty} onChange={(e) => setShortQty(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border font-bold text-amber-600" style={{ borderColor: '#e5e7eb' }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Location</label>
                  <select value={location} onChange={(e) => setLocation(e.target.value as 'Warehouse' | 'Shop')} className="w-full px-2.5 py-2 rounded-xl border bg-white font-semibold" style={{ borderColor: '#e5e7eb' }}>
                    <option value="Warehouse">Warehouse</option>
                    <option value="Shop">Shop</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Date</label>
                  <input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Note (optional)</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Counted by, condition, etc." className="w-full px-3 py-2 rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl text-white font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? 'Submitting…' : 'Submit for Owner Approval'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
