'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, Plus, CheckCircle2, Trash2, Wrench, AlertTriangle, X } from 'lucide-react';

interface RejectionBatch {
  id: string;
  date: string;
  master_name: string;
  issued_qty: number;
  fixed_qty: number;
  scrap_qty: number;
  part_swap_note?: string;
  received_date?: string;
  status: 'with_master' | 'completed';
}

interface SourceLot {
  lot_no: number;
  date: string;
  code: string;
  size: string;
  worker_name: string;
  rejection_qty: number;
}

interface Summary {
  totalRejectionIn: number;
  totalIssuedToMaster: number;
  totalFixed: number;
  totalScrap: number;
  pendingToSend: number;
  withMaster: number;
}

interface Props {
  contractors: Array<{ id: string; name: string; role?: string }>;
  canEdit: boolean;
  canDelete: boolean;
  showToast: (msg: string) => void;
}

export default function RejectionsLedger({ contractors, canEdit, canDelete, showToast }: Props) {
  const [batches, setBatches] = useState<RejectionBatch[]>([]);
  const [sourceLots, setSourceLots] = useState<SourceLot[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalRejectionIn: 0,
    totalIssuedToMaster: 0,
    totalFixed: 0,
    totalScrap: 0,
    pendingToSend: 0,
    withMaster: 0,
  });
  const [loading, setLoading] = useState(true);

  // Issue to Master form
  const [masterName, setMasterName] = useState('');
  const [issuedQty, setIssuedQty] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [partSwapNote, setPartSwapNote] = useState('');
  const [savingIssue, setSavingIssue] = useState(false);

  // Receive Fixed modal
  const [receiveTarget, setReceiveTarget] = useState<RejectionBatch | null>(null);
  const [addFixedQty, setAddFixedQty] = useState('');
  const [addScrapQty, setAddScrapQty] = useState('0');
  const [receiveDate, setReceiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [savingReceive, setSavingReceive] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/production/rejections', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setBatches(json.batches || []);
        setSourceLots(json.sourceLots || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch {
      showToast('Failed to load rejections ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleIssueToMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(issuedQty) || 0;
    if (!masterName.trim() || qty <= 0) {
      showToast('Enter master name and quantity > 0');
      return;
    }
    setSavingIssue(true);
    try {
      const res = await fetch('/api/production/rejections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'issue_to_master',
          master_name: masterName.trim(),
          issued_qty: qty,
          date: issueDate,
          part_swap_note: partSwapNote.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIssuedQty('');
        setPartSwapNote('');
        showToast(`Issued ${qty} rejection pcs to ${masterName.trim()}`);
        await loadData();
      } else {
        showToast(json.error || 'Could not issue rejection batch');
      }
    } finally {
      setSavingIssue(false);
    }
  };

  const handleReceiveRepaired = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const fixed = Number(addFixedQty) || 0;
    const scrap = Number(addScrapQty) || 0;
    if (fixed <= 0 && scrap <= 0) {
      showToast('Enter fixed or scrap pcs > 0');
      return;
    }
    setSavingReceive(true);
    try {
      const res = await fetch('/api/production/rejections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'receive_repaired',
          id: receiveTarget.id,
          add_fixed_qty: fixed,
          add_scrap_qty: scrap,
          received_date: receiveDate,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setReceiveTarget(null);
        setAddFixedQty('');
        setAddScrapQty('0');
        showToast(`Updated ${receiveTarget.id}: +${fixed} fixed, +${scrap} scrap`);
        await loadData();
      } else {
        showToast(json.error || 'Failed to update batch');
      }
    } finally {
      setSavingReceive(false);
    }
  };

  const handleDeleteBatch = async (id: string) => {
    const res = await fetch(`/api/production/rejections?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const json = await res.json();
    if (json.success) {
      showToast(`Deleted ${id}`);
      await loadData();
    } else {
      showToast(json.error || 'Could not delete batch');
    }
  };

  const masterOptions = contractors.filter(
    (c) => String(c.role || '').toLowerCase().includes('cutting') || String(c.role || '').toLowerCase().includes('master')
  );

  return (
    <div className="px-4 sm:px-6 pb-10 pt-4 space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Rejection In', value: `${summary.totalRejectionIn} pcs`, color: '#475569', bg: '#f1f5f9' },
          { label: 'Pending to Send', value: `${summary.pendingToSend} pcs`, color: '#d97706', bg: '#fffbeb' },
          { label: 'With Master (Repair)', value: `${summary.withMaster} pcs`, color: '#4f46e5', bg: '#eef2ff' },
          { label: 'Fixed & Returned', value: `${summary.totalFixed} pcs`, color: '#059669', bg: '#ecfdf5' },
          { label: 'Final Scrap', value: `${summary.totalScrap} pcs`, color: '#dc2626', bg: '#fef2f2' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border p-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
            <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
            <div className="text-xl font-black mt-1" style={{ color: k.color }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Issue Rejections to Master */}
      {canEdit && (
        <form onSubmit={handleIssueToMaster} className="rounded-2xl border bg-white p-4 sm:p-5 space-y-3.5" style={{ borderColor: '#e5e7eb' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">Issue Rejections / Alterations to Master</div>
                <div className="text-[11px] text-slate-500">
                  Track daily repair batches (e.g. 10 pcs today, 10 tomorrow) &amp; panel/part swaps
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl border text-slate-500 hover:bg-slate-50"
              style={{ borderColor: '#e5e7eb' }}
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="font-semibold text-slate-700 mb-1 block">Master Name</label>
              <input
                list="rejection-master-list"
                required
                value={masterName}
                onChange={(e) => setMasterName(e.target.value)}
                placeholder="Select or type master…"
                className="w-full px-3 py-2 rounded-xl border font-semibold bg-white"
                style={{ borderColor: '#e5e7eb' }}
              />
              <datalist id="rejection-master-list">
                {(masterOptions.length > 0 ? masterOptions : contractors).map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="font-semibold text-slate-700 mb-1 block">Qty to Send (Pcs)</label>
              <input
                type="number"
                min={1}
                required
                value={issuedQty}
                onChange={(e) => setIssuedQty(e.target.value)}
                placeholder={summary.pendingToSend > 0 ? `Max ${summary.pendingToSend} pending` : 'e.g. 10'}
                className="w-full px-3 py-2 rounded-xl border font-black"
                style={{ borderColor: '#e5e7eb' }}
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 mb-1 block">Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border bg-white"
                style={{ borderColor: '#e5e7eb' }}
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 mb-1 block">Panel / Part Swap Note</label>
              <input
                value={partSwapNote}
                onChange={(e) => setPartSwapNote(e.target.value)}
                placeholder="e.g. Sleeve / panel change"
                className="w-full px-3 py-2 rounded-xl border bg-white"
                style={{ borderColor: '#e5e7eb' }}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingIssue}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {savingIssue ? 'Saving…' : 'Send to Master'}
            </button>
          </div>
        </form>
      )}

      {/* Repair Batches Register */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b" style={{ borderColor: '#f3f4f6' }}>
          <div className="text-sm font-bold text-slate-900">Master Repair Batches ({batches.length})</div>
          <div className="text-[11px] text-slate-500">All alteration/rejection batches sent to master and received back</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Batch #', 'Date', 'Master', 'Sent', 'Fixed', 'Scrap', 'Pending', 'Part Swap / Notes', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No repair batches issued yet
                  </td>
                </tr>
              ) : (
                batches.map((b) => {
                  const pend = Math.max(0, b.issued_qty - b.fixed_qty - b.scrap_qty);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{b.id}</td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{b.date}</td>
                      <td className="px-4 py-3 font-bold text-slate-800">{b.master_name}</td>
                      <td className="px-4 py-3 font-black text-indigo-700">{b.issued_qty}</td>
                      <td className="px-4 py-3 font-bold text-emerald-600">{b.fixed_qty}</td>
                      <td className="px-4 py-3 font-bold text-rose-600">{b.scrap_qty}</td>
                      <td className="px-4 py-3 font-black text-amber-600">{pend}</td>
                      <td className="px-4 py-3 text-slate-500 max-w-[180px] truncate">{b.part_swap_note || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            background: pend === 0 ? '#dcfce7' : '#fef3c7',
                            color: pend === 0 ? '#15803d' : '#b45309',
                          }}
                        >
                          {pend === 0 ? 'Completed' : 'With Master'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {canEdit && pend > 0 && (
                            <button
                              onClick={() => {
                                setReceiveTarget(b);
                                setAddFixedQty(String(pend));
                                setAddScrapQty('0');
                                setReceiveDate(new Date().toISOString().slice(0, 10));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Receive
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteBatch(b.id)}
                              className="p-1.5 rounded-lg border text-rose-500 hover:bg-rose-50"
                              style={{ borderColor: '#fecdd3' }}
                              title="Delete batch"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Source Lots Breakdown */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b flex items-center gap-2" style={{ borderColor: '#f3f4f6' }}>
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <div>
            <div className="text-sm font-bold text-slate-900">Source Lots with Rejections ({sourceLots.length})</div>
            <div className="text-[11px] text-slate-500">Auto-collected whenever contractors return alteration/rejection pcs</div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Lot #', 'Date', 'Contractor', 'Design', 'Size', 'Rejection Pcs'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sourceLots.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No rejections recorded on any lot yet
                  </td>
                </tr>
              ) : (
                sourceLots.map((l) => (
                  <tr key={l.lot_no} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-900">#{l.lot_no}</td>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{l.date}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-800">{l.worker_name}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-700">{l.code}</td>
                    <td className="px-4 py-2.5 text-slate-500">{l.size || '—'}</td>
                    <td className="px-4 py-2.5 font-black text-rose-600">{l.rejection_qty} pcs</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receive Repaired Modal */}
      {receiveTarget && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
          <div className="w-full max-w-sm rounded-2xl border bg-white overflow-hidden shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
            <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
              <div>
                <div className="text-sm font-bold text-white">Receive Repaired — {receiveTarget.id}</div>
                <div className="text-[11px] text-emerald-300">
                  {receiveTarget.master_name} · Pending: {Math.max(0, receiveTarget.issued_qty - receiveTarget.fixed_qty - receiveTarget.scrap_qty)} pcs
                </div>
              </div>
              <button onClick={() => setReceiveTarget(null)}>
                <X className="w-4 h-4 text-slate-400 hover:text-white" />
              </button>
            </div>
            <form onSubmit={handleReceiveRepaired} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Fixed / Good Pcs</label>
                  <input
                    type="number"
                    min={0}
                    value={addFixedQty}
                    onChange={(e) => setAddFixedQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border font-black text-emerald-700"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Final Scrap Pcs</label>
                  <input
                    type="number"
                    min={0}
                    value={addScrapQty}
                    onChange={(e) => setAddScrapQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border font-black text-rose-600"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Received Date</label>
                <input
                  type="date"
                  value={receiveDate}
                  onChange={(e) => setReceiveDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border bg-white"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setReceiveTarget(null)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                  Cancel
                </button>
                <button type="submit" disabled={savingReceive} className="flex-1 py-2.5 rounded-xl text-white font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60">
                  {savingReceive ? 'Saving…' : 'Save Received'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
