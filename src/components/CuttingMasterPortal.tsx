'use client';

import React, { useEffect, useState } from 'react';
import { Scissors, Plus, BookOpen, RefreshCw, CheckCircle2, Clock, XCircle } from 'lucide-react';

interface SafeFabric {
  id: string;
  fabric_name: string;
  unit: string;
  remaining_mtr: number;
}

interface MasterLot {
  lot_no: number;
  date: string;
  code: string;
  size?: string;
  given_qty: number;
  cutting_rate: number;
  fabric_name?: string;
  fabric_consumed_mtr?: number;
  approval_status?: 'pending_approval' | 'approved' | 'rejected';
}

interface MasterPayment {
  id: string;
  date: string;
  amount: number;
  mode: string;
  notes: string;
  entry_type?: string;
}

interface Props {
  masterName: string;
}

export default function CuttingMasterPortal({ masterName }: Props) {
  const [tab, setTab] = useState<'entry' | 'ledger'>('entry');
  const [fabrics, setFabrics] = useState<SafeFabric[]>([]);
  const [myLots, setMyLots] = useState<MasterLot[]>([]);
  const [myPayments, setMyPayments] = useState<MasterPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Entry form
  const [lotNo, setLotNo] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [code, setCode] = useState('');
  const [size, setSize] = useState('M / L / XL');
  const [pcs, setPcs] = useState('');
  const [cuttingRate, setCuttingRate] = useState('');
  const [fabricId, setFabricId] = useState('');
  const [fabricQty, setFabricQty] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [fabRes, lotRes, payRes] = await Promise.all([
        fetch('/api/production/fabric', { cache: 'no-store' }),
        fetch('/api/production/lots', { cache: 'no-store' }),
        fetch('/api/production/workers', { cache: 'no-store' }),
      ]);
      const [fabJson, lotJson, payJson] = await Promise.all([
        fabRes.json(),
        lotRes.json(),
        payRes.json(),
      ]);
      if (fabJson.success) {
        const list = fabJson.fabrics || [];
        setFabrics(list);
        if (!fabricId && list.length > 0) setFabricId(list[0].id);
      }
      if (lotJson.success) {
        const list = (lotJson.lots || []).sort((a: MasterLot, b: MasterLot) => Number(b.lot_no) - Number(a.lot_no));
        setMyLots(list);
      }
      if (payJson.success) {
        setMyPayments(payJson.payments || []);
      }
    } catch {
      showToast('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const given = Number(pcs) || 0;
    const rate = Number(cuttingRate) || 0;
    const fabConsumed = Number(fabricQty) || 0;
    const lotNumber = Number(lotNo) || 0;

    if (!lotNumber || lotNumber <= 0) {
      showToast('Enter a valid Lot #');
      return;
    }
    if (!code.trim()) {
      showToast('Enter Design / Style name');
      return;
    }
    if (given <= 0) {
      showToast('Enter Cut Pcs greater than 0');
      return;
    }
    const chosenFab = fabrics.find((f) => f.id === fabricId);
    if (chosenFab && fabConsumed > chosenFab.remaining_mtr) {
      showToast(`Only ${chosenFab.remaining_mtr} ${chosenFab.unit} left in "${chosenFab.fabric_name}"`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lot_no: lotNumber,
          date,
          code: code.trim(),
          size: size.trim() || 'Std',
          given_qty: given,
          pieces: given,
          cutting_rate: rate,
          fabric_id: chosenFab?.id || '',
          fabric_name: chosenFab?.fabric_name || '',
          fabric_consumed_mtr: fabConsumed,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setLotNo('');
        setCode('');
        setPcs('');
        setFabricQty('');
        showToast(`Lot #${lotNumber} submitted for Owner Approval!`);
        await loadData();
        setTab('ledger');
      } else {
        showToast(json.error || 'Could not submit lot');
      }
    } finally {
      setSaving(false);
    }
  };

  const approvedLots = myLots.filter((l) => !l.approval_status || l.approval_status === 'approved');
  const pendingCount = myLots.filter((l) => l.approval_status === 'pending_approval').length;
  const totalCutPcs = approvedLots.reduce((s, l) => s + (Number(l.given_qty) || 0), 0);
  const totalEarned = approvedLots.reduce(
    (s, l) => s + (Number(l.given_qty) || 0) * (Number(l.cutting_rate) || 0),
    0
  );
  const totalPaid = myPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const balanceDue = totalEarned - totalPaid;

  const chosenFab = fabrics.find((f) => f.id === fabricId);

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
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black">Cutting Master Portal</div>
              <div className="text-xs text-indigo-300">{masterName} · Private Ledger</div>
            </div>
          </div>
          <button onClick={loadData} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200">
          <button
            onClick={() => setTab('entry')}
            className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'entry' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> New Cut Entry
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'ledger' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> My Ledger ({myLots.length})
          </button>
        </div>

        {tab === 'entry' ? (
          <form onSubmit={handleSubmit} className="rounded-2xl border bg-white p-5 space-y-3.5 text-xs shadow-sm" style={{ borderColor: '#e5e7eb' }}>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
              Entries go as <b>Unassigned</b> to the Owner&apos;s Pending Approval Queue.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Lot # *</label>
                <input
                  type="number"
                  required
                  value={lotNo}
                  onChange={(e) => setLotNo(e.target.value)}
                  placeholder="e.g. 125"
                  className="w-full px-3 py-2.5 rounded-xl border font-mono font-bold"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Design / Style *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. Laffer Niker"
                  className="w-full px-3 py-2.5 rounded-xl border font-semibold"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Size</label>
                <input
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  placeholder="M / L / XL"
                  className="w-full px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Cut Pcs *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={pcs}
                  onChange={(e) => setPcs(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2.5 rounded-xl border font-black text-indigo-700"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">My Rate (₹/pc)</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={cuttingRate}
                  onChange={(e) => setCuttingRate(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full px-3 py-2.5 rounded-xl border font-bold"
                  style={{ borderColor: '#e5e7eb' }}
                />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border space-y-2.5" style={{ borderColor: '#e5e7eb' }}>
              <div>
                <label className="font-semibold text-slate-700 mb-1 block">Select Fabric (Available Stock)</label>
                <select
                  value={fabricId}
                  onChange={(e) => setFabricId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border bg-white font-semibold"
                  style={{ borderColor: '#cbd5e1' }}
                >
                  <option value="">— No Fabric / Skip —</option>
                  {fabrics.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.fabric_name} ({f.remaining_mtr} {f.unit} available)
                    </option>
                  ))}
                </select>
              </div>
              {chosenFab && (
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">
                    Fabric Used ({chosenFab.unit}) — Max {chosenFab.remaining_mtr}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={chosenFab.remaining_mtr}
                    value={fabricQty}
                    onChange={(e) => setFabricQty(e.target.value)}
                    placeholder={`e.g. 120 ${chosenFab.unit}`}
                    className="w-full px-3 py-2 rounded-xl border bg-white font-bold"
                    style={{ borderColor: '#cbd5e1' }}
                  />
                </div>
              )}
            </div>
            {(Number(pcs) || 0) > 0 && (Number(cuttingRate) || 0) > 0 && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="font-bold text-emerald-900">Cutting Amount</span>
                <span className="font-black text-emerald-700 text-sm">
                  ₹{((Number(pcs) || 0) * (Number(cuttingRate) || 0)).toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl text-white font-black text-sm disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
            >
              {saving ? 'Submitting…' : 'Submit Unassigned Cut Entry'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-xl bg-white border p-3" style={{ borderColor: '#e5e7eb' }}>
                <div className="text-lg font-black text-indigo-600">{totalCutPcs.toLocaleString('en-IN')}</div>
                <div className="text-[10px] text-slate-500 font-semibold">Total Cut Pcs</div>
              </div>
              <div className="rounded-xl bg-white border p-3" style={{ borderColor: '#e5e7eb' }}>
                <div className="text-lg font-black text-slate-900">₹{totalEarned.toLocaleString('en-IN')}</div>
                <div className="text-[10px] text-slate-500 font-semibold">Total Earned</div>
              </div>
              <div className="rounded-xl bg-white border p-3" style={{ borderColor: '#e5e7eb' }}>
                <div className="text-lg font-black text-emerald-600">₹{totalPaid.toLocaleString('en-IN')}</div>
                <div className="text-[10px] text-slate-500 font-semibold">Total Paid</div>
              </div>
              <div className="rounded-xl border p-3" style={{ borderColor: balanceDue > 0 ? '#fde68a' : '#a7f3d0', background: balanceDue > 0 ? '#fffbeb' : '#ecfdf5' }}>
                <div className="text-lg font-black" style={{ color: balanceDue > 0 ? '#b45309' : '#059669' }}>
                  ₹{Math.abs(balanceDue).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-slate-600 font-semibold">
                  {balanceDue < 0 ? 'Advance Paid' : 'Balance Due'}
                </div>
              </div>
            </div>

            {/* Lots */}
            <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-4 py-3 border-b text-xs font-bold text-slate-800" style={{ borderColor: '#f3f4f6' }}>
                My Cut Lots ({myLots.length})
              </div>
              <div className="divide-y divide-slate-100">
                {myLots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">No lots submitted yet.</div>
                ) : (
                  myLots.map((l) => {
                    const st = l.approval_status || 'approved';
                    const amt = (Number(l.given_qty) || 0) * (Number(l.cutting_rate) || 0);
                    return (
                      <div key={l.lot_no} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px]">
                              #{l.lot_no}
                            </span>
                            <span className="font-bold text-slate-800">{l.code}</span>
                            {st === 'pending_approval' && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[9px] font-bold border border-amber-200">
                                <Clock className="w-2.5 h-2.5" /> Pending
                              </span>
                            )}
                            {st === 'rejected' && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[9px] font-bold border border-rose-200">
                                <XCircle className="w-2.5 h-2.5" /> Rejected
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {l.given_qty} pcs × ₹{l.cutting_rate}/pc · {l.date}
                          </div>
                        </div>
                        <div className="font-black text-emerald-600">₹{amt.toLocaleString('en-IN')}</div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Payments */}
            <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-4 py-3 border-b text-xs font-bold text-slate-800" style={{ borderColor: '#f3f4f6' }}>
                Payments Received ({myPayments.length})
              </div>
              <div className="divide-y divide-slate-100">
                {myPayments.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-400">No payments yet.</div>
                ) : (
                  myPayments.map((p) => (
                    <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-800">{p.notes || p.mode}</div>
                        <div className="text-[10px] text-slate-400">{p.date} · {p.mode}</div>
                      </div>
                      <div className="font-black text-emerald-600">-₹{Number(p.amount).toLocaleString('en-IN')}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
