'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RefreshCw, Scissors, Package, Clock } from 'lucide-react';

interface PendingLot {
  lot_no: number;
  date: string;
  code: string;
  size?: string;
  given_qty: number;
  master?: string;
  cutting_rate?: number;
  fabric_name?: string;
  fabric_consumed_mtr?: number;
  submitted_by_name?: string;
}

interface PendingReceipt {
  id: string;
  date: string;
  lot_no: number;
  code: string;
  worker_name: string;
  good_recd: number;
  rejection: number;
  shortage: number;
  location?: string;
  notes?: string;
  submitted_by_name?: string;
}

interface Props {
  showToast: (msg: string) => void;
  onDataChanged: () => Promise<void> | void;
  onOpenAssign?: (lotNo: number) => void;
}

export default function ApprovalsQueue({ showToast, onDataChanged, onOpenAssign }: Props) {
  const [pendingLots, setPendingLots] = useState<PendingLot[]>([]);
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/production/approvals', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setPendingLots(json.pendingLots || []);
        setPendingReceipts(json.pendingReceipts || []);
      }
    } catch {
      showToast('Could not load approval queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const act = async (payload: Record<string, any>, busyKey: string, successMsg: string, after?: () => void) => {
    setBusyId(busyKey);
    try {
      const res = await fetch('/api/production/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        showToast(successMsg);
        await loadQueue();
        await onDataChanged();
        if (after) after();
      } else {
        showToast(json.error || 'Action failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const totalPending = pendingLots.length + pendingReceipts.length;

  return (
    <div className="px-4 sm:px-6 pb-10 pt-4 space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#e5e7eb' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900">
              Pending Approval Queue ({totalPending})
            </div>
            <div className="text-xs text-slate-500">
              Approve Cutting Master entries &amp; Warehouse receive entries before they update live stock/balances
            </div>
          </div>
        </div>
        <button
          onClick={loadQueue}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 hover:bg-slate-50"
          style={{ borderColor: '#e5e7eb' }}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Section 1: Cutting Master Entries */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b flex items-center gap-2 bg-indigo-50/50" style={{ borderColor: '#e5e7eb' }}>
          <Scissors className="w-4 h-4 text-indigo-600" />
          <div className="text-sm font-bold text-slate-900">
            Cutting Master Entries ({pendingLots.length})
          </div>
        </div>
        {pendingLots.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No cutting entries waiting for approval.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingLots.map((lot) => {
              const rate = Number(lot.cutting_rate) || 0;
              const amt = (Number(lot.given_qty) || 0) * rate;
              const key = `lot-${lot.lot_no}`;
              return (
                <div key={lot.lot_no} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black px-2 py-0.5 rounded-lg bg-slate-900 text-white">
                        #{lot.lot_no}
                      </span>
                      <span className="font-bold text-slate-900">{lot.code}</span>
                      {lot.size && <span className="text-slate-500">({lot.size})</span>}
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px] border border-amber-200">
                        Pending Approval
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Master: <b>{lot.master || lot.submitted_by_name || 'Master'}</b> · Cut: <b>{lot.given_qty} pcs</b> · Rate: <b>₹{rate}/pc</b> (₹{amt.toLocaleString('en-IN')}) · {lot.date}
                    </div>
                    {lot.fabric_name && (
                      <div className="text-slate-500">
                        Fabric: <b>{lot.fabric_name}</b> ({lot.fabric_consumed_mtr || 0})
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <button
                      disabled={busyId === key}
                      onClick={() =>
                        act(
                          { action: 'approve_lot', lot_no: lot.lot_no },
                          key,
                          `Approved Lot #${lot.lot_no}!`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    {onOpenAssign && (
                      <button
                        disabled={busyId === key}
                        onClick={() =>
                          act(
                            { action: 'approve_lot', lot_no: lot.lot_no },
                            key,
                            `Approved Lot #${lot.lot_no} — choose contractor to assign.`,
                            () => onOpenAssign(lot.lot_no)
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                      >
                        Approve &amp; Assign
                      </button>
                    )}
                    <button
                      disabled={busyId === key}
                      onClick={() =>
                        act(
                          { action: 'reject_lot', lot_no: lot.lot_no },
                          key,
                          `Rejected Lot #${lot.lot_no}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Warehouse Receive Entries */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b flex items-center gap-2 bg-emerald-50/50" style={{ borderColor: '#e5e7eb' }}>
          <Package className="w-4 h-4 text-emerald-600" />
          <div className="text-sm font-bold text-slate-900">
            Warehouse Receive Entries ({pendingReceipts.length})
          </div>
        </div>
        {pendingReceipts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No warehouse receive entries waiting for approval.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingReceipts.map((rec) => {
              const key = `rec-${rec.id}`;
              return (
                <div key={rec.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black px-2 py-0.5 rounded-lg bg-emerald-700 text-white">
                        {rec.id}
                      </span>
                      <span className="font-mono font-bold text-slate-800">Lot #{rec.lot_no}</span>
                      <span className="font-semibold text-slate-600">{rec.code}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px] border border-amber-200">
                        {rec.location || 'Warehouse'} · Pending Approval
                      </span>
                    </div>
                    <div className="text-slate-600">
                      From: <b>{rec.worker_name}</b> · Good: <b className="text-emerald-700">{rec.good_recd} pcs</b>
                      {rec.rejection > 0 && <> · Rej: <b className="text-rose-600">{rec.rejection}</b></>}
                      {rec.shortage > 0 && <> · Short: <b className="text-amber-600">{rec.shortage}</b></>}
                      {' '}· {rec.date}
                    </div>
                    <div className="text-slate-500">
                      Entered by: <b>{rec.submitted_by_name || 'Warehouse Staff'}</b>
                      {rec.notes ? ` · Note: ${rec.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      disabled={busyId === key}
                      onClick={() =>
                        act(
                          { action: 'approve_receipt', receipt_id: rec.id },
                          key,
                          `Approved ${rec.id} — Stock & balance updated!`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      disabled={busyId === key}
                      onClick={() =>
                        act(
                          { action: 'reject_receipt', receipt_id: rec.id },
                          key,
                          `Rejected ${rec.id}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
