'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Download, Send, RotateCcw, TrendingDown, TrendingUp, Layers } from 'lucide-react';

interface RollRow {
  id: string;
  color: string;
  qty: string;
  layers: string;
  extra: string;
}

const QUICK_COLORS = ['Black', 'White', 'Grey', 'Wine', 'Coffee', 'Khakhi', 'Navy', 'Beige'];
const STORAGE_KEY = 'jobwork_erp_color_avg_draft_v1';

const createRow = (color = ''): RollRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  color,
  qty: '',
  layers: '',
  extra: '',
});

export default function ColorAvgCalculator() {
  const [lotNo, setLotNo] = useState('');
  const [fabricName, setFabricName] = useState('');
  const [unit, setUnit] = useState<'yad' | 'mtr' | 'kg'>('yad');
  const [pcsPerLayer, setPcsPerLayer] = useState('4');
  const [rows, setRows] = useState<RollRow[]>([createRow()]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
        setLotNo(parsed.lotNo || '');
        setFabricName(parsed.fabricName || '');
        if (['yad', 'mtr', 'kg'].includes(parsed.unit)) setUnit(parsed.unit);
        if (parsed.pcsPerLayer) setPcsPerLayer(String(parsed.pcsPerLayer));
        setRows(parsed.rows);
      }
    } catch {
      // ignore corrupted draft
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ lotNo, fabricName, unit, pcsPerLayer, rows })
      );
    } catch {
      // ignore storage errors
    }
  }, [lotNo, fabricName, unit, pcsPerLayer, rows]);

  const multiplier = Math.max(1, Number(pcsPerLayer) || 1);

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const qty = Math.max(0, Number(r.qty) || 0);
      const layers = Math.max(0, Number(r.layers) || 0);
      const extra = Math.max(0, Number(r.extra) || 0);
      const pcs = layers * multiplier + extra;
      const avg = pcs > 0 && qty > 0 ? qty / pcs : 0;
      return { ...r, qtyNum: qty, layersNum: layers, extraNum: extra, pcs, avg };
    });
  }, [rows, multiplier]);

  const colorSummary = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; rolls: number; totalQty: number; totalPcs: number }
    >();
    for (const r of computedRows) {
      const cleanName = r.color.trim();
      if (!cleanName || (r.qtyNum <= 0 && r.pcs <= 0)) continue;
      const key = cleanName.toLowerCase();
      const prev = map.get(key) || {
        key,
        label: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        rolls: 0,
        totalQty: 0,
        totalPcs: 0,
      };
      prev.rolls += 1;
      prev.totalQty += r.qtyNum;
      prev.totalPcs += r.pcs;
      map.set(key, prev);
    }

    const list = Array.from(map.values())
      .map((item) => ({
        ...item,
        avg: item.totalPcs > 0 ? item.totalQty / item.totalPcs : 0,
      }))
      .filter((item) => item.totalQty > 0 && item.totalPcs > 0)
      .sort((a, b) => a.avg - b.avg);

    const bestAvg = list.length > 0 ? list[0].avg : 0;
    const worstAvg = list.length > 0 ? list[list.length - 1].avg : 0;

    return { list, bestAvg, worstAvg };
  }, [computedRows]);

  const totals = useMemo(() => {
    const valid = computedRows.filter((r) => r.qtyNum > 0 || r.pcs > 0);
    const totalQty = valid.reduce((s, r) => s + r.qtyNum, 0);
    const totalPcs = valid.reduce((s, r) => s + r.pcs, 0);
    const overallAvg = totalPcs > 0 ? totalQty / totalPcs : 0;
    return { rolls: valid.length, totalQty, totalPcs, overallAvg };
  }, [computedRows]);

  const updateRow = (id: string, field: keyof RollRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = (color = '') => {
    setRows((prev) => [...prev, createRow(color)]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => (prev.length === 1 ? [createRow()] : prev.filter((r) => r.id !== id)));
  };

  const handleReset = () => {
    setLotNo('');
    setFabricName('');
    setRows([createRow()]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  const handleExportCsv = () => {
    if (colorSummary.list.length === 0) return;
    const header = ['Color', 'Rolls', `Total (${unit})`, 'Total Pcs', `Avg (${unit}/pc)`, `Diff vs Best`, 'Status'];
    const body = colorSummary.list.map((c, idx) => {
      const diff = c.avg - colorSummary.bestAvg;
      const status =
        colorSummary.list.length === 1
          ? 'Only Color'
          : idx === 0
          ? 'Best (Lowest)'
          : idx === colorSummary.list.length - 1
          ? 'High (Most Used)'
          : 'Normal';
      return [
        c.label,
        c.rolls,
        c.totalQty.toFixed(2),
        c.totalPcs,
        c.avg.toFixed(2),
        diff === 0 ? '0.00' : `+${diff.toFixed(2)}`,
        status,
      ];
    });
    const csv = [header, ...body]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `color-avg-${lotNo || 'lot'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWhatsAppShare = () => {
    if (colorSummary.list.length === 0) return;
    const lines = [
      `*COLOR-WISE AVERAGE REPORT*${lotNo ? ` — Lot #${lotNo}` : ''}`,
      fabricName ? `Fabric: ${fabricName}` : '',
      `Total: ${totals.totalQty.toFixed(2)} ${unit} ÷ ${totals.totalPcs} pcs = *${totals.overallAvg.toFixed(2)} ${unit}/pc*`,
      '',
      ...colorSummary.list.map((c, idx) => {
        const tag =
          colorSummary.list.length > 1 && idx === 0
            ? '🟢 Best'
            : colorSummary.list.length > 1 && idx === colorSummary.list.length - 1
            ? '🔴 High'
            : '🟡';
        return `${tag} *${c.label}*: ${c.totalQty} ${unit} / ${c.totalPcs} pcs = *${c.avg.toFixed(2)} ${unit}/pc*`;
      }),
    ].filter(Boolean);
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="px-4 sm:px-6 pb-10 pt-4 space-y-5">
      {/* Header & Lot Settings */}
      <div className="rounded-2xl border bg-white p-4 sm:p-5 space-y-4" style={{ borderColor: '#e5e7eb' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900">Color-Wise Average Calculator</h2>
              <p className="text-[11px] text-slate-500">
                Enter each roll color, {unit}, layers &amp; extra pcs — automatically finds best &amp; highest consumption colors
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-600 hover:bg-slate-50"
              style={{ borderColor: '#e5e7eb' }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={colorSummary.list.length === 0}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              style={{ borderColor: '#e5e7eb' }}
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              disabled={colorSummary.list.length === 0}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" /> WhatsApp
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Lot # (Optional)</label>
            <input
              value={lotNo}
              onChange={(e) => setLotNo(e.target.value)}
              placeholder="e.g. 121"
              className="w-full px-3 py-2 rounded-xl border font-bold"
              style={{ borderColor: '#e5e7eb' }}
            />
          </div>
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Fabric Name</label>
            <input
              value={fabricName}
              onChange={(e) => setFabricName(e.target.value)}
              placeholder="e.g. Laser Linen"
              className="w-full px-3 py-2 rounded-xl border font-semibold"
              style={{ borderColor: '#e5e7eb' }}
            />
          </div>
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Unit</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'yad' | 'mtr' | 'kg')}
              className="w-full px-3 py-2 rounded-xl border font-bold bg-white"
              style={{ borderColor: '#e5e7eb' }}
            >
              <option value="yad">Yard (yad)</option>
              <option value="mtr">Meters (mtr)</option>
              <option value="kg">Kilograms (kg)</option>
            </select>
          </div>
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 block">Pcs per Layer</label>
            <input
              type="number"
              min={1}
              value={pcsPerLayer}
              onChange={(e) => setPcsPerLayer(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border font-black text-indigo-700"
              style={{ borderColor: '#e5e7eb' }}
            />
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border bg-white p-4" style={{ borderColor: '#e5e7eb' }}>
          <div className="text-[11px] font-semibold text-slate-500">Total Rolls</div>
          <div className="text-xl font-black text-slate-900 mt-0.5">{totals.rolls}</div>
        </div>
        <div className="rounded-2xl border bg-white p-4" style={{ borderColor: '#e5e7eb' }}>
          <div className="text-[11px] font-semibold text-slate-500">Total Fabric ({unit})</div>
          <div className="text-xl font-black text-indigo-700 mt-0.5">
            {totals.totalQty.toLocaleString('en-IN', { maximumFractionDigits: 2 })} {unit}
          </div>
        </div>
        <div className="rounded-2xl border bg-white p-4" style={{ borderColor: '#e5e7eb' }}>
          <div className="text-[11px] font-semibold text-slate-500">Total Pcs Cut</div>
          <div className="text-xl font-black text-slate-900 mt-0.5">{totals.totalPcs.toLocaleString('en-IN')} pcs</div>
        </div>
        <div className="rounded-2xl border bg-emerald-50 p-4" style={{ borderColor: '#a7f3d0' }}>
          <div className="text-[11px] font-bold text-emerald-800">Overall Lot Avg</div>
          <div className="text-xl font-black text-emerald-700 mt-0.5">
            {totals.overallAvg > 0 ? `${totals.overallAvg.toFixed(2)} ${unit}/pc` : '—'}
          </div>
        </div>
      </div>

      {/* Best vs Worst Callout */}
      {colorSummary.list.length > 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border bg-emerald-50 border-emerald-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Best Average (Sabse Kam Fabric)</div>
              <div className="text-base font-black text-emerald-950">
                {colorSummary.list[0].label} — {colorSummary.list[0].avg.toFixed(2)} {unit}/pc
              </div>
              <div className="text-[11px] text-emerald-700">
                {colorSummary.list[0].totalQty} {unit} in {colorSummary.list[0].totalPcs} pcs ({colorSummary.list[0].rolls} rolls)
              </div>
            </div>
          </div>
          <div className="rounded-2xl border bg-rose-50 border-rose-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-rose-800 uppercase tracking-wider">Highest Consumption (Jada Fabric)</div>
              <div className="text-base font-black text-rose-950">
                {colorSummary.list[colorSummary.list.length - 1].label} — {colorSummary.list[colorSummary.list.length - 1].avg.toFixed(2)} {unit}/pc
              </div>
              <div className="text-[11px] text-rose-700">
                +{(colorSummary.worstAvg - colorSummary.bestAvg).toFixed(2)} {unit}/pc extra vs {colorSummary.list[0].label}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Roll Entry Table */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#f3f4f6' }}>
          <div>
            <div className="text-sm font-bold text-slate-900">Roll-Wise Cutting Entries ({rows.length})</div>
            <div className="text-[11px] text-slate-500">Same color in multiple rolls is automatically combined below</div>
          </div>
          <button
            type="button"
            onClick={() => handleAddRow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
          >
            <Plus className="w-3.5 h-3.5" /> Add Roll
          </button>
        </div>

        {/* Quick Color Chips */}
        <div className="px-4 sm:px-5 py-2.5 border-b bg-slate-50/70 flex flex-wrap items-center gap-1.5" style={{ borderColor: '#f3f4f6' }}>
          <span className="text-[10px] font-bold text-slate-500 uppercase mr-1">Quick Add:</span>
          {QUICK_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => handleAddRow(c)}
              className="px-2.5 py-1 rounded-full border bg-white text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition"
              style={{ borderColor: '#e5e7eb' }}
            >
              + {c}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[600px]">
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase text-[10px]">#</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase text-[10px]">Color</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase text-[10px]">Qty ({unit})</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase text-[10px]">Layers (×{multiplier})</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase text-[10px]">Extra Pcs</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-500 uppercase text-[10px]">Total Pcs</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-500 uppercase text-[10px]">Avg ({unit}/pc)</th>
                <th className="px-3 py-2.5 text-center font-semibold text-slate-500 uppercase text-[10px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {computedRows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2 font-mono text-slate-400">{idx + 1}</td>
                  <td className="px-3 py-2">
                    <input
                      value={row.color}
                      onChange={(e) => updateRow(row.id, 'color', e.target.value)}
                      placeholder="e.g. Black"
                      className="w-32 sm:w-36 px-2.5 py-1.5 rounded-lg border font-semibold bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={row.qty}
                      onChange={(e) => updateRow(row.id, 'qty', e.target.value)}
                      placeholder="e.g. 70"
                      className="w-24 px-2.5 py-1.5 rounded-lg border font-bold bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      value={row.layers}
                      onChange={(e) => updateRow(row.id, 'layers', e.target.value)}
                      placeholder="e.g. 13"
                      className="w-20 px-2.5 py-1.5 rounded-lg border font-bold bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      value={row.extra}
                      onChange={(e) => updateRow(row.id, 'extra', e.target.value)}
                      placeholder="0"
                      className="w-16 px-2.5 py-1.5 rounded-lg border bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-black text-slate-900">
                    {row.pcs > 0 ? `${row.pcs} pcs` : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-indigo-700">
                    {row.avg > 0 ? `${row.avg.toFixed(2)}` : '—'}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      title="Remove roll"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Color-Wise Combined Summary */}
      <div className="rounded-2xl border bg-white overflow-hidden" style={{ borderColor: '#e5e7eb' }}>
        <div className="px-4 sm:px-5 py-3.5 border-b" style={{ borderColor: '#f3f4f6' }}>
          <div className="text-sm font-bold text-slate-900">Color-Wise Average Comparison ({colorSummary.list.length} colors)</div>
          <div className="text-[11px] text-slate-500">Sorted from lowest consumption (best saving) to highest</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">Color</th>
                <th className="px-4 py-3 text-center font-semibold text-slate-500 uppercase text-[10px]">Rolls</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Total ({unit})</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Total Pcs</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Avg ({unit}/pc)</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">vs Best</th>
                <th className="px-4 py-3 text-center font-semibold text-slate-500 uppercase text-[10px]">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {colorSummary.list.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Enter roll color, {unit}, and layers above to see live color-wise average
                  </td>
                </tr>
              ) : (
                colorSummary.list.map((c, idx) => {
                  const isBest = colorSummary.list.length > 1 && idx === 0;
                  const isWorst = colorSummary.list.length > 1 && idx === colorSummary.list.length - 1;
                  const diff = c.avg - colorSummary.bestAvg;
                  return (
                    <tr key={c.key} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{c.label}</td>
                      <td className="px-4 py-3 text-center text-slate-500">{c.rolls}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-700">{c.totalQty.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-700">{c.totalPcs.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-right font-black text-indigo-700">{c.avg.toFixed(2)} {unit}/pc</td>
                      <td className="px-4 py-3 text-right font-semibold" style={{ color: diff === 0 ? '#16a34a' : isWorst ? '#dc2626' : '#64748b' }}>
                        {diff === 0 ? 'Best' : `+${diff.toFixed(2)}`}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            background: isBest ? '#dcfce7' : isWorst ? '#fee2e2' : '#fef9c3',
                            color: isBest ? '#15803d' : isWorst ? '#b91c1c' : '#854d0e',
                          }}
                        >
                          {isBest ? '🟢 Best' : isWorst ? '🔴 High' : '🟡 Normal'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
