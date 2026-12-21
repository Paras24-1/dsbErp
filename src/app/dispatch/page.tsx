'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import ErpGate from '@/components/ErpGate';
import { useAuth } from '@/context/AuthContext';
import {
  Package, Truck, Printer, Plus, Search, CheckCircle2,
  Building2, CreditCard, RefreshCw, Factory, IndianRupee,
  Wallet, X
} from 'lucide-react';

interface ChallanItem {
  product_name: string;
  qty: number;
  rate: number;
  amount: number;
}

interface Challan {
  id: string;
  order_id: string;
  bag_number: number;
  total_bags_for_order: number;
  date: string;
  party_name: string;
  party_city: string;
  factory_name: string;
  transport_name: string;
  items: ChallanItem[];
  bag_pcs: number;
  bag_value: number;
  approx_weight_kg: number;
  status: string;
}

interface Party {
  id: string;
  name: string;
  city: string;
  state: string;
  phone: string;
  transport: string;
  total_ordered: number;
  total_dispatched: number;
  total_received: number;
  balance_due: number;
}

interface LedgerTxn {
  id: string;
  date: string;
  party_name: string;
  type: string;
  description: string;
  ref: string;
  debit: number;
  credit: number;
  payment_mode: string;
}

interface ProductionLot {
  lot_no: number;
  code: string;
  size?: string;
  received_qty?: number;
  warehouse_recd_qty?: number;
  shop_recd_qty?: number;
  pieces?: number;
  stitching_rate?: number;
  received_date?: string;
  date?: string;
}

interface DirectPurchase {
  id: string;
  date: string;
  product_name: string;
  supplier: string;
  location?: 'Warehouse' | 'Shop';
  qty: number;
  rate: number;
  total_amount: number;
  notes: string;
}

interface StockTransfer {
  id: string;
  date: string;
  product_name: string;
  from_location: 'Warehouse' | 'Shop';
  to_location: 'Warehouse' | 'Shop';
  qty: number;
  notes: string;
}

interface DirectSupplier {
  id: string;
  name: string;
  phone?: string;
  city?: string;
}

interface CustomerGr {
  id: string;
  date: string;
  party_name: string;
  product_name: string;
  qty: number;
  rate: number;
  amount: number;
  location: 'Warehouse' | 'Shop';
  notes: string;
}

const NAV_ITEMS = [
  { id: 'inventory' as const, label: 'Inventory', icon: Package },
  { id: 'dispatch' as const, label: 'Party Dispatch', icon: Truck },
  { id: 'accounting' as const, label: 'Party Accounts', icon: Wallet },
];

export default function DispatchPortalPage() {
  const { canEdit, canPay, canDelete } = useAuth();
  const [activeView, setActiveView] = useState<'inventory' | 'dispatch' | 'accounting'>('dispatch');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [challans, setChallans] = useState<Challan[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [ledger, setLedger] = useState<LedgerTxn[]>([]);
  const [lots, setLots] = useState<ProductionLot[]>([]);
  const [directPurchases, setDirectPurchases] = useState<DirectPurchase[]>([]);
  const [stockTransfers, setStockTransfers] = useState<StockTransfer[]>([]);
  const [directSuppliers, setDirectSuppliers] = useState<DirectSupplier[]>([]);
  const [customerGrs, setCustomerGrs] = useState<CustomerGr[]>([]);
  const [contractorPaidTotal, setContractorPaidTotal] = useState<number>(0);
  const [fabricCashPaidTotal, setFabricCashPaidTotal] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [dispatchPartyFilter, setDispatchPartyFilter] = useState('ALL');
  const [dispatchPayFilter, setDispatchPayFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [accountStatusFilter, setAccountStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');

  // Party-Wise Dispatch Form
  const [dispatchParty, setDispatchParty] = useState('');
  const [useNewParty, setUseNewParty] = useState(false);
  const [newPartyName, setNewPartyName] = useState('');
  const [newPartyCity, setNewPartyCity] = useState('');
  const [newPartyTransport, setNewPartyTransport] = useState('');
  const [dispatchProduct, setDispatchProduct] = useState('');
  const [useCustomProduct, setUseCustomProduct] = useState(false);
  const [dispatchQty, setDispatchQty] = useState('');
  const [dispatchRate, setDispatchRate] = useState('');
  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().slice(0, 10));
  const [isCreatingChallan, setIsCreatingChallan] = useState(false);

  // Direct Purchase (Ready Goods) Modal
  const [showDirectPurchaseModal, setShowDirectPurchaseModal] = useState(false);
  const [dpProduct, setDpProduct] = useState('');
  const [dpSupplier, setDpSupplier] = useState('');
  const [useNewDpSupplier, setUseNewDpSupplier] = useState(false);
  const [dpNewSupplierName, setDpNewSupplierName] = useState('');
  const [dpLocation, setDpLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');
  const [dpQty, setDpQty] = useState('');
  const [dpRate, setDpRate] = useState('');
  const [dpDate, setDpDate] = useState(new Date().toISOString().slice(0, 10));
  const [dpNotes, setDpNotes] = useState('');
  const [isSavingDp, setIsSavingDp] = useState(false);

  // Stock Transfer (Warehouse <-> Shop) Modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [trProduct, setTrProduct] = useState('');
  const [trDirection, setTrDirection] = useState<'WH_TO_SHOP' | 'SHOP_TO_WH'>('WH_TO_SHOP');
  const [trQty, setTrQty] = useState('');
  const [trDate, setTrDate] = useState(new Date().toISOString().slice(0, 10));
  const [trNotes, setTrNotes] = useState('');
  const [isSavingTransfer, setIsSavingTransfer] = useState(false);
  const [dispatchLocation, setDispatchLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');

  // Customer GR (Goods Return from Party) Modal
  const [showCustomerGrModal, setShowCustomerGrModal] = useState(false);
  const [cgrParty, setCgrParty] = useState('');
  const [cgrProduct, setCgrProduct] = useState('');
  const [cgrQty, setCgrQty] = useState('');
  const [cgrRate, setCgrRate] = useState('');
  const [cgrLocation, setCgrLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');
  const [cgrDate, setCgrDate] = useState(new Date().toISOString().slice(0, 10));
  const [cgrNotes, setCgrNotes] = useState('');
  const [isSavingCgr, setIsSavingCgr] = useState(false);

  // Printable Challan Modal
  const [activePrintChallan, setActivePrintChallan] = useState<Challan | null>(null);

  // Accounting Payment Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPartyForPay, setSelectedPartyForPay] = useState<Party | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('NEFT/UPI');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [salesRes, lotsRes, workersRes, fabRes] = await Promise.all([
        fetch('/api/production/sales').then((r) => r.json()),
        fetch('/api/production/lots').then((r) => r.json()),
        fetch('/api/production/workers').then((r) => r.json()),
        fetch('/api/production/fabric').then((r) => r.json()),
      ]);
      if (salesRes.success) {
        const fetchedParties: Party[] = salesRes.data.parties || [];
        setChallans(salesRes.data.challans || []);
        setParties(fetchedParties);
        setLedger(salesRes.data.accounting_ledger || []);
        setDirectPurchases(salesRes.data.direct_purchases || []);
        setStockTransfers(salesRes.data.stock_transfers || []);
        setDirectSuppliers(salesRes.data.direct_suppliers || []);
        setCustomerGrs(salesRes.data.customer_grs || []);
        if (!dispatchParty && fetchedParties.length > 0) {
          setDispatchParty(fetchedParties[0].name);
        }
      }
      if (lotsRes.success) {
        setLots(lotsRes.lots || []);
      }
      if (workersRes.success) {
        const paidCash = (workersRes.payments || [])
          .filter((p: any) => (p.mode || 'Cash') === 'Cash')
          .reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0);
        setContractorPaidTotal(paidCash);
      }
      if (fabRes.success) {
        const fabCash = (fabRes.fabricPayments || [])
          .filter((p: any) => (p.mode || 'Cash') === 'Cash')
          .reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0);
        setFabricCashPaidTotal(fabCash);
      }
    } catch (err) {
      console.error('Failed to fetch dispatch data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Build ready inventory (Warehouse vs Shop) from received job-work lots + direct purchases + transfers minus dispatched challans
  const inventoryRows = useMemo(() => {
    const dispatchedWh: Record<string, number> = {};
    const dispatchedShop: Record<string, number> = {};
    challans.forEach((ch: any) => {
      const loc = ch.dispatch_location === 'Shop' ? 'Shop' : 'Warehouse';
      (ch.items || []).forEach((it: any) => {
        const key = (it.product_name || '').trim().toUpperCase();
        if (!key) return;
        if (loc === 'Shop') dispatchedShop[key] = (dispatchedShop[key] || 0) + (Number(it.qty) || 0);
        else dispatchedWh[key] = (dispatchedWh[key] || 0) + (Number(it.qty) || 0);
      });
    });

    const map: Record<
      string,
      {
        code: string;
        factoryPcs: number;
        directPcs: number;
        readyPcs: number;
        whRaw: number;
        shopRaw: number;
        dispatchedPcs: number;
        availableWh: number;
        availableShop: number;
        availablePcs: number;
        lotsCount: number;
      }
    > = {};

    const ensure = (code: string) => {
      if (!map[code]) {
        map[code] = {
          code,
          factoryPcs: 0,
          directPcs: 0,
          readyPcs: 0,
          whRaw: 0,
          shopRaw: 0,
          dispatchedPcs: (dispatchedWh[code] || 0) + (dispatchedShop[code] || 0),
          availableWh: 0,
          availableShop: 0,
          availablePcs: 0,
          lotsCount: 0,
        };
      }
      return map[code];
    };

    lots.forEach((l) => {
      const recd = Number(l.received_qty ?? l.pieces) || 0;
      if (recd <= 0) return;
      const code = (l.code || 'GENERAL').trim().toUpperCase();
      const row = ensure(code);
      const wh = l.warehouse_recd_qty !== undefined ? Number(l.warehouse_recd_qty) || 0 : recd;
      const sh = Number(l.shop_recd_qty) || 0;
      row.factoryPcs += recd;
      row.readyPcs += recd;
      row.whRaw += wh;
      row.shopRaw += sh;
      row.lotsCount += 1;
    });

    directPurchases.forEach((dp) => {
      const q = Number(dp.qty) || 0;
      if (q <= 0) return;
      const code = (dp.product_name || 'READY-GOODS').trim().toUpperCase();
      const row = ensure(code);
      row.directPcs += q;
      row.readyPcs += q;
      if (dp.location === 'Shop') row.shopRaw += q;
      else row.whRaw += q;
    });

    stockTransfers.forEach((tr) => {
      const q = Number(tr.qty) || 0;
      if (q <= 0) return;
      const code = (tr.product_name || '').trim().toUpperCase();
      if (!code) return;
      const row = ensure(code);
      if (tr.from_location === 'Warehouse' && tr.to_location === 'Shop') {
        row.whRaw -= q;
        row.shopRaw += q;
      } else if (tr.from_location === 'Shop' && tr.to_location === 'Warehouse') {
        row.shopRaw -= q;
        row.whRaw += q;
      }
    });

    customerGrs.forEach((gr) => {
      const q = Number(gr.qty) || 0;
      if (q <= 0) return;
      const code = (gr.product_name || '').trim().toUpperCase();
      if (!code) return;
      const row = ensure(code);
      row.readyPcs += q;
      if (gr.location === 'Shop') row.shopRaw += q;
      else row.whRaw += q;
    });

    return Object.values(map)
      .map((row) => {
        const avWh = Math.max(0, row.whRaw - (dispatchedWh[row.code] || 0));
        const avShop = Math.max(0, row.shopRaw - (dispatchedShop[row.code] || 0));
        return {
          ...row,
          availableWh: avWh,
          availableShop: avShop,
          availablePcs: avWh + avShop,
        };
      })
      .sort((a, b) => b.availablePcs - a.availablePcs);
  }, [lots, directPurchases, stockTransfers, customerGrs, challans]);

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return inventoryRows;
    return inventoryRows.filter((r) => r.code.toLowerCase().includes(q));
  }, [inventoryRows, inventorySearch]);

  const totalAvailablePcs = useMemo(
    () => inventoryRows.reduce((s, r) => s + r.availablePcs, 0),
    [inventoryRows]
  );
  const totalDispatchedPcs = useMemo(
    () => challans.reduce((s, c) => s + (Number(c.bag_pcs) || 0), 0),
    [challans]
  );
  const totalDispatchedValue = useMemo(
    () => parties.reduce((s, p) => s + (Number(p.total_dispatched) || 0), 0),
    [parties]
  );
  const totalCollectedValue = useMemo(
    () => parties.reduce((s, p) => s + (Number(p.total_received) || 0), 0),
    [parties]
  );
  const totalReceivableValue = useMemo(
    () => parties.reduce((s, p) => s + (Number(p.balance_due) || 0), 0),
    [parties]
  );

  const filteredChallans = useMemo(() => {
    if (dispatchPartyFilter === 'ALL') return challans;
    return challans.filter(
      (c) => (c.party_name || '').trim().toLowerCase() === dispatchPartyFilter.trim().toLowerCase()
    );
  }, [challans, dispatchPartyFilter]);

  const handleDispatchToParty = async (e: React.FormEvent) => {
    e.preventDefault();
    const partyName = (useNewParty ? newPartyName : dispatchParty).trim();
    const productCode = dispatchProduct.trim().toUpperCase();
    const qty = Math.max(0, Number(dispatchQty) || 0);
    const rate = Math.max(0, Number(dispatchRate) || 0);

    if (!partyName) {
      showToast('Select or enter a Party name');
      return;
    }
    if (!productCode || qty <= 0) {
      showToast('Enter product code and quantity greater than 0');
      return;
    }

    const matchedParty = parties.find((p) => p.name.toLowerCase() === partyName.toLowerCase());
    const amount = qty * rate;
    const nextChallanNo = challans.reduce((max, c: any) => {
      const m = /^CH-(\d+)$/.exec(String(c.id || ''));
      const n = m && m[1].length <= 3 ? Number(m[1]) : 0;
      return Math.max(max, Number(c.serial_no) || n);
    }, 0) + 1;
    const challanId = `CH-${String(nextChallanNo).padStart(3, '0')}`;

    const newChallan: Challan = {
      id: challanId,
      order_id: 'DIRECT',
      bag_number: challans.length + 1,
      total_bags_for_order: 1,
      date: dispatchDate || new Date().toISOString().slice(0, 10),
      party_name: partyName,
      party_city: (useNewParty ? newPartyCity : matchedParty?.city) || 'Ludhiana',
      factory_name: 'DS Bajaj & Sons (Main Unit)',
      transport_name: (useNewParty ? newPartyTransport : matchedParty?.transport) || 'Direct Dispatch',
      items: [{ product_name: productCode, qty, rate, amount }],
      bag_pcs: qty,
      bag_value: amount,
      approx_weight_kg: Number((qty * 0.4).toFixed(1)),
      status: 'Dispatched',
      dispatch_location: dispatchLocation,
    } as any;

    setIsCreatingChallan(true);
    try {
      const res = await fetch('/api/production/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_challan', challan: newChallan }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Dispatched ${qty} pcs of ${productCode} to ${partyName}!`);
        setDispatchQty('');
        setDispatchRate('');
        if (useNewParty) {
          setDispatchParty(partyName);
          setUseNewParty(false);
          setNewPartyName('');
          setNewPartyCity('');
          setNewPartyTransport('');
        }
        setActivePrintChallan(newChallan);
        await fetchData();
      } else {
        showToast(json.error || 'Failed to dispatch');
      }
    } catch {
      showToast('Failed to dispatch product');
    } finally {
      setIsCreatingChallan(false);
    }
  };

  const handleSaveDirectPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = dpProduct.trim().toUpperCase();
    const supplier = (useNewDpSupplier || directSuppliers.length === 0 ? dpNewSupplierName : dpSupplier).trim() || 'Direct Market Purchase';
    const qty = Math.max(0, Number(dpQty) || 0);
    const rate = Math.max(0, Number(dpRate) || 0);
    if (!product || qty <= 0) {
      showToast('Enter product code and quantity > 0');
      return;
    }
    setIsSavingDp(true);
    try {
      const res = await fetch('/api/production/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_direct_purchase',
          product_name: product,
          supplier,
          location: dpLocation,
          qty,
          rate,
          date: dpDate,
          notes: dpNotes.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Added ${qty} pcs of ${product} to ${dpLocation}!`);
        setShowDirectPurchaseModal(false);
        setDpProduct('');
        setDpSupplier('');
        setUseNewDpSupplier(false);
        setDpNewSupplierName('');
        setDpQty('');
        setDpRate('');
        setDpNotes('');
        await fetchData();
      } else {
        showToast(json.error || 'Could not save direct purchase');
      }
    } finally {
      setIsSavingDp(false);
    }
  };

  const handleSaveStockTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = trProduct.trim().toUpperCase();
    const qty = Math.max(0, Number(trQty) || 0);
    if (!product || qty <= 0) {
      showToast('Select product and quantity > 0');
      return;
    }
    const fromLocation = trDirection === 'WH_TO_SHOP' ? 'Warehouse' : 'Shop';
    const toLocation = fromLocation === 'Warehouse' ? 'Shop' : 'Warehouse';
    setIsSavingTransfer(true);
    try {
      const res = await fetch('/api/production/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_transfer',
          product_name: product,
          from_location: fromLocation,
          to_location: toLocation,
          qty,
          date: trDate,
          notes: trNotes.trim() || `${fromLocation} → ${toLocation}`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Transferred ${qty} pcs of ${product} (${fromLocation} → ${toLocation})`);
        setShowTransferModal(false);
        setTrQty('');
        setTrNotes('');
        await fetchData();
      } else {
        showToast(json.error || 'Could not save stock transfer');
      }
    } finally {
      setIsSavingTransfer(false);
    }
  };

  const handleSaveCustomerGr = async (e: React.FormEvent) => {
    e.preventDefault();
    const partyName = cgrParty.trim();
    const product = cgrProduct.trim().toUpperCase();
    const qty = Math.max(0, Number(cgrQty) || 0);
    const rate = Math.max(0, Number(cgrRate) || 0);
    if (!partyName || !product || qty <= 0) {
      showToast('Select party, product, and return qty > 0');
      return;
    }
    setIsSavingCgr(true);
    try {
      const res = await fetch('/api/production/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_customer_gr',
          party_name: partyName,
          product_name: product,
          qty,
          rate,
          location: cgrLocation,
          date: cgrDate,
          notes: cgrNotes.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Customer GR recorded: ${qty} pcs ${product} returned by ${partyName} → ${cgrLocation}`);
        setShowCustomerGrModal(false);
        setCgrQty('');
        setCgrRate('');
        setCgrNotes('');
        await fetchData();
      } else {
        showToast(json.error || 'Could not record customer GR');
      }
    } finally {
      setIsSavingCgr(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartyForPay || !paymentAmount) return;

    const res = await fetch('/api/production/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_payment',
        payment: {
          party_name: selectedPartyForPay.name,
          amount: Number(paymentAmount),
          payment_mode: paymentMode,
          ref: paymentRef || 'Direct Receipt',
          description: paymentNotes || `Payment received from ${selectedPartyForPay.name}`,
          date: new Date().toISOString().slice(0, 10),
        },
      }),
    });
    const json = await res.json();
    if (json.success) {
      setShowPaymentModal(false);
      setPaymentAmount('');
      setPaymentRef('');
      setPaymentNotes('');
      showToast(`Recorded ₹${Number(paymentAmount).toLocaleString('en-IN')} from ${selectedPartyForPay.name}`);
      await fetchData();
    }
  };

  const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
    inventory: { title: 'Ready Inventory', subtitle: `${totalAvailablePcs.toLocaleString('en-IN')} pcs available to dispatch` },
    dispatch: { title: 'Party-Wise Dispatch', subtitle: `${challans.length} dispatches · ${totalDispatchedPcs.toLocaleString('en-IN')} pcs dispatched` },
    accounting: { title: 'Party Accounts & Ledger', subtitle: `₹${totalReceivableValue.toLocaleString('en-IN')} net receivable` },
  };
  const currentPage = PAGE_TITLES[activeView];

  return (
    <ErpGate
      pageTitle="Inventory, Dispatch & Party Accounts"
      pageSubtitle="Ready Stock, Party-Wise Dispatch & Party Ledgers"
      requiredRole="manager"
      disallowContractor
    >
      <div className="flex h-screen overflow-hidden" style={{ background: '#F0F2F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
        {toast && (
          <div className="fixed top-5 right-5 z-[300] flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        {/* LEFT SIDEBAR */}
        <aside
          className="flex flex-col h-full fixed left-0 top-0 z-50 transition-all duration-300 print:hidden"
          style={{
            width: sidebarCollapsed ? 64 : 240,
            background: '#0a0e1a',
            borderRight: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center justify-between px-4 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                  <Truck className="w-4 h-4 text-white" />
                </div>
                <div>
                  <div className="text-white font-bold text-sm tracking-tight leading-none">Dispatch Hub</div>
                  <div className="text-[10px] font-medium mt-0.5" style={{ color: '#6b7280' }}>Inventory &amp; Party Accounts</div>
                </div>
              </div>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
            >
              <Truck className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
            {!sidebarCollapsed && (
              <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#374151' }}>
                Modules
              </div>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className="w-full flex items-center rounded-xl transition-all duration-150"
                  style={{
                    padding: sidebarCollapsed ? '10px 12px' : '9px 12px',
                    background: isActive ? 'rgba(99,102,241,0.15)' : 'transparent',
                    borderLeft: isActive ? '2px solid #6366f1' : '2px solid transparent',
                  }}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" style={{ color: isActive ? '#a5b4fc' : '#6b7280' }} />
                  {!sidebarCollapsed && (
                    <span className="ml-3 text-sm font-medium" style={{ color: isActive ? '#c7d2fe' : '#9ca3af' }}>
                      {item.label}
                    </span>
                  )}
                  {isActive && !sidebarCollapsed && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: '#6366f1' }} />
                  )}
                </button>
              );
            })}

            <div className="pt-4 pb-2">
              <div className="border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }} />
            </div>

            <Link
              href="/production"
              className="w-full flex items-center rounded-xl transition-all duration-150"
              style={{ padding: sidebarCollapsed ? '10px 12px' : '9px 12px' }}
            >
              <Factory className="w-4 h-4 flex-shrink-0" style={{ color: '#6b7280' }} />
              {!sidebarCollapsed && <span className="ml-3 text-sm font-medium" style={{ color: '#9ca3af' }}>Factory Production</span>}
            </Link>
          </nav>
        </aside>

        {/* MAIN CONTENT */}
        <main
          className="flex-1 flex flex-col h-full overflow-y-auto"
          style={{ marginLeft: sidebarCollapsed ? 64 : 240, transition: 'margin 0.3s' }}
        >
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-3.5 border-b print:hidden" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
            <div>
              <h1 className="text-base font-bold text-slate-900">{currentPage.title}</h1>
              <p className="text-xs text-slate-500 mt-0.5">{currentPage.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!canEdit && !canPay && !canDelete && (
                <div className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                  <span>View Only</span>
                </div>
              )}
              {canEdit && (
                <>
                  <button
                    onClick={() => {
                      if (!cgrParty && parties.length > 0) setCgrParty(parties[0].name);
                      if (!cgrProduct && inventoryRows.length > 0) setCgrProduct(inventoryRows[0].code);
                      setShowCustomerGrModal(true);
                    }}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition hover:bg-rose-50"
                    style={{ borderColor: '#fecdd3', color: '#be123c' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Customer GR (Return)
                  </button>
                  <button
                    onClick={() => {
                      if (!trProduct && inventoryRows.length > 0) setTrProduct(inventoryRows[0].code);
                      setShowTransferModal(true);
                    }}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb', color: '#0f172a' }}
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                    Stock Transfer (Shop ↔ Warehouse)
                  </button>
                  <button
                    onClick={() => setShowDirectPurchaseModal(true)}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb', color: '#0f172a' }}
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-600" />
                    Direct Purchase (Ready Goods)
                  </button>
                  <button
                    onClick={() => setActiveView('dispatch')}
                    className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl text-white transition"
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Dispatch to Party
                  </button>
                </>
              )}
              <button
                onClick={fetchData}
                className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border transition hover:bg-slate-50"
                style={{ borderColor: '#e5e7eb', color: '#6b7280' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* KPI Row */}
          {!loading && (
            <div className="px-6 pt-5 pb-2 grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
              {[
                { label: 'Ready Inventory', value: `${totalAvailablePcs.toLocaleString('en-IN')} pcs`, icon: Package, color: '#10b981', bg: '#f0fdf4' },
                { label: 'Total Dispatched', value: `₹${totalDispatchedValue.toLocaleString('en-IN')}`, icon: Truck, color: '#6366f1', bg: '#eef2ff' },
                { label: 'Collected', value: `₹${totalCollectedValue.toLocaleString('en-IN')}`, icon: CheckCircle2, color: '#0ea5e9', bg: '#f0f9ff' },
                { label: 'Party Receivable', value: `₹${totalReceivableValue.toLocaleString('en-IN')}`, icon: IndianRupee, color: '#f59e0b', bg: '#fffbeb' },
              ].map((kpi, i) => {
                const Icon = kpi.icon;
                return (
                  <div key={i} className="rounded-2xl p-4 border bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: kpi.bg }}>
                        <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                      </div>
                    </div>
                    <div className="text-xl font-black text-slate-900">{kpi.value}</div>
                    <div className="text-xs text-slate-500 mt-0.5 font-medium">{kpi.label}</div>
                  </div>
                );
              })}
            </div>
          )}

          {loading && (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center animate-pulse" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                  <Truck className="w-6 h-6 text-white" />
                </div>
                <div className="text-sm font-semibold text-slate-700">Loading Inventory &amp; Party Accounts…</div>
              </div>
            </div>
          )}

          {/* VIEW 1: INVENTORY */}
          {!loading && activeView === 'inventory' && (
            <div className="px-6 pb-8 pt-4 space-y-4">
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Ready Warehouse Inventory ({filteredInventory.length} designs)</div>
                    <div className="text-xs text-slate-500">Click &ldquo;Dispatch to Party&rdquo; on any product to send stock</div>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={inventorySearch}
                      onChange={(e) => setInventorySearch(e.target.value)}
                      placeholder="Search design code…"
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl border outline-none"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Design / Product', 'Source', 'Warehouse', 'Shop', 'Dispatched', 'Total Stock', 'Action'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInventory.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-slate-400">No ready inventory found</td>
                        </tr>
                      ) : (
                        filteredInventory.map((item) => (
                          <tr key={item.code} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-bold text-slate-900">{item.code}</td>
                            <td className="px-4 py-3">
                              {item.factoryPcs > 0 && item.directPcs > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                                  Factory ({item.factoryPcs}) + Direct ({item.directPcs})
                                </span>
                              ) : item.directPcs > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                                  Direct Purchase
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                  Factory ({item.lotsCount} lots)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-bold text-indigo-700">{item.availableWh.toLocaleString('en-IN')} pcs</td>
                            <td className="px-4 py-3 font-bold text-amber-600">{item.availableShop.toLocaleString('en-IN')} pcs</td>
                            <td className="px-4 py-3 font-semibold text-slate-600">{item.dispatchedPcs.toLocaleString('en-IN')} pcs</td>
                            <td className="px-4 py-3 font-black text-emerald-600">{item.availablePcs.toLocaleString('en-IN')} pcs</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                {canEdit ? (
                                  <>
                                    <button
                                      onClick={() => {
                                        setTrProduct(item.code);
                                        setShowTransferModal(true);
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border text-slate-700 hover:bg-slate-50"
                                      style={{ borderColor: '#e5e7eb' }}
                                    >
                                      Transfer
                                    </button>
                                    <button
                                      onClick={() => {
                                        setDispatchProduct(item.code);
                                        setUseCustomProduct(false);
                                        setDispatchQty(item.availablePcs > 0 ? String(item.availablePcs) : '');
                                        setActiveView('dispatch');
                                      }}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white"
                                      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                    >
                                      <Truck className="w-3 h-3" /> Dispatch
                                    </button>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-semibold text-slate-400">View Only</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Stock Transfer History (Warehouse <-> Shop) */}
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Stock Transfer Register ({stockTransfers.length})</div>
                    <div className="text-xs text-slate-500">All stock movements between Warehouse and Shop</div>
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => {
                        if (!trProduct && inventoryRows.length > 0) setTrProduct(inventoryRows[0].code);
                        setShowTransferModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> New Stock Transfer
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Transfer #', 'Date', 'Product / Design', 'From', 'To', 'Qty (Pcs)', 'Notes'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stockTransfers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-6 text-center text-slate-400">No stock transfers recorded yet</td>
                        </tr>
                      ) : (
                        stockTransfers.map((tr) => (
                          <tr key={tr.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-800">{tr.id}</td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{tr.date}</td>
                            <td className="px-4 py-2.5 font-bold text-slate-900">{tr.product_name}</td>
                            <td className="px-4 py-2.5 font-semibold text-amber-700">{tr.from_location}</td>
                            <td className="px-4 py-2.5 font-semibold text-emerald-700">{tr.to_location}</td>
                            <td className="px-4 py-2.5 font-black text-indigo-700">{tr.qty} pcs</td>
                            <td className="px-4 py-2.5 text-slate-500">{tr.notes}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Direct Purchase Ready Goods Register */}
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Direct Purchase Ready Goods ({directPurchases.length})</div>
                    <div className="text-xs text-slate-500">Outside ready-made goods bought directly for warehouse stock</div>
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => setShowDirectPurchaseModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white"
                      style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Direct Purchase
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Entry #', 'Date', 'Product / Design', 'Supplier', 'Qty (Pcs)', 'Rate', 'Total Cost', 'Notes'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {directPurchases.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-6 text-center text-slate-400">No direct ready-goods purchases recorded yet</td>
                        </tr>
                      ) : (
                        directPurchases.map((dp) => (
                          <tr key={dp.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-slate-800">{dp.id}</td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{dp.date}</td>
                            <td className="px-4 py-2.5 font-bold text-slate-900">{dp.product_name}</td>
                            <td className="px-4 py-2.5 text-slate-700">{dp.supplier}</td>
                            <td className="px-4 py-2.5 font-black text-emerald-600">{dp.qty} pcs</td>
                            <td className="px-4 py-2.5">₹{dp.rate}</td>
                            <td className="px-4 py-2.5 font-bold text-slate-900">₹{Number(dp.total_amount).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-2.5 text-slate-500">{dp.notes}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: PARTY-WISE DISPATCH */}
          {!loading && activeView === 'dispatch' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              {/* Direct Party-Wise Dispatch Form */}
              {canEdit ? (
              <form onSubmit={handleDispatchToParty} className="rounded-2xl border bg-white p-5 space-y-4" style={{ borderColor: '#e5e7eb' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900">Dispatch Product (Party-Wise)</div>
                    <div className="text-xs text-slate-500">Select party &amp; product to create challan and update Party Account automatically</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700">Party Name</label>
                      <button
                        type="button"
                        onClick={() => setUseNewParty((v) => !v)}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        {useNewParty ? 'Select Existing' : '+ New Party'}
                      </button>
                    </div>
                    {useNewParty || parties.length === 0 ? (
                      <input
                        required
                        value={newPartyName}
                        onChange={(e) => setNewPartyName(e.target.value)}
                        placeholder="Enter Party Name…"
                        className="w-full px-3 py-2 rounded-xl border bg-white font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    ) : (
                      <select
                        value={dispatchParty}
                        onChange={(e) => setDispatchParty(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border bg-white font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="">— Select Party —</option>
                        {parties.map((p) => (
                          <option key={p.id} value={p.name}>{p.name} ({p.city})</option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700">Product / Design Code</label>
                      <button
                        type="button"
                        onClick={() => setUseCustomProduct((v) => !v)}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        {useCustomProduct ? 'Select from Stock' : '+ Custom Code'}
                      </button>
                    </div>
                    {useCustomProduct || inventoryRows.length === 0 ? (
                      <input
                        required
                        value={dispatchProduct}
                        onChange={(e) => setDispatchProduct(e.target.value)}
                        placeholder="Type design / product code…"
                        className="w-full px-3 py-2 rounded-xl border font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    ) : (
                      <select
                        required
                        value={dispatchProduct}
                        onChange={(e) => setDispatchProduct(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border bg-white font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="">— Select Product from Stock —</option>
                        {inventoryRows.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.code} ({r.availablePcs} pcs available)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-slate-700 mb-1 block">Qty (Pcs)</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={dispatchQty}
                        onChange={(e) => setDispatchQty(e.target.value)}
                        placeholder="100"
                        className="w-full px-3 py-2 rounded-xl border font-bold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                      <input
                        type="number"
                        min={0}
                        value={dispatchRate}
                        onChange={(e) => setDispatchRate(e.target.value)}
                        placeholder="340"
                        className="w-full px-3 py-2 rounded-xl border font-bold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-slate-700 mb-1 block">Dispatch From</label>
                      <select
                        value={dispatchLocation}
                        onChange={(e) => setDispatchLocation(e.target.value as 'Warehouse' | 'Shop')}
                        className="w-full px-2.5 py-2 rounded-xl border bg-white font-bold"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="Warehouse">🏭 Warehouse</option>
                        <option value="Shop">🏪 Shop</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 mb-1 block">Dispatch Date</label>
                      <input
                        type="date"
                        value={dispatchDate}
                        onChange={(e) => setDispatchDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                  </div>
                </div>

                {useNewParty && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <input
                      value={newPartyCity}
                      onChange={(e) => setNewPartyCity(e.target.value)}
                      placeholder="City (optional, e.g. Ludhiana)"
                      className="px-3 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                    <input
                      value={newPartyTransport}
                      onChange={(e) => setNewPartyTransport(e.target.value)}
                      placeholder="Transport (optional)"
                      className="px-3 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-slate-600">
                    Dispatch Value:{' '}
                    <b className="text-indigo-700">
                      ₹{((Number(dispatchQty) || 0) * (Number(dispatchRate) || 0)).toLocaleString('en-IN')}
                    </b>
                  </div>
                  <button
                    type="submit"
                    disabled={isCreatingChallan}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                  >
                    <Truck className="w-4 h-4" />
                    {isCreatingChallan ? 'Dispatching…' : 'Dispatch to Party'}
                  </button>
                </div>
              </form>
              ) : (
                <div className="rounded-2xl border bg-amber-50/70 p-4 text-xs text-amber-800 font-semibold flex items-center gap-2" style={{ borderColor: '#fde68a' }}>
                  <span>View-Only Access: You can view inventory, dispatch history, and party ledgers, but cannot create new dispatches or stock entries.</span>
                </div>
              )}

              {/* Party-Wise Dispatch History */}
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Party-Wise Dispatch Register ({filteredChallans.length})</div>
                    <div className="text-xs text-slate-500">Track stock out, party payment status (received vs pending), and print challans</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                      {([
                        { id: 'ALL', label: 'All' },
                        { id: 'PENDING', label: 'Payment Pending' },
                        { id: 'PAID', label: 'Payment Received' },
                      ] as const).map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setDispatchPayFilter(f.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            dispatchPayFilter === f.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <select
                      value={dispatchPartyFilter}
                      onChange={(e) => setDispatchPartyFilter(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border text-xs font-bold bg-white text-slate-700"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <option value="ALL">All Parties</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.name}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Challan #', 'Date', 'Party Name', 'Product(s)', 'Total Pcs', 'Bill Value', 'Payment Status', 'Action'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(() => {
                        const rows = filteredChallans.filter((ch) => {
                          if (dispatchPayFilter === 'ALL') return true;
                          const party = parties.find((p) => p.name.toLowerCase() === (ch.party_name || '').toLowerCase());
                          const isPaid = party ? party.balance_due <= 0 : false;
                          return dispatchPayFilter === 'PAID' ? isPaid : !isPaid;
                        });
                        if (rows.length === 0) {
                          return (
                            <tr>
                              <td colSpan={8} className="px-4 py-8 text-center text-slate-400">No dispatches found for this filter</td>
                            </tr>
                          );
                        }
                        return rows.map((ch) => {
                          const party = parties.find((p) => p.name.toLowerCase() === (ch.party_name || '').toLowerCase());
                          const due = party ? party.balance_due : Number(ch.bag_value) || 0;
                          const isPaid = due <= 0;
                          return (
                            <tr key={ch.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono font-bold text-indigo-600">{ch.id}</td>
                              <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{ch.date}</td>
                              <td className="px-4 py-3 font-bold text-slate-900">{ch.party_name}</td>
                              <td className="px-4 py-3 text-slate-700">
                                {(ch.items || []).map((it) => `${it.product_name} (${it.qty})`).join(', ')}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-800">{ch.bag_pcs} pcs</td>
                              <td className="px-4 py-3 font-bold text-slate-900">₹{(Number(ch.bag_value) || 0).toLocaleString('en-IN')}</td>
                              <td className="px-4 py-3">
                                {isPaid ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Payment Received
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                    Pending · ₹{due.toLocaleString('en-IN')} Due
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  {!isPaid && party && canPay && (
                                    <button
                                      onClick={() => {
                                        setSelectedPartyForPay(party);
                                        setPaymentAmount(String(party.balance_due));
                                        setShowPaymentModal(true);
                                      }}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                                    >
                                      Collect
                                    </button>
                                  )}
                                  <button
                                    onClick={() => setActivePrintChallan(ch)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                  >
                                    <Printer className="w-3 h-3" /> Challan
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 3: PARTY ACCOUNTS */}
          {!loading && activeView === 'accounting' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              {/* Cash in Hand Banner (Strictly Cash Mode: Customer Cash - Contractor Cash - Fabric Cash) */}
              {(() => {
                const customerCashIn = ledger
                  .filter((t) => Number(t.credit) > 0 && t.payment_mode === 'Cash')
                  .reduce((s, t) => s + (Number(t.credit) || 0), 0);
                const cashInHand = customerCashIn - contractorPaidTotal - fabricCashPaidTotal;
                return (
                  <div className="rounded-2xl border bg-gradient-to-r from-emerald-50 via-white to-indigo-50 p-4 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: '#a7f3d0' }}>
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider text-emerald-800">Cash in Hand (Strictly Cash Mode)</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">Excludes UPI/Bank/Cheque &amp; Customer GR — Customer Cash minus Contractor &amp; Fabric Cash</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div>
                        <span className="text-slate-500">Customer Cash In:</span>{' '}
                        <b className="text-emerald-700">₹{customerCashIn.toLocaleString('en-IN')}</b>
                      </div>
                      <div>
                        <span className="text-slate-500">Contractor Cash:</span>{' '}
                        <b className="text-indigo-700">₹{contractorPaidTotal.toLocaleString('en-IN')}</b>
                      </div>
                      <div>
                        <span className="text-slate-500">Fabric Cash:</span>{' '}
                        <b className="text-amber-700">₹{fabricCashPaidTotal.toLocaleString('en-IN')}</b>
                      </div>
                      <div className="px-3 py-1 rounded-xl bg-white border border-emerald-200 font-black text-slate-900">
                        Cash in Hand: ₹{cashInHand.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Filter Tabs: All / Payment Pending / Payment Received */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'ALL' as const, label: `All Parties (${parties.length})` },
                    { id: 'PENDING' as const, label: `Payment Pending (${parties.filter((p) => p.balance_due > 0).length})` },
                    { id: 'PAID' as const, label: `Payment Received (${parties.filter((p) => p.balance_due <= 0).length})` },
                  ].map((tab) => {
                    const active = accountStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setAccountStatusFilter(tab.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white border text-slate-600 hover:bg-slate-50'
                        }`}
                        style={!active ? { borderColor: '#e5e7eb' } : undefined}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs font-bold text-amber-700">
                  Total Pending Receivable: ₹{totalReceivableValue.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {parties
                  .filter((p) => {
                    if (accountStatusFilter === 'PENDING') return p.balance_due > 0;
                    if (accountStatusFilter === 'PAID') return p.balance_due <= 0;
                    return true;
                  })
                  .sort((a, b) => b.balance_due - a.balance_due)
                  .map((p) => {
                  const hasDue = p.balance_due > 0;
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border p-5 flex flex-col gap-3 bg-white"
                      style={{
                        borderColor: '#e5e7eb',
                        borderLeft: `4px solid ${hasDue ? '#f59e0b' : '#10b981'}`,
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-slate-900">{p.name}</h3>
                          <p className="text-xs text-slate-400">{p.city} · {p.transport}</p>
                        </div>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            background: hasDue ? '#fffbeb' : '#f0fdf4',
                            color: hasDue ? '#d97706' : '#16a34a',
                          }}
                        >
                          {hasDue ? 'Due' : 'Settled'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black text-indigo-600">₹{p.total_dispatched.toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-slate-400">Dispatched</div>
                        </div>
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black text-emerald-600">₹{p.total_received.toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-slate-400">Received</div>
                        </div>
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black" style={{ color: hasDue ? '#f59e0b' : '#10b981' }}>
                            ₹{p.balance_due.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-slate-400">Balance Due</div>
                        </div>
                      </div>

                      {canPay && (
                        <button
                          onClick={() => {
                            setSelectedPartyForPay(p);
                            setPaymentAmount(p.balance_due > 0 ? String(p.balance_due) : '');
                            setShowPaymentModal(true);
                          }}
                          className="w-full py-2 rounded-xl text-xs font-bold text-white transition flex items-center justify-center gap-1.5"
                          style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Enter Credit Payment
                        </button>
                      )}
                      {hasDue && canEdit && (
                        <button
                          onClick={() => {
                            setCgrParty(p.name);
                            if (!cgrProduct && inventoryRows.length > 0) setCgrProduct(inventoryRows[0].code);
                            setShowCustomerGrModal(true);
                          }}
                          className="w-full py-1.5 rounded-xl text-[11px] font-bold border text-rose-600 hover:bg-rose-50 transition"
                          style={{ borderColor: '#fecdd3' }}
                        >
                          Goods Return (GR from {p.name})
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                  <span className="text-sm font-bold text-slate-900">Party Ledger ({ledger.length} entries)</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Date', 'Party', 'Type', 'Description', 'Ref / Mode', 'Debit (Dispatch)', 'Credit (Received)'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledger.map((txn) => (
                        <tr key={txn.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{txn.date}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{txn.party_name}</td>
                          <td className="px-4 py-3">
                            <span
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                              style={{
                                background: txn.debit > 0 ? '#eef2ff' : '#f0fdf4',
                                color: txn.debit > 0 ? '#4f46e5' : '#16a34a',
                              }}
                            >
                              {txn.debit > 0 ? 'DISPATCH DEBIT' : 'PAYMENT CREDIT'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{txn.description}</td>
                          <td className="px-4 py-3 font-mono text-slate-500">{txn.ref} {txn.payment_mode !== '-' ? `(${txn.payment_mode})` : ''}</td>
                          <td className="px-4 py-3 font-bold text-indigo-600">{txn.debit > 0 ? `₹${txn.debit.toLocaleString('en-IN')}` : '-'}</td>
                          <td className="px-4 py-3 font-bold text-emerald-600">{txn.credit > 0 ? `₹${txn.credit.toLocaleString('en-IN')}` : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Customer GR (Goods Return) Register */}
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Customer GR (Goods Return) Register ({customerGrs.length})</div>
                    <div className="text-xs text-slate-500">Returned goods credit party balance and add pieces back to Warehouse/Shop inventory</div>
                  </div>
                  {canEdit && (
                    <button
                      onClick={() => {
                        if (!cgrParty && parties.length > 0) setCgrParty(parties[0].name);
                        if (!cgrProduct && inventoryRows.length > 0) setCgrProduct(inventoryRows[0].code);
                        setShowCustomerGrModal(true);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700"
                    >
                      + Record Customer GR
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['GR #', 'Date', 'Party Name', 'Product', 'Return Qty', 'Credit Value', 'Stock Into', 'Notes'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customerGrs.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-6 text-center text-slate-400">No customer goods returns recorded yet</td>
                        </tr>
                      ) : (
                        customerGrs.map((gr) => (
                          <tr key={gr.id} className="hover:bg-slate-50">
                            <td className="px-4 py-2.5 font-mono font-bold text-rose-600">{gr.id}</td>
                            <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{gr.date}</td>
                            <td className="px-4 py-2.5 font-bold text-slate-900">{gr.party_name}</td>
                            <td className="px-4 py-2.5 font-semibold text-slate-800">{gr.product_name}</td>
                            <td className="px-4 py-2.5 font-black text-rose-600">+{gr.qty} pcs</td>
                            <td className="px-4 py-2.5 font-bold text-emerald-600">₹{Number(gr.amount).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-2.5 font-semibold text-indigo-700">{gr.location}</td>
                            <td className="px-4 py-2.5 text-slate-500">{gr.notes}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Printable Challan Modal */}
        {activePrintChallan && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-2xl rounded-2xl bg-white border overflow-hidden shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-6 py-4 border-b flex items-center justify-between print:hidden" style={{ background: '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">Delivery Challan — {activePrintChallan.id}</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white"
                    style={{ background: '#10b981' }}
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Challan
                  </button>
                  <button onClick={() => setActivePrintChallan(null)} className="p-1 text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-8 space-y-6 text-slate-900">
                <div className="flex justify-between items-start border-b pb-4" style={{ borderColor: '#e5e7eb' }}>
                  <div>
                    <h2 className="text-xl font-black tracking-tight">{activePrintChallan.factory_name}</h2>
                    <p className="text-xs text-slate-500">Party-Wise Dispatch Challan</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold uppercase text-indigo-600">Delivery Challan</div>
                    <div className="text-lg font-black font-mono">{activePrintChallan.id}</div>
                    <div className="text-xs text-slate-500">Date: {activePrintChallan.date}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                  <div>
                    <div className="text-slate-400 uppercase font-semibold text-[10px]">Party Name</div>
                    <div className="font-bold text-sm text-slate-900">{activePrintChallan.party_name}</div>
                    <div className="text-slate-600">{activePrintChallan.party_city}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 uppercase font-semibold text-[10px]">Transport</div>
                    <div className="font-bold text-slate-900">{activePrintChallan.transport_name}</div>
                  </div>
                </div>

                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-200 text-left text-slate-500 uppercase" style={{ fontSize: 10 }}>
                      <th className="py-2">Design / Product</th>
                      <th className="py-2 text-right">Qty (Pcs)</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activePrintChallan.items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-3 font-bold text-slate-900">{item.product_name}</td>
                        <td className="py-3 text-right font-bold">{item.qty} pcs</td>
                        <td className="py-3 text-right">₹{item.rate}</td>
                        <td className="py-3 text-right font-bold">₹{Number(item.amount).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 font-black text-sm">
                      <td className="py-3">Total Dispatched</td>
                      <td className="py-3 text-right text-indigo-700">{activePrintChallan.bag_pcs} pcs</td>
                      <td className="py-3" />
                      <td className="py-3 text-right text-emerald-700">₹{Number(activePrintChallan.bag_value).toLocaleString('en-IN')}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Record Credit Payment Modal */}
        {showPaymentModal && selectedPartyForPay && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Record Payment Received</div>
                  <div className="text-xs text-slate-400">{selectedPartyForPay.name}</div>
                </div>
                <button onClick={() => setShowPaymentModal(false)}>
                  <X className="w-4 h-4 text-slate-400 hover:text-white" />
                </button>
              </div>
              <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Amount Received (₹)</label>
                  <input
                    type="number"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <option>NEFT/UPI</option>
                    <option>Cash</option>
                    <option>Cheque</option>
                    <option>RTGS</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Reference / UTR #</label>
                  <input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. UTR-982341"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Optional notes…"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowPaymentModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    Save Credit Entry
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Direct Purchase (Ready Goods) Modal */}
        {showDirectPurchaseModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Direct Purchase (Ready Goods)</div>
                  <div className="text-xs text-emerald-300">Add ready-made goods bought from outside directly into Inventory</div>
                </div>
                <button onClick={() => setShowDirectPurchaseModal(false)}>
                  <X className="w-4 h-4 text-slate-400 hover:text-white" />
                </button>
              </div>
              <form onSubmit={handleSaveDirectPurchase} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Product / Design Code</label>
                  <input
                    required
                    value={dpProduct}
                    onChange={(e) => setDpProduct(e.target.value)}
                    placeholder="e.g. READY-JACKET-201"
                    className="w-full px-3 py-2 rounded-xl border font-semibold"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Supplier / Seller Name</label>
                    <button
                      type="button"
                      onClick={() => setUseNewDpSupplier((v) => !v)}
                      className="text-[11px] font-bold text-indigo-600 hover:underline"
                    >
                      {useNewDpSupplier ? 'Select Saved Supplier' : '+ New Supplier'}
                    </button>
                  </div>
                  {useNewDpSupplier || directSuppliers.length === 0 ? (
                    <input
                      required
                      value={dpNewSupplierName}
                      onChange={(e) => setDpNewSupplierName(e.target.value)}
                      placeholder="Enter Supplier Name (auto-saved)…"
                      className="w-full px-3 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  ) : (
                    <select
                      required
                      value={dpSupplier}
                      onChange={(e) => setDpSupplier(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border bg-white font-semibold"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <option value="">— Select Saved Supplier —</option>
                      {directSuppliers.map((s) => (
                        <option key={s.id} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1.5 block">Receive Into Location</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Warehouse', 'Shop'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setDpLocation(loc)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                          dpLocation === loc
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        style={dpLocation !== loc ? { borderColor: '#e5e7eb' } : undefined}
                      >
                        {loc === 'Warehouse' ? '🏭 Warehouse' : '🏪 Shop'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Qty (Pcs)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={dpQty}
                      onChange={(e) => setDpQty(e.target.value)}
                      placeholder="100"
                      className="w-full px-3 py-2 rounded-xl border font-bold"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                    <input
                      type="number"
                      min={0}
                      value={dpRate}
                      onChange={(e) => setDpRate(e.target.value)}
                      placeholder="250"
                      className="w-full px-3 py-2 rounded-xl border font-bold"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Date</label>
                    <input
                      type="date"
                      value={dpDate}
                      onChange={(e) => setDpDate(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    value={dpNotes}
                    onChange={(e) => setDpNotes(e.target.value)}
                    placeholder="Bill #, size mix, etc."
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowDirectPurchaseModal(false)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDp}
                    className="flex-1 py-2.5 rounded-xl text-white font-bold disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                  >
                    {isSavingDp ? 'Saving…' : 'Add to Inventory'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Stock Transfer (Warehouse <-> Shop) Modal */}
        {showTransferModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Stock Transfer (Warehouse ↔ Shop)</div>
                  <div className="text-xs text-indigo-300">Move ready stock between Warehouse and Shop</div>
                </div>
                <button onClick={() => setShowTransferModal(false)}>
                  <X className="w-4 h-4 text-slate-400 hover:text-white" />
                </button>
              </div>
              <form onSubmit={handleSaveStockTransfer} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Product / Design Code</label>
                  <select
                    required
                    value={trProduct}
                    onChange={(e) => setTrProduct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border bg-white font-semibold"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <option value="">— Select Product —</option>
                    {inventoryRows.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} (WH: {r.availableWh} · Shop: {r.availableShop})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1.5 block">Transfer Direction</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTrDirection('WH_TO_SHOP')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                        trDirection === 'WH_TO_SHOP'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      style={trDirection !== 'WH_TO_SHOP' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      🏭 Warehouse → 🏪 Shop
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrDirection('SHOP_TO_WH')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                        trDirection === 'SHOP_TO_WH'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      style={trDirection !== 'SHOP_TO_WH' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      🏪 Shop → 🏭 Warehouse
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Qty (Pcs)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={trQty}
                      onChange={(e) => setTrQty(e.target.value)}
                      placeholder="50"
                      className="w-full px-3 py-2 rounded-xl border font-bold"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Date</label>
                    <input
                      type="date"
                      value={trDate}
                      onChange={(e) => setTrDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    value={trNotes}
                    onChange={(e) => setTrNotes(e.target.value)}
                    placeholder="Optional transfer note…"
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowTransferModal(false)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingTransfer}
                    className="flex-1 py-2.5 rounded-xl text-white font-bold disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    {isSavingTransfer ? 'Transferring…' : 'Confirm Transfer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Customer GR (Goods Return) Modal */}
        {showCustomerGrModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#7f1d1d' }}>
                <div>
                  <div className="text-sm font-bold text-white">Customer GR (Goods Return)</div>
                  <div className="text-xs text-rose-200">Credits party account &amp; returns pieces back to stock</div>
                </div>
                <button onClick={() => setShowCustomerGrModal(false)}>
                  <X className="w-4 h-4 text-rose-200 hover:text-white" />
                </button>
              </div>
              <form onSubmit={handleSaveCustomerGr} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Party Name</label>
                  <input
                    required
                    list="cgr-party-list"
                    value={cgrParty}
                    onChange={(e) => setCgrParty(e.target.value)}
                    placeholder="Select or type party name…"
                    className="w-full px-3 py-2 rounded-xl border font-semibold"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                  <datalist id="cgr-party-list">
                    {parties.map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Returned Product / Design Code</label>
                  <input
                    required
                    list="cgr-product-list"
                    value={cgrProduct}
                    onChange={(e) => setCgrProduct(e.target.value)}
                    placeholder="Select or type product code…"
                    className="w-full px-3 py-2 rounded-xl border font-semibold"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                  <datalist id="cgr-product-list">
                    {inventoryRows.map((r) => (
                      <option key={r.code} value={r.code} />
                    ))}
                  </datalist>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Return Qty (Pcs)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={cgrQty}
                      onChange={(e) => setCgrQty(e.target.value)}
                      placeholder="50"
                      className="w-full px-3 py-2 rounded-xl border font-bold"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                    <input
                      type="number"
                      min={0}
                      value={cgrRate}
                      onChange={(e) => setCgrRate(e.target.value)}
                      placeholder="340"
                      className="w-full px-3 py-2 rounded-xl border font-bold"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Date</label>
                    <input
                      type="date"
                      value={cgrDate}
                      onChange={(e) => setCgrDate(e.target.value)}
                      className="w-full px-2 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1.5 block">Return Stock Into</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Warehouse', 'Shop'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setCgrLocation(loc)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                          cgrLocation === loc
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        style={cgrLocation !== loc ? { borderColor: '#e5e7eb' } : undefined}
                      >
                        {loc === 'Warehouse' ? '🏭 Warehouse' : '🏪 Shop'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    value={cgrNotes}
                    onChange={(e) => setCgrNotes(e.target.value)}
                    placeholder="Reason for return…"
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowCustomerGrModal(false)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingCgr}
                    className="flex-1 py-2.5 rounded-xl text-white font-bold disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#e11d48,#be123c)' }}
                  >
                    {isSavingCgr ? 'Saving…' : 'Save Customer GR'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ErpGate>
  );
}
