'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import ErpGate from '@/components/ErpGate';
import ColorAvgCalculator from '@/components/ColorAvgCalculator';
import RejectionsLedger from '@/components/RejectionsLedger';
import ApprovalsQueue from '@/components/ApprovalsQueue';
import CuttingMasterPortal from '@/components/CuttingMasterPortal';
import WarehousePortal from '@/components/WarehousePortal';
import {
  useOwnerNotifications,
  NotificationBell,
  LiveAlertPopup,
  NotificationsSection,
} from '@/components/OwnerNotifications';
import { InAppNoticeReceiver } from '@/components/BroadcastNotices';
import { useAuth } from '@/context/AuthContext';
import {
  Factory, Camera, Upload, CheckCircle2, Search, CreditCard, Send,
  RotateCw, ZoomIn, ZoomOut, RefreshCw, Scale, Scissors, Layers,
  LayoutGrid, List, BarChart3, Sparkles, Check, X, Bot, Package,
  Store, Menu, IndianRupee, Hash, Gauge, Truck, BookOpen, Wallet,
  ArrowRight, Plus, Users, Calendar, Printer, Shirt, Trash2, Edit3,
  ShieldCheck, Eye, EyeOff, Download, AlertTriangle, Clock, Bell
} from 'lucide-react';

interface LotRow {
  temp_id?: string;
  lot_no: number;
  date: string;
  received_date?: string;
  detected_code?: string;
  code: string;
  master: string;
  factory: string;
  size: string;
  weight: number;
  given_qty?: number;
  received_qty?: number;
  rejection_qty?: number;
  shortage_qty?: number;
  closure_note?: string;
  pieces: number;
  colour: string;
  worker_id?: string;
  worker_name: string;
  worker_hindi?: string;
  challan_no: number;
  stitching_rate: number;
  wage_earned: number;
  status?: 'cut_only' | 'cutting' | 'stitching' | 'verified' | 'bagged';
  split_part?: string | null;
  is_split?: boolean;
  fabric_id?: string;
  fabric_name?: string;
  fabric_consumed_mtr?: number;
  fabric_2_id?: string;
  fabric_2_name?: string;
  fabric_2_consumed_mtr?: number;
  cutting_rate?: number;
  process_rate?: number;
  fabric_cost_per_pc?: number;
  cost_price_per_pc?: number;
  retail_price?: number;
  barcode?: string;
  warehouse_recd_qty?: number;
  shop_recd_qty?: number;
  received_location?: string;
  printer_name?: string;
  printer_status?: string;
  contractor_accepted?: boolean;
  contractor_accepted_at?: string;
  contractor_accepted_by?: string;
  pending_deposit?: {
    id: string;
    qty: number;
    location: 'Warehouse' | 'Shop';
    date: string;
    notes: string;
    submitted_by: string;
  } | null;
}

interface FabricBatch {
  id: string;
  date: string;
  fabric_name: string;
  supplier: string;
  supplier_id?: string;
  unit?: 'mtr' | 'kg' | 'yards';
  purchased_mtr: number;
  gr_qty?: number;
  gr_amount?: number;
  net_purchased_mtr?: number;
  consumed_mtr: number;
  remaining_mtr: number;
  rate_per_mtr: number;
  subtotal_cost?: number;
  bill_type?: 'gst' | 'kacha';
  gst_percent?: number;
  gst_amount?: number;
  gross_cost?: number;
  total_cost: number;
  paid_amount?: number;
  balance_due?: number;
  credit_days?: number;
  due_date?: string;
  days_overdue?: number;
  days_since_purchase?: number;
  stock_status?: 'received' | 'in_transit';
  received_date?: string;
  notes: string;
  lots_used?: Array<{ lot_no: number; contractor: string; mtr: number; date: string }>;
}

interface FabricVendor {
  id: string;
  name: string;
  phone?: string;
  location?: string;
}

interface FabricGrItem {
  id: string;
  date: string;
  fabric_id: string;
  fabric_name: string;
  supplier: string;
  gr_qty: number;
  unit: string;
  gr_amount: number;
  notes: string;
}

interface FabricPaymentItem {
  id: string;
  date: string;
  fabric_id: string;
  fabric_name: string;
  supplier: string;
  amount: number;
  mode: string;
  notes: string;
}

interface ContractorStat {
  id: string;
  name: string;
  hindi_name: string;
  role: string;
  tailor_count?: number;
  phone?: string;
  pin?: string;
  total_pieces: number;
  total_given: number;
  total_received: number;
  total_pending_pcs: number;
  gross_earned: number;
  total_paid: number;
  total_cash_bank_paid?: number;
  total_deductions?: number;
  pending_balance: number;
  lots_count: number;
}

interface PaymentItem {
  id: string;
  entry_type?: 'payment' | 'deduction';
  date: string;
  worker_id: string;
  worker_name: string;
  amount: number;
  mode: string;
  deduction_items?: { panni: number; tag: number; label: number; other: number };
  notes: string;
}

interface CustomProduct {
  id: string;
  code: string;
  name: string;
  category: string;
  gsm: string;
  sizes: string;
  job_work_rate: number;
  wholesale_rate: number;
  image: string;
  notes: string;
  default_fabric_id?: string;
}

interface ErpUser {
  id: string;
  name: string;
  email?: string;
  hasPin?: boolean;
  hasPassword?: boolean;
  role: 'owner' | 'manager' | 'staff' | 'cutting_master' | 'warehouse';
  pin?: string;
  canEdit: boolean;
  canDelete: boolean;
  canPay: boolean;
  allowedSections?: string[];
  active: boolean;
}

const ALL_SECTION_IDS = [
  'overview',
  'list',
  'lot_register',
  'kanban',
  'wages',
  'daybook',
  'fabric',
  'warehouse',
  'products',
  'scanner',
  'analytics',
  'color_avg',
  'rejections',
  'assistant',
];

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'list', label: 'Job-Work Lots', icon: List },
  { id: 'lot_register', label: 'Lot Register', icon: BookOpen },
  { id: 'kanban', label: 'Stage Board', icon: LayoutGrid },
  { id: 'wages', label: 'Contractors', icon: Wallet },
  { id: 'daybook', label: 'Day Book & Parchi', icon: Calendar },
  { id: 'fabric', label: 'Fabric Stock', icon: Layers },
  { id: 'warehouse', label: 'Warehouse Stock', icon: Package },
  { id: 'products', label: 'Product Master', icon: Shirt },
  { id: 'scanner', label: 'AI Scanner', icon: Sparkles },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'color_avg', label: 'Color Avg', icon: Scale },
  { id: 'rejections', label: 'Rejections', icon: AlertTriangle },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'approvals', label: 'Approvals', icon: CheckCircle2, ownerOnly: true },
  { id: 'notifications', label: 'Notifications', icon: Bell, ownerOnly: true },
  { id: 'users', label: 'Users & Access', icon: ShieldCheck, ownerOnly: true },
  { id: 'audit', label: 'Activity & Trash', icon: Clock, ownerOnly: true },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  cut_only: { label: 'Cut Only (Unassigned)', color: 'text-slate-700', bg: 'bg-slate-100 border border-slate-300', dot: 'bg-slate-500' },
  cutting: { label: 'Issued', color: 'text-amber-600', bg: 'bg-amber-50 border border-amber-200', dot: 'bg-amber-400' },
  stitching: { label: 'Partial Recd', color: 'text-violet-600', bg: 'bg-violet-50 border border-violet-200', dot: 'bg-violet-400' },
  verified: { label: 'Full Recd', color: 'text-indigo-600', bg: 'bg-indigo-50 border border-indigo-200', dot: 'bg-indigo-400' },
  bagged: { label: 'Packed', color: 'text-emerald-600', bg: 'bg-emerald-50 border border-emerald-200', dot: 'bg-emerald-400' },
};

export default function ProductionPage() {
  const { role, user, canEdit, canDelete, canPay } = useAuth();
  const isContractor = role === 'contractor';
  const ownerNotifs = useOwnerNotifications(role === 'owner');
  const [activeView, setActiveView] = useState<
    'overview' | 'list' | 'lot_register' | 'kanban' | 'scanner' | 'wages' | 'daybook' | 'fabric' | 'warehouse' | 'products' | 'analytics' | 'color_avg' | 'rejections' | 'assistant' | 'approvals' | 'notifications' | 'users' | 'audit'
  >('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Edit & Delete Password Gate ('1234')
  const EDIT_DELETE_PASS = '1234';
  const [actionAuthModal, setActionAuthModal] = useState<{
    title: string;
    onSuccess: () => Promise<void> | void;
  } | null>(null);
  const [actionAuthPin, setActionAuthPin] = useState('');
  const [actionAuthError, setActionAuthError] = useState('');
  const [isVerifyingAction, setIsVerifyingAction] = useState(false);
  const [backupSnapshots, setBackupSnapshots] = useState<Array<{ key: string; updated_at: string; type: string; summary: string }>>([]);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const restoreFileInputRef = useRef<HTMLInputElement | null>(null);

  // Activity Log & Soft-Delete Trash
  const [auditLogs, setAuditLogs] = useState<Array<{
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
  }>>([]);
  const [trashItems, setTrashItems] = useState<Array<{
    trash_id: string;
    deleted_at: string;
    deleted_by_id: string;
    deleted_by_name: string;
    deleted_by_role: string;
    entity_type: string;
    entity_id: string;
    label: string;
    data: any;
  }>>([]);
  const [auditSubTab, setAuditSubTab] = useState<'logs' | 'trash'>('logs');
  const [auditUserFilter, setAuditUserFilter] = useState('ALL');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const requireActionPassword = (title: string, onSuccess: () => Promise<void> | void) => {
    setActionAuthPin('');
    setActionAuthError('');
    setActionAuthModal({ title, onSuccess });
  };

  // Export Helpers (CSV & Full Backup JSON)
  const downloadCsv = (filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) => {
    const esc = (v: any) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  };

  const loadAuditAndTrash = async () => {
    setIsLoadingAudit(true);
    try {
      const res = await fetch('/api/production/audit');
      const json = await res.json();
      if (json.success) {
        setAuditLogs(json.logs || []);
        setTrashItems(json.trash || []);
      }
    } finally {
      setIsLoadingAudit(false);
    }
  };

  useEffect(() => {
    if (activeView === 'audit' && role === 'owner') {
      loadAuditAndTrash();
    }
  }, [activeView, role]);

  const handleRestoreTrashItem = async (item: { trash_id: string; label: string }) => {
    const res = await fetch('/api/production/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore_trash', trash_id: item.trash_id }),
    });
    const json = await res.json();
    if (json.success) {
      showToast(`Restored: ${item.label}`);
      await Promise.all([loadAuditAndTrash(), fetchData()]);
    } else {
      showToast(json.error || 'Could not restore item');
    }
  };

  const handlePermanentDeleteTrash = (item: { trash_id: string; label: string }) => {
    requireActionPassword(`Permanently Delete ${item.label}`, async () => {
      const res = await fetch('/api/production/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'permanent_delete', trash_id: item.trash_id }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Permanently deleted: ${item.label}`);
        await loadAuditAndTrash();
      }
    });
  };

  const handleEmptyTrash = () => {
    requireActionPassword(`Delete ALL ${trashItems.length} Trash Items Permanently`, async () => {
      const res = await fetch('/api/production/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'empty_trash' }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Trash emptied permanently');
        await loadAuditAndTrash();
      }
    });
  };

  const loadBackups = async () => {
    setIsLoadingBackups(true);
    try {
      const res = await fetch('/api/production/backup');
      const json = await res.json();
      if (json.success && Array.isArray(json.snapshots)) {
        setBackupSnapshots(json.snapshots);
      }
    } finally {
      setIsLoadingBackups(false);
    }
  };

  const handleCloudBackupNow = async () => {
    setIsBackingUp(true);
    try {
      const res = await fetch('/api/production/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_backup' }),
      });
      const json = await res.json();
      if (json.success && json.snapshot) {
        const today = new Date().toISOString().slice(0, 10);
        const blob = new Blob([JSON.stringify(json.snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jobwork-pro-full-backup-${today}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Cloud backup saved & JSON downloaded!');
        await loadBackups();
      } else {
        showToast(json.error || 'Backup failed');
      }
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreSnapshot = (key: string) => {
    requireActionPassword(`Restore Backup (${key.replace('backup:', '')})`, async () => {
      const res = await fetch('/api/production/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore_snapshot', key }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Backup restored successfully!');
        await fetchData();
      } else {
        showToast(json.error || 'Restore failed');
      }
    });
  };

  const handleRestoreJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string);
        requireActionPassword(`Restore Backup File (${file.name})`, async () => {
          const res = await fetch('/api/production/backup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'restore_json', payload: parsed }),
          });
          const json = await res.json();
          if (json.success) {
            showToast(`Restored ${json.restored} datasets from backup!`);
            await fetchData();
          } else {
            showToast(json.error || 'Restore failed');
          }
        });
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  };

  const handleExportAllBackup = () => {
    const today = new Date().toISOString().slice(0, 10);
    fetch('/api/production/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_backup' }),
    }).catch(() => undefined);
    const payload = {
      exported_at: new Date().toISOString(),
      lots,
      contractors,
      payments,
      fabrics,
      products: customProducts,
      users: erpUsers.map(({ pin, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobwork-pro-full-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported full ERP backup (${today})`);
  };

  const handleExportFullPdf = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const { jsPDF } = await import('jspdf');
    const autoTable = (await import('jspdf-autotable')).default;

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    // Title Banner
    doc.setFillColor(10, 14, 26);
    doc.rect(0, 0, pageW, 56, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text('JOBWORK ERP — Full Dashboard Report', 28, 28);
    doc.setFontSize(9);
    doc.setTextColor(165, 180, 252);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')} | Lots: ${lots.length} | Contractors: ${contractors.length} | Fabrics: ${fabrics.length}`, 28, 44);

    let y = 74;

    const addSection = (title: string, head: string[][], body: (string | number)[][]) => {
      if (y > doc.internal.pageSize.getHeight() - 80) {
        doc.addPage();
        y = 32;
      }
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(title, 28, y);
      autoTable(doc, {
        startY: y + 6,
        head,
        body: body.length > 0 ? body : [['No records']],
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
        margin: { left: 28, right: 28 },
      });
      y = ((doc as any).lastAutoTable?.finalY || y + 30) + 20;
    };

    // 1. Overview KPIs
    addSection(
      '1. Overview Summary',
      [['Total Lots', 'Given Pcs', 'Received Pcs', 'Pending Pcs', 'Payable Earned', 'Total Paid', 'Balance Due', 'Contractors']],
      [[
        lots.length,
        totalGivenPcs.toLocaleString('en-IN'),
        totalReceivedPcs.toLocaleString('en-IN'),
        totalPendingPcs.toLocaleString('en-IN'),
        `Rs. ${totalWagesEarned.toLocaleString('en-IN')}`,
        `Rs. ${totalWagesPaid.toLocaleString('en-IN')}`,
        `Rs. ${totalWagesPending.toLocaleString('en-IN')}`,
        contractors.length,
      ]]
    );

    // 2. Contractors
    addSection(
      '2. Contractors & Balances',
      [['Contractor', 'Details', 'Phone', 'Lots', 'Given', 'Recd', 'Pending', 'Earned', 'Paid', 'Due / Adv']],
      contractors.map((c) => [
        c.name,
        c.hindi_name || '',
        c.phone || '-',
        c.lots_count,
        c.total_given,
        c.total_received,
        c.total_pending_pcs,
        `Rs. ${c.gross_earned.toLocaleString('en-IN')}`,
        `Rs. ${c.total_paid.toLocaleString('en-IN')}`,
        c.pending_balance < 0 ? `Adv Rs. ${Math.abs(c.pending_balance).toLocaleString('en-IN')}` : `Rs. ${c.pending_balance.toLocaleString('en-IN')}`,
      ])
    );

    // 3. Job-Work Lots
    addSection(
      '3. Job-Work Lots',
      [['Lot #', 'Date', 'Days Pending', 'Code', 'Contractor', 'Given', 'Recd', 'Rej', 'Short', 'Pending', 'Rate', 'Payable', 'Stage']],
      lots.map((l) => [
        `#${l.lot_no}`,
        l.date,
        getPending(l) > 0 ? `${getDaysPending(l)}d` : 'Closed',
        l.code,
        l.worker_name,
        getGiven(l),
        getReceived(l),
        getRejection(l),
        getShortage(l),
        getPending(l),
        `Rs. ${l.stitching_rate}`,
        `Rs. ${l.wage_earned.toLocaleString('en-IN')}`,
        STATUS_CONFIG[l.status || 'verified']?.label || l.status || '',
      ])
    );

    // 4. Fabric Stock
    addSection(
      '4. Fabric Stock',
      [['Date', 'Fabric Name', 'Supplier', 'Purchased (mtr)', 'Consumed (mtr)', 'Remaining (mtr)', 'Rate/Mtr', 'Total Cost']],
      fabrics.map((f) => [
        f.date,
        f.fabric_name,
        f.supplier || '-',
        f.purchased_mtr,
        f.consumed_mtr,
        f.remaining_mtr,
        `Rs. ${f.rate_per_mtr}`,
        `Rs. ${(Number(f.total_cost) || 0).toLocaleString('en-IN')}`,
      ])
    );

    // 5. Payments
    addSection(
      '5. Contractor Payment History',
      [['Parchi #', 'Date', 'Contractor', 'Mode', 'Notes', 'Amount']],
      payments.map((p) => [
        p.id,
        p.date,
        p.worker_name,
        p.mode,
        p.notes || '-',
        `Rs. ${Number(p.amount).toLocaleString('en-IN')}`,
      ])
    );

    // 6. Product Master
    addSection(
      '6. Product Master',
      [['Code', 'Product Name', 'Category', 'Fabric/GSM', 'Sizes', 'Job-Work Rate', 'Wholesale Rate']],
      customProducts.map((p) => [
        p.code,
        p.name,
        p.category,
        p.gsm,
        p.sizes,
        `Rs. ${p.job_work_rate}`,
        `Rs. ${p.wholesale_rate}`,
      ])
    );

    doc.save(`jobwork-pro-report-${today}.pdf`);
    showToast(`Exported PDF report (${today})`);
  };

  // Data
  const [lots, setLots] = useState<LotRow[]>([]);
  const [contractors, setContractors] = useState<ContractorStat[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [customProducts, setCustomProducts] = useState<CustomProduct[]>([]);
  const [fabrics, setFabrics] = useState<FabricBatch[]>([]);
  const [fabricPayments, setFabricPayments] = useState<FabricPaymentItem[]>([]);
  const [fabricVendors, setFabricVendors] = useState<FabricVendor[]>([]);
  const [fabricGrs, setFabricGrs] = useState<FabricGrItem[]>([]);
  const [erpUsers, setErpUsers] = useState<ErpUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Fabric Stock Modal & Fabric Supplier Payment Modal
  const [fabricSubTab, setFabricSubTab] = useState<'all' | 'register' | 'pending_payment' | 'in_stock' | 'in_transit' | 'gr_register'>('all');
  const [fabricBatchFilter, setFabricBatchFilter] = useState<'unused' | 'used' | 'all'>('unused');
  const [fabStockStatus, setFabStockStatus] = useState<'received' | 'in_transit'>('received');
  const [fabRegVendorFilter, setFabRegVendorFilter] = useState<string>('ALL');
  const [fabRegDateSort, setFabRegDateSort] = useState<'desc' | 'asc'>('desc');
  const [showFabricModal, setShowFabricModal] = useState(false);
  const [fabName, setFabName] = useState('');
  const [fabSupplier, setFabSupplier] = useState('');
  const [fabUnit, setFabUnit] = useState<'mtr' | 'kg' | 'yards'>('mtr');
  const [fabPurchasedMtr, setFabPurchasedMtr] = useState('');
  const [fabRatePerMtr, setFabRatePerMtr] = useState('');
  const [fabBillItems, setFabBillItems] = useState<Array<{ fabric_name: string; unit: 'mtr' | 'kg' | 'yards'; purchased_mtr: string; rate_per_mtr: string }>>([
    { fabric_name: '', unit: 'mtr', purchased_mtr: '', rate_per_mtr: '' },
  ]);
  const [receiveUpcomingTarget, setReceiveUpcomingTarget] = useState<FabricBatch | null>(null);
  const [recUpQty, setRecUpQty] = useState('');
  const [recUpRate, setRecUpRate] = useState('');
  const [recUpDate, setRecUpDate] = useState(new Date().toISOString().slice(0, 10));
  const [recUpNotes, setRecUpNotes] = useState('');
  const [isSavingRecUp, setIsSavingRecUp] = useState(false);
  const [fabDate, setFabDate] = useState(new Date().toISOString().slice(0, 10));
  const [fabCreditDays, setFabCreditDays] = useState('30');
  const [fabNotes, setFabNotes] = useState('');
  const [fabBillType, setFabBillType] = useState<'kacha' | 'gst'>('kacha');
  const [fabGstPercent, setFabGstPercent] = useState('5');
  const [fabInitPayType, setFabInitPayType] = useState<'none' | 'advance' | 'full'>('none');
  const [fabInitPayAmount, setFabInitPayAmount] = useState('');
  const [fabInitPayMode, setFabInitPayMode] = useState('Cash');
  const [fabInitPayNotes, setFabInitPayNotes] = useState('');
  const [payFabricTarget, setPayFabricTarget] = useState<FabricBatch | null>(null);
  const [payFabricAmount, setPayFabricAmount] = useState('');
  const [payFabricMode, setPayFabricMode] = useState('Cash');
  const [payFabricDate, setPayFabricDate] = useState(new Date().toISOString().slice(0, 10));
  const [payFabricNotes, setPayFabricNotes] = useState('');
  const [isSavingFabricPay, setIsSavingFabricPay] = useState(false);
  const [fabPayModalTab, setFabPayModalTab] = useState<'pay' | 'gr'>('pay');
  const [grQtyInput, setGrQtyInput] = useState('');
  const [grDateInput, setGrDateInput] = useState(new Date().toISOString().slice(0, 10));
  const [grNotesInput, setGrNotesInput] = useState('');
  const [isSavingGr, setIsSavingGr] = useState(false);

  // Add Fabric Vendor Modal & Inline Quick Add
  const [showAddFabVendorModal, setShowAddFabVendorModal] = useState(false);
  const [newFabVendorName, setNewFabVendorName] = useState('');
  const [newFabVendorPhone, setNewFabVendorPhone] = useState('');
  const [newFabVendorLocation, setNewFabVendorLocation] = useState('');
  const [isSavingFabVendor, setIsSavingFabVendor] = useState(false);
  const [inlineNewVendor, setInlineNewVendor] = useState(false);

  // Users Management Modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<ErpUser | null>(null);
  const [usrName, setUsrName] = useState('');
  const [usrEmail, setUsrEmail] = useState('');
  const [usrPassword, setUsrPassword] = useState('');
  const [usrRole, setUsrRole] = useState<'owner' | 'manager' | 'staff' | 'cutting_master' | 'warehouse'>('manager');
  const [usrPin, setUsrPin] = useState('');
  const [usrCanEdit, setUsrCanEdit] = useState(true);
  const [usrCanDelete, setUsrCanDelete] = useState(false);
  const [usrCanPay, setUsrCanPay] = useState(true);
  const [usrSections, setUsrSections] = useState<string[]>(ALL_SECTION_IDS);
  const [showPins, setShowPins] = useState(false);

  // Day Book Filters & Payment Parchi
  const [dayBookDate, setDayBookDate] = useState<string>('');
  const [dayBookType, setDayBookType] = useState<'ALL' | 'PAYMENTS' | 'LOTS' | 'RECEIPTS'>('ALL');
  const [receiveReceipts, setReceiveReceipts] = useState<Array<{
    id: string;
    serial_no?: number;
    date: string;
    lot_no: number;
    code: string;
    worker_id: string;
    worker_name: string;
    good_recd: number;
    rejection: number;
    shortage: number;
    remaining_pending: number;
    location?: string;
    notes: string;
  }>>([]);
  const [printParchi, setPrintParchi] = useState<PaymentItem | null>(null);

  // Product Master Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CustomProduct | null>(null);
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Gents');
  const [prodGsm, setProdGsm] = useState('270 GSM');
  const [prodSizes, setProdSizes] = useState('M / L / XL');
  const [prodJobRate, setProdJobRate] = useState('');
  const [prodWholesaleRate, setProdWholesaleRate] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodNotes, setProdNotes] = useState('');
  const [prodDefaultFabricId, setProdDefaultFabricId] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const prodImageInputRef = useRef<HTMLInputElement>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CUT ONLY' | 'PENDING' | 'PARTIAL' | 'COMPLETE' | 'UNIT-A' | 'UNIT-B' | 'UNIT-C'>('ALL');
  const [groupBy, setGroupBy] = useState<'none' | 'worker' | 'master' | 'factory' | 'status'>('none');

  // Assign Job-Worker to Cut-Only Lot Modal
  const [assignModalLot, setAssignModalLot] = useState<LotRow | null>(null);
  const [assignContractorId, setAssignContractorId] = useState('');
  const [assignDate, setAssignDate] = useState(new Date().toISOString().slice(0, 10));
  const [assignRate, setAssignRate] = useState('');
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  // Scanner
  const [registerImage, setRegisterImage] = useState<string>('');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [extractedRows, setExtractedRows] = useState<LotRow[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrSuccess, setOcrSuccess] = useState(false);
  const [commitSuccess, setCommitSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Receive Pieces Modal
  const [receiveLot, setReceiveLot] = useState<LotRow | null>(null);
  const [receiveQtyInput, setReceiveQtyInput] = useState('');
  const [receiveRejInput, setReceiveRejInput] = useState('0');
  const [receiveShortInput, setReceiveShortInput] = useState('0');
  const [receiveDateInput, setReceiveDateInput] = useState(new Date().toISOString().slice(0, 10));
  const [receiveNoteInput, setReceiveNoteInput] = useState('');
  const [receiveLocation, setReceiveLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');
  const [depositModalLot, setDepositModalLot] = useState<LotRow | null>(null);
  const [depositQty, setDepositQty] = useState('');
  const [depositLocation, setDepositLocation] = useState<'Warehouse' | 'Shop'>('Warehouse');
  const [depositNotes, setDepositNotes] = useState('');
  const [isSavingDeposit, setIsSavingDeposit] = useState(false);
  const [receiveContractorFilter, setReceiveContractorFilter] = useState('ALL');
  const [autoSendReceiveWhatsApp, setAutoSendReceiveWhatsApp] = useState(true);
  const [printReceiveReceipt, setPrintReceiveReceipt] = useState<{
    id: string;
    date: string;
    lot_no: number;
    code: string;
    worker_id: string;
    worker_name: string;
    good_recd: number;
    rejection: number;
    shortage: number;
    remaining_pending: number;
    notes: string;
  } | null>(null);
  const [isSavingReceive, setIsSavingReceive] = useState(false);

  // Edit Lot & Receiving Modal
  const [editLotTarget, setEditLotTarget] = useState<LotRow | null>(null);
  const [editLotNo, setEditLotNo] = useState('');
  const [editLotDate, setEditLotDate] = useState('');
  const [editLotRecDate, setEditLotRecDate] = useState('');
  const [editLotContractorId, setEditLotContractorId] = useState('');
  const [editLotCode, setEditLotCode] = useState('');
  const [editLotSize, setEditLotSize] = useState('');
  const [editLotGiven, setEditLotGiven] = useState('');
  const [editLotRecd, setEditLotRecd] = useState('');
  const [editLotRej, setEditLotRej] = useState('');
  const [editLotShort, setEditLotShort] = useState('');
  const [editLotRate, setEditLotRate] = useState('');
  const [editLotFabricId, setEditLotFabricId] = useState('');
  const [editLotFabricMtr, setEditLotFabricMtr] = useState('');
  const [editLotStatus, setEditLotStatus] = useState<'cutting' | 'stitching' | 'verified' | 'bagged'>('cutting');
  const [editLotNotes, setEditLotNotes] = useState('');
  const [isSavingEditLot, setIsSavingEditLot] = useState(false);

  // Manual Add Lot Modal
  const [showAddLotModal, setShowAddLotModal] = useState(false);
  const [newLotNo, setNewLotNo] = useState('');
  const [newLotDate, setNewLotDate] = useState(new Date().toISOString().slice(0, 10));
  const [newLotContractorId, setNewLotContractorId] = useState('');
  const [newLotCode, setNewLotCode] = useState('');
  const [newLotGiven, setNewLotGiven] = useState('');
  const [newLotRate, setNewLotRate] = useState('');
  const [newLotSize, setNewLotSize] = useState('M / L / XL');
  const [newLotColour, setNewLotColour] = useState('');
  const [newLotFactory, setNewLotFactory] = useState('UNIT-A');
  const [newLotPrinterName, setNewLotPrinterName] = useState('');
  const [newLotPrinterStatus, setNewLotPrinterStatus] = useState<'at_printer' | 'sent_to_contractor'>('at_printer');
  const [newLotFabricId, setNewLotFabricId] = useState('');
  const [newLotFabricMtr, setNewLotFabricMtr] = useState('');
  const [newLotFabric2Id, setNewLotFabric2Id] = useState('');
  const [newLotFabric2Mtr, setNewLotFabric2Mtr] = useState('');
  const [extraLotFabrics, setExtraLotFabrics] = useState<Array<{ fabric_id: string; mtr: string }>>([]);
  const [newLotMaster, setNewLotMaster] = useState('MAIN');
  const [useCustomMaster, setUseCustomMaster] = useState(false);
  const [newLotCuttingRate, setNewLotCuttingRate] = useState('0');
  const [newLotProcessRate, setNewLotProcessRate] = useState('0');
  const [newLotRetailPrice, setNewLotRetailPrice] = useState('');
  const [autoSendIssueWhatsApp, setAutoSendIssueWhatsApp] = useState(true);
  const [autoSendPrinterWhatsApp, setAutoSendPrinterWhatsApp] = useState(true);
  const [undoItem, setUndoItem] = useState<{ label: string; restore: () => Promise<void> } | null>(null);
  const [barcodeModalLot, setBarcodeModalLot] = useState<LotRow | null>(null);
  const [tagData, setTagData] = useState<{
    sizeHeader: string;
    desc: string;
    netQty: string;
    sizeDetail: string;
    mfdDate: string;
    colour: string;
    style: string;
    material: string;
    barcode: string;
    mrp: string;
    marketedBy: string;
    origin: string;
    complaintEmail: string;
  } | null>(null);

  const openHangTagForLot = (lot: LotRow) => {
    const now = new Date();
    const mfd = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    setTagData({
      sizeHeader: (lot.size || 'M').split('/')[0].trim(),
      desc: lot.code || 'Garment',
      netQty: '1N',
      sizeDetail: lot.size || 'M',
      mfdDate: mfd,
      colour: (lot.colour || 'MIX').toUpperCase(),
      style: lot.code || `LOT-${lot.lot_no}`,
      material: lot.fabric_name || 'Standard',
      barcode: lot.barcode || `800000${String(lot.lot_no).padStart(8, '0')}`,
      mrp: String(lot.retail_price || 999),
      marketedBy: 'Goldy fashion, Delhi-110031',
      origin: 'India',
      complaintEmail: 'Jassigirlswear@gmail.com',
    });
  };

  const openHangTagForProduct = (p: CustomProduct) => {
    const now = new Date();
    const mfd = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    setTagData({
      sizeHeader: (p.sizes || 'M').split('/')[0].trim(),
      desc: p.name || p.code,
      netQty: '1N',
      sizeDetail: p.sizes || 'M',
      mfdDate: mfd,
      colour: 'MIX',
      style: p.code,
      material: p.gsm || 'Standard',
      barcode: `800000${String(p.code).replace(/\D/g, '').padStart(8, '0').slice(0, 8)}`,
      mrp: String(p.wholesale_rate || 999),
      marketedBy: 'Goldy fashion, Delhi-110031',
      origin: 'India',
      complaintEmail: 'Jassigirlswear@gmail.com',
    });
  };
  const [lotRegMonth, setLotRegMonth] = useState('');
  const [lotRegDate, setLotRegDate] = useState('');
  const [salesLedger, setSalesLedger] = useState<any[]>([]);
  const [isSavingLot, setIsSavingLot] = useState(false);

  // Payment Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [customerCollectedTotal, setCustomerCollectedTotal] = useState(0);
  const [selectedContractorForPay, setSelectedContractorForPay] = useState<ContractorStat | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState('Cash');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNotes, setPayNotes] = useState('');
  const [payEntryType, setPayEntryType] = useState<'payment' | 'deduction'>('payment');
  const [dedPanni, setDedPanni] = useState('');
  const [dedTag, setDedTag] = useState('');
  const [dedLabel, setDedLabel] = useState('');
  const [dedOther, setDedOther] = useState('');
  const [autoSendParchiWhatsApp, setAutoSendParchiWhatsApp] = useState(true);

  // Passbook Modal
  const [showPassbookModal, setShowPassbookModal] = useState(false);
  const [passbookContractor, setPassbookContractor] = useState<ContractorStat | null>(null);

  // Add Contractor Modal
  const [showAddContractorModal, setShowAddContractorModal] = useState(false);
  const [newContractorName, setNewContractorName] = useState('');
  const [newContractorRole, setNewContractorRole] = useState('Stitching');
  const [contractorRoleFilter, setContractorRoleFilter] = useState('ALL');
  const [newContractorTailors, setNewContractorTailors] = useState('10');
  const [newContractorLocation, setNewContractorLocation] = useState('');
  const [newContractorPhone, setNewContractorPhone] = useState('');
  const [isSavingContractor, setIsSavingContractor] = useState(false);
  const [editContractorTarget, setEditContractorTarget] = useState<ContractorStat | null>(null);
  const [editContractorName, setEditContractorName] = useState('');
  const [editContractorPhone, setEditContractorPhone] = useState('');
  const [editContractorRole, setEditContractorRole] = useState('Stitching');
  const [editContractorHindi, setEditContractorHindi] = useState('');
  const [isSavingEditContractor, setIsSavingEditContractor] = useState(false);
  const [autoSendAssignWhatsApp, setAutoSendAssignWhatsApp] = useState(true);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSavingFabric, setIsSavingFabric] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [isSavingPay, setIsSavingPay] = useState(false);

  // AI Chat
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'bot'; text: string; time: string }>>([
    {
      sender: 'bot',
      text: 'Namaste! I am your JOBWORK ERP AI Assistant.\n\nOnce you add contractors and issue lots, ask me anything:\n• "Show pending contractor dues"\n• "Pending job work summary"\n• "Top contractors"',
      time: 'Just now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const sendParchiWhatsApp = (parchi: PaymentItem) => {
    const contractor = contractors.find(
      (c) => c.id === parchi.worker_id || c.name.toLowerCase() === parchi.worker_name.toLowerCase()
    );
    const digits = (contractor?.phone || '').replace(/\D/g, '');
    const phoneParam = digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
    const isDed = parchi.entry_type === 'deduction' || String(parchi.mode || '').toLowerCase() === 'deduction';
    const di = parchi.deduction_items;
    const msg = isDed
      ? [
          `*DEDUCTION / KATAUTI SLIP*`,
          `Slip No: ${parchi.id}`,
          `Date: ${parchi.date}`,
          `Contractor: ${parchi.worker_name}`,
          di?.panni ? `Panni: ₹${Number(di.panni).toLocaleString('en-IN')}` : '',
          di?.tag ? `Tag: ₹${Number(di.tag).toLocaleString('en-IN')}` : '',
          di?.label ? `Label: ₹${Number(di.label).toLocaleString('en-IN')}` : '',
          di?.other ? `Other: ₹${Number(di.other).toLocaleString('en-IN')}` : '',
          `Total Deduction: ₹${Number(parchi.amount).toLocaleString('en-IN')}`,
          `Notes: ${parchi.notes || 'Panni / Tag / Label Deduction'}`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `*JOB-WORK PAYMENT PARCHI*`,
          `Parchi No: ${parchi.id}`,
          `Date: ${parchi.date}`,
          `Contractor: ${parchi.worker_name}`,
          `Payment Mode: ${parchi.mode}`,
          `Amount Paid: ₹${Number(parchi.amount).toLocaleString('en-IN')}`,
          `Notes: ${parchi.notes || 'Contractor job-work payment'}`,
        ].join('\n');
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const downloadParchiPdf = async (parchi: PaymentItem) => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a5' });
    const w = doc.internal.pageSize.getWidth();
    const isDedPdf = parchi.entry_type === 'deduction' || String(parchi.mode || '').toLowerCase() === 'deduction';
    doc.setFillColor(isDedPdf ? 127 : 10, isDedPdf ? 29 : 14, isDedPdf ? 29 : 26);
    doc.rect(0, 0, w, 64, 'F');
    doc.setTextColor(isDedPdf ? 254 : 165, isDedPdf ? 202 : 180, isDedPdf ? 202 : 252);
    doc.setFontSize(9);
    doc.text(isDedPdf ? 'JOB-WORK DEDUCTION VOUCHER' : 'JOB-WORK PAYMENT VOUCHER', w / 2, 24, { align: 'center' });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(isDedPdf ? 'DEDUCTION / KATAUTI SLIP' : 'PAYMENT PARCHI', w / 2, 46, { align: 'center' });

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(10);
    doc.text(`Parchi No: ${parchi.id}   |   Date: ${parchi.date}`, w / 2, 86, { align: 'center' });

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(28, 104, w - 56, 150, 8, 8, 'FD');

    const rows = [
      ['Paid To (Contractor):', parchi.worker_name],
      ['Payment Mode:', parchi.mode],
      ['Particulars / Notes:', parchi.notes || 'Contractor job-work payment'],
    ];
    let y = 132;
    rows.forEach(([k, v]) => {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(10);
      doc.text(k, 44, y);
      doc.setTextColor(15, 23, 42);
      doc.text(String(v), w - 44, y, { align: 'right' });
      y += 26;
    });

    doc.line(44, 206, w - 44, 206);
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(12);
    doc.text('Amount Paid:', 44, 232);
    doc.setTextColor(5, 150, 105);
    doc.setFontSize(16);
    doc.text(`Rs. ${Number(parchi.amount).toLocaleString('en-IN')}`, w - 44, 232, { align: 'right' });

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.line(36, 320, 156, 320);
    doc.text('Contractor Signature', 96, 334, { align: 'center' });
    doc.line(w - 156, 320, w - 36, 320);
    doc.text('Authorized Signatory', w - 96, 334, { align: 'center' });

    doc.save(`Parchi-${parchi.id}-${parchi.worker_name.replace(/\s+/g, '_')}.pdf`);
  };

  const sendReceiveWhatsApp = (rec: NonNullable<typeof printReceiveReceipt>) => {
    const contractor = contractors.find(
      (c) => c.id === rec.worker_id || c.name.toLowerCase() === rec.worker_name.toLowerCase()
    );
    const digits = (contractor?.phone || '').replace(/\D/g, '');
    const phoneParam = digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : '';
    const msg = [
      `*JOB-WORK RECEIVING RECEIPT*`,
      `Receipt No: ${rec.id}`,
      `Date: ${rec.date}`,
      `Fabricator: ${rec.worker_name}`,
      `Lot #: ${rec.lot_no} (${rec.code})`,
      `Good Received: ${rec.good_recd} pcs`,
      rec.rejection > 0 ? `Rejection: ${rec.rejection} pcs` : '',
      rec.shortage > 0 ? `Shortage: ${rec.shortage} pcs` : '',
      `Remaining Pending: ${rec.remaining_pending} pcs`,
      rec.notes ? `Notes: ${rec.notes}` : '',
    ].filter(Boolean).join('\n');
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const downloadReceivePdf = async (rec: NonNullable<typeof printReceiveReceipt>) => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'pt', format: 'a5' });
    const w = doc.internal.pageSize.getWidth();
    doc.setFillColor(10, 14, 26);
    doc.rect(0, 0, w, 64, 'F');
    doc.setTextColor(110, 231, 183);
    doc.setFontSize(9);
    doc.text('JOB-WORK GOODS RECEIPT', w / 2, 24, { align: 'center' });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text('RECEIVING SLIP', w / 2, 46, { align: 'center' });

    doc.setTextColor(71, 85, 105);
    doc.setFontSize(10);
    doc.text(`Receipt No: ${rec.id}   |   Date: ${rec.date}`, w / 2, 86, { align: 'center' });

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(28, 104, w - 56, 176, 8, 8, 'FD');

    const rows = [
      ['Fabricator / Contractor:', rec.worker_name],
      ['Lot # / Style:', `#${rec.lot_no} (${rec.code})`],
      ['Good Received:', `${rec.good_recd} pcs`],
      ['Rejection / Shortage:', `${rec.rejection} Rej / ${rec.shortage} Short`],
      ['Notes:', rec.notes || 'Goods received at warehouse'],
    ];
    let y = 130;
    rows.forEach(([k, v]) => {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(10);
      doc.text(k, 44, y);
      doc.setTextColor(15, 23, 42);
      doc.text(String(v), w - 44, y, { align: 'right' });
      y += 23;
    });

    doc.line(44, 246, w - 44, 246);
    doc.setTextColor(51, 65, 85);
    doc.setFontSize(11);
    doc.text('Remaining Pending:', 44, 268);
    doc.setTextColor(217, 119, 6);
    doc.setFontSize(14);
    doc.text(`${rec.remaining_pending} pcs`, w - 44, 268, { align: 'right' });

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.line(36, 340, 156, 340);
    doc.text('Fabricator Signature', 96, 354, { align: 'center' });
    doc.line(w - 156, 340, w - 36, 340);
    doc.text('Warehouse Receiver', w - 96, 354, { align: 'center' });

    doc.save(`Receiving-${rec.id}-Lot${rec.lot_no}.pdf`);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const [lotsRes, workersRes, prodsRes, usersRes, fabRes, salesRes] = await Promise.all([
        fetch('/api/production/lots').then((r) => r.json()),
        fetch('/api/production/workers').then((r) => r.json()),
        fetch('/api/production/products').then((r) => r.json()),
        fetch('/api/production/users').then((r) => r.json()),
        fetch('/api/production/fabric').then((r) => r.json()),
        fetch('/api/production/sales').then((r) => r.json()),
      ]);
      const matchContractor = (item: any) =>
        !user ||
        user.role !== 'contractor' ||
        item.id === user.contractorId ||
        item.worker_id === user.contractorId ||
        String(item.name || item.worker_name || '').toUpperCase() === String(user.contractorName || user.name || '').toUpperCase();

      if (lotsRes.success) {
        setLots(user?.role === 'contractor' ? (lotsRes.lots || []).filter(matchContractor) : lotsRes.lots);
        setReceiveReceipts(lotsRes.receive_receipts || []);
      }
      if (workersRes.success) {
        const wList = workersRes.workers || [];
        const pList = workersRes.payments || [];
        setContractors(user?.role === 'contractor' ? wList.filter(matchContractor) : wList);
        setPayments(user?.role === 'contractor' ? pList.filter(matchContractor) : pList);
      }
      if (prodsRes.success) setCustomProducts(prodsRes.products || []);
      if (usersRes.success) setErpUsers(usersRes.users || []);
      if (fabRes.success) {
        setFabrics(fabRes.fabrics || []);
        setFabricPayments(fabRes.fabricPayments || []);
        setFabricVendors(fabRes.fabricVendors || []);
        setFabricGrs(fabRes.fabricGrs || []);
      }
      if (salesRes?.success && salesRes.data?.accounting_ledger) {
        setSalesLedger(salesRes.data.accounting_ledger || []);
        const cashCollected = (salesRes.data.accounting_ledger || [])
          .filter((t: any) => Number(t.credit) > 0 && t.payment_mode === 'Cash')
          .reduce((s: number, t: any) => s + (Number(t.credit) || 0), 0);
        setCustomerCollectedTotal(cashCollected);
      }
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const openAddUser = () => {
    setEditingUser(null);
    setUsrName('');
    setUsrEmail('');
    setUsrPassword('');
    setUsrRole('manager');
    setUsrPin('');
    setUsrCanEdit(true);
    setUsrCanDelete(false);
    setUsrCanPay(true);
    setUsrSections(ALL_SECTION_IDS);
    setShowUserModal(true);
  };

  const openEditUser = (u: ErpUser) => {
    requireActionPassword(`Edit User: ${u.name}`, () => {
      setEditingUser(u);
      setUsrName(u.name);
      setUsrEmail(u.email || '');
      setUsrPassword('');
      setUsrRole(u.role);
      setUsrPin('');
      setUsrCanEdit(u.canEdit);
      setUsrCanDelete(u.canDelete);
      setUsrCanPay(u.canPay);
      setUsrSections(Array.isArray(u.allowedSections) && u.allowedSections.length > 0 ? u.allowedSections : ALL_SECTION_IDS);
      setShowUserModal(true);
    });
  };

  const handleSaveUser = async () => {
    const cleanPin = usrPin.trim();
    const cleanEmail = usrEmail.trim();
    const cleanPassword = usrPassword.trim();
    if (!usrName.trim()) {
      showToast('Enter user name');
      return;
    }
    if (!cleanPin && !editingUser?.hasPin && (!cleanEmail || (!cleanPassword && !editingUser?.hasPassword))) {
      showToast('Enter either a 4+ digit PIN or Email + Password');
      return;
    }
    if (cleanPin && cleanPin.length < 4) {
      showToast('PIN must be at least 4 digits');
      return;
    }
    if (cleanEmail && !cleanPassword && !editingUser?.hasPassword) {
      showToast('Enter a password (min 4 chars) for email login');
      return;
    }
    setIsSavingUser(true);
    try {
      const payload = {
        ...(editingUser ? { id: editingUser.id } : {}),
        name: usrName.trim(),
        email: cleanEmail,
        ...(cleanPassword ? { password: cleanPassword } : {}),
        role: usrRole,
        ...(cleanPin ? { pin: cleanPin } : {}),
        canEdit: usrRole === 'owner' ? true : usrCanEdit,
        canDelete: usrRole === 'owner' ? true : usrCanDelete,
        canPay: usrRole === 'owner' ? true : usrCanPay,
        allowedSections: usrRole === 'owner' ? undefined : usrSections,
      };
      const res = await fetch('/api/production/users', {
        method: editingUser ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setShowUserModal(false);
        showToast(editingUser ? `Updated user ${payload.name}` : `Added user ${payload.name}`);
        await fetchData();
      } else {
        showToast(json.error || 'Could not save user');
      }
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleToggleUserActive = async (u: ErpUser) => {
    const res = await fetch('/api/production/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    const json = await res.json();
    if (json.success) {
      showToast(`${u.name} ${!u.active ? 'enabled' : 'disabled'}`);
      await fetchData();
    } else {
      showToast(json.error || 'Action failed');
    }
  };

  const handleDeleteUser = (u: ErpUser) => {
    requireActionPassword(`Delete User: ${u.name}`, async () => {
      const res = await fetch(`/api/production/users?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        showToast(`Deleted user ${u.name}`);
        await fetchData();
      } else {
        showToast(json.error || 'Could not delete user');
      }
    });
  };

  const [selectedLotNos, setSelectedLotNos] = useState<number[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const handleDeleteLot = (lotNo: number) => {
    if (!canDelete) return;
    const target = lots.find((l) => Number(l.lot_no) === Number(lotNo));
    requireActionPassword(`Delete Lot #${lotNo}`, async () => {
      await fetch(`/api/production/lots?lot_no=${lotNo}`, { method: 'DELETE' });
      setSelectedLotNos((prev) => prev.filter((n) => n !== lotNo));
      if (target) {
        setUndoItem({
          label: `Lot #${lotNo}`,
          restore: async () => {
            await fetch('/api/production/lots', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(target),
            });
          },
        });
      }
      showToast(`Deleted Lot #${lotNo}`);
      await fetchData();
    });
  };

  const handleBulkDeleteLots = () => {
    if (!canDelete || selectedLotNos.length === 0) return;
    requireActionPassword(`Delete ${selectedLotNos.length} Selected Lots`, async () => {
      setIsBulkDeleting(true);
      try {
        const res = await fetch('/api/production/lots', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lot_nos: selectedLotNos }),
        });
        const json = await res.json();
        if (json.success) {
          showToast(`Deleted ${json.deletedCount ?? selectedLotNos.length} lots`);
          setSelectedLotNos([]);
          await fetchData();
        } else {
          showToast(json.error || 'Bulk delete failed');
        }
      } finally {
        setIsBulkDeleting(false);
      }
    });
  };

  const handleDeletePayment = (paymentId: string) => {
    if (!canDelete) return;
    const target = payments.find((p) => p.id === paymentId);
    requireActionPassword(`Delete Payment ${paymentId}`, async () => {
      await fetch(`/api/production/workers?payment_id=${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
      if (target) {
        setUndoItem({
          label: `Payment ${paymentId}`,
          restore: async () => {
            await fetch('/api/production/workers', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(target),
            });
          },
        });
      }
      showToast(`Deleted payment ${paymentId}`);
      await fetchData();
    });
  };

  const handleDeleteContractor = (contractorId: string, name: string) => {
    if (!canDelete) return;
    const target = contractors.find((c) => c.id === contractorId);
    requireActionPassword(`Delete Contractor: ${name}`, async () => {
      await fetch(`/api/production/workers?contractor_id=${encodeURIComponent(contractorId)}`, { method: 'DELETE' });
      if (target) {
        setUndoItem({
          label: `Contractor ${name}`,
          restore: async () => {
            await fetch('/api/production/workers', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'add_contractor',
                name: target.name,
                role: target.role,
                tailor_count: target.tailor_count,
                location: 'Ludhiana',
                phone: target.phone,
                pin: target.pin,
              }),
            });
          },
        });
      }
      showToast(`Deleted contractor ${name}`);
      await fetchData();
    });
  };

  const handleAddFabVendor = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nm = newFabVendorName.trim();
    if (!nm) {
      showToast('Enter fabric vendor name');
      return;
    }
    setIsSavingFabVendor(true);
    try {
      const res = await fetch('/api/production/fabric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_vendor',
          name: nm,
          phone: newFabVendorPhone.trim(),
          location: newFabVendorLocation.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setFabSupplier(json.vendor.name);
        setShowAddFabVendorModal(false);
        setInlineNewVendor(false);
        setNewFabVendorName('');
        setNewFabVendorPhone('');
        setNewFabVendorLocation('');
        showToast(`Saved Fabric Vendor: ${json.vendor.name}`);
        await fetchData();
      } else {
        showToast(json.error || 'Could not save vendor');
      }
    } finally {
      setIsSavingFabVendor(false);
    }
  };

  const handleSaveGr = async () => {
    if (!payFabricTarget) return;
    const qty = Math.max(0, Number(grQtyInput) || 0);
    if (qty <= 0) {
      showToast('Enter GR (Goods Return) quantity greater than 0');
      return;
    }
    setIsSavingGr(true);
    try {
      const res = await fetch('/api/production/fabric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'gr_fabric',
          fabric_id: payFabricTarget.id,
          supplier: payFabricTarget.supplier || 'Supplier',
          gr_qty: qty,
          date: grDateInput,
          notes: grNotesInput.trim() || `GR (${qty} ${payFabricTarget.unit || 'mtr'} returned)`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setPayFabricTarget(null);
        setGrQtyInput('');
        setGrNotesInput('');
        showToast(`GR Recorded: ${qty} ${payFabricTarget.unit || 'mtr'} returned for ${payFabricTarget.fabric_name}`);
        await fetchData();
      } else {
        showToast(json.error || 'Failed to record GR');
      }
    } finally {
      setIsSavingGr(false);
    }
  };

  const handleSaveFabric = async () => {
    const validItems = fabBillItems.filter((it) => it.fabric_name.trim() && (Number(it.purchased_mtr) || 0) > 0);
    if (validItems.length === 0) {
      showToast('Enter at least 1 fabric item with name and quantity');
      return;
    }
    setIsSavingFabric(true);
    try {
      let supplierName = fabSupplier.trim();
      if (inlineNewVendor && newFabVendorName.trim()) {
        const vRes = await fetch('/api/production/fabric', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_vendor',
            name: newFabVendorName.trim(),
            phone: newFabVendorPhone.trim(),
            location: newFabVendorLocation.trim(),
          }),
        });
        const vJson = await vRes.json();
        if (vJson.success) {
          supplierName = vJson.vendor.name;
        } else if (vRes.status === 409) {
          supplierName = newFabVendorName.trim();
        }
      }

      const subtotalBill = validItems.reduce(
        (s, it) => s + (Number(it.purchased_mtr) || 0) * (Number(it.rate_per_mtr) || 0),
        0
      );
      const gstPct = fabBillType === 'gst' ? Math.max(0, Number(fabGstPercent) || 0) : 0;
      const grandBillTotal = subtotalBill + Math.round(subtotalBill * gstPct) / 100;
      const initPayAmt =
        fabInitPayType === 'full'
          ? grandBillTotal
          : fabInitPayType === 'advance'
          ? Math.max(0, Number(fabInitPayAmount) || 0)
          : 0;

      const res = await fetch('/api/production/fabric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: validItems.map((it) => ({
            fabric_name: it.fabric_name.trim(),
            unit: it.unit,
            purchased_mtr: Number(it.purchased_mtr) || 0,
            rate_per_mtr: Number(it.rate_per_mtr) || 0,
          })),
          supplier: supplierName,
          date: fabDate,
          credit_days: Number(fabCreditDays) || 30,
          stock_status: fabStockStatus,
          bill_type: fabBillType,
          gst_percent: gstPct,
          initial_payment_amount: initPayAmt,
          initial_payment_mode: fabInitPayMode,
          initial_payment_notes: fabInitPayNotes.trim(),
          notes: fabNotes,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setShowFabricModal(false);
        setInlineNewVendor(false);
        setNewFabVendorName('');
        setNewFabVendorPhone('');
        setNewFabVendorLocation('');
        setFabName('');
        setFabSupplier('');
        setFabUnit('mtr');
        setFabPurchasedMtr('');
        setFabRatePerMtr('');
        setFabBillItems([{ fabric_name: '', unit: 'mtr', purchased_mtr: '', rate_per_mtr: '' }]);
        setFabCreditDays('30');
        setFabStockStatus('received');
        setFabBillType('kacha');
        setFabGstPercent('5');
        setFabInitPayType('none');
        setFabInitPayAmount('');
        setFabInitPayMode('Cash');
        setFabInitPayNotes('');
        setFabNotes('');
        const payMsg = initPayAmt > 0 ? ` · Paid ₹${initPayAmt.toLocaleString('en-IN')}` : '';
        showToast(
          fabStockStatus === 'in_transit'
            ? `Saved ${validItems.length} item(s) as Upcoming!${payMsg}`
            : `Added ${validItems.length} item(s) to Fabric Stock!${payMsg}`
        );
        await fetchData();
      } else {
        showToast(json.error || 'Could not save fabric');
      }
    } finally {
      setIsSavingFabric(false);
    }
  };

  const handleMarkFabricReceived = (fab: FabricBatch) => {
    setReceiveUpcomingTarget(fab);
    setRecUpQty(String(fab.purchased_mtr || ''));
    setRecUpRate(String(fab.rate_per_mtr || ''));
    setRecUpDate(new Date().toISOString().slice(0, 10));
    setRecUpNotes(fab.notes || '');
  };

  const handleConfirmReceiveUpcoming = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!receiveUpcomingTarget) return;
    const qty = Number(recUpQty) || 0;
    const rate = Number(recUpRate) || 0;
    if (qty <= 0) {
      showToast('Enter received quantity greater than 0');
      return;
    }
    setIsSavingRecUp(true);
    try {
      const res = await fetch('/api/production/fabric', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: receiveUpcomingTarget.id,
          stock_status: 'received',
          purchased_mtr: qty,
          rate_per_mtr: rate,
          received_date: recUpDate || new Date().toISOString().slice(0, 10),
          notes: recUpNotes.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Received "${receiveUpcomingTarget.fabric_name}" (${qty} ${receiveUpcomingTarget.unit || 'mtr'} @ ₹${rate}) into Fabric In Stock!`);
        setReceiveUpcomingTarget(null);
        await fetchData();
      } else {
        showToast(json.error || 'Could not update fabric status');
      }
    } catch {
      showToast('Failed to mark fabric received');
    } finally {
      setIsSavingRecUp(false);
    }
  };

  const handleDeleteFabricPayment = (paymentId: string) => {
    if (!canDelete) return;
    requireActionPassword(`Delete Fabric Payment ${paymentId}`, async () => {
      await fetch(`/api/production/fabric?payment_id=${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
      showToast(`Deleted fabric payment ${paymentId}`);
      await fetchData();
    });
  };

  const handleDeleteFabric = (id: string, name: string) => {
    if (!canDelete) return;
    const target = fabrics.find((f) => f.id === id);
    requireActionPassword(`Delete Fabric: ${name}`, async () => {
      await fetch(`/api/production/fabric?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (target) {
        setUndoItem({
          label: `Fabric ${name}`,
          restore: async () => {
            await fetch('/api/production/fabric', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fabric_name: target.fabric_name,
                supplier: target.supplier,
                unit: target.unit,
                purchased_mtr: target.purchased_mtr,
                rate_per_mtr: target.rate_per_mtr,
                date: target.date,
                credit_days: target.credit_days,
                notes: target.notes,
              }),
            });
          },
        });
      }
      showToast(`Deleted fabric ${name}`);
      await fetchData();
    });
  };

  const handleDeleteFabricGr = (grId: string, label: string) => {
    if (!canDelete) return;
    requireActionPassword(`Delete GR Entry: ${label}`, async () => {
      await fetch(`/api/production/fabric?gr_id=${encodeURIComponent(grId)}`, { method: 'DELETE' });
      showToast(`Deleted GR entry ${grId}`);
      await fetchData();
    });
  };

  useEffect(() => {
    fetchData();
  }, [user?.role, user?.contractorId]);

  const runOCR = async (imageSrc: string) => {
    if (!imageSrc) {
      showToast('Please upload a register or challan image first');
      return;
    }
    setIsScanning(true);
    setOcrSuccess(false);
    setCommitSuccess(false);
    try {
      const res = await fetch('/api/production/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: imageSrc }),
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        showToast(`AI Scan failed (${res.status})`);
        return;
      }
      if (data.success) {
        setExtractedRows(data.data);
        setOcrSuccess(true);
        showToast(`Extracted ${data.data?.length || 0} rows from sheet!`);
      } else {
        showToast(data.error || 'Could not extract rows from image');
      }
    } catch (err: any) {
      console.error('OCR error:', err);
      showToast(err?.message || 'AI Scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          const compressed = ctx ? (ctx.drawImage(img, 0, 0, w, h), canvas.toDataURL('image/jpeg', 0.82)) : dataUrl;
          setRegisterImage(compressed);
          setRotation(0);
          setZoomLevel(1);
          runOCR(compressed);
        };
        img.onerror = () => {
          setRegisterImage(dataUrl);
          setRotation(0);
          setZoomLevel(1);
          runOCR(dataUrl);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCommitLots = async () => {
    if (extractedRows.length === 0) return;
    const existingNos = new Set(lots.map((l) => Number(l.lot_no)));
    const dupes = extractedRows.filter((r) => existingNos.has(Number(r.lot_no))).map((r) => `#${r.lot_no}`);
    if (dupes.length > 0) {
      showToast(`Duplicate Lot # not allowed (${Array.from(new Set(dupes)).join(', ')} already exists)!`);
      return;
    }
    try {
      const res = await fetch('/api/production/lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lots: extractedRows }),
      });
      const data = await res.json();
      if (data.success) {
        setCommitSuccess(true);
        fetchData();
        setTimeout(() => {
          setActiveView('list');
          setCommitSuccess(false);
        }, 1200);
      } else {
        showToast(data.error || 'Could not import lots');
      }
    } catch (err) {
      console.error('Commit error:', err);
    }
  };

  const handleReceivePieces = async () => {
    if (!receiveLot) return;
    const qty = Math.max(0, Number(receiveQtyInput) || 0);
    const rej = Math.max(0, Number(receiveRejInput) || 0);
    const short = Math.max(0, Number(receiveShortInput) || 0);
    const total = qty + rej + short;
    const pending = getPending(receiveLot);
    if (total <= 0) {
      showToast('Enter at least 1 piece in Received, Rejection, or Shortage');
      return;
    }
    if (total > pending) {
      showToast(`Total (${total} pcs) exceeds pending (${pending} pcs) on Lot #${receiveLot.lot_no}.`);
      return;
    }
    setIsSavingReceive(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lot_no: receiveLot.lot_no,
          add_received_qty: qty,
          add_rejection_qty: rej,
          add_shortage_qty: short,
          received_date: receiveDateInput || new Date().toISOString().slice(0, 10),
          receive_location: receiveLocation,
          closure_note: receiveNoteInput.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        const parts = [];
        if (qty > 0) parts.push(`+${qty} Recd`);
        if (rej > 0) parts.push(`+${rej} Rej`);
        if (short > 0) parts.push(`+${short} Short`);
        showToast(`Lot #${receiveLot.lot_no}: ${parts.join(', ')}`);
        const recDate = receiveDateInput || new Date().toISOString().slice(0, 10);
        const receipt = json.receipt || {
          id: `REC-${String(receiveReceipts.length + 1).padStart(3, '0')}`,
          date: recDate,
          lot_no: receiveLot.lot_no,
          code: receiveLot.code,
          worker_id: receiveLot.worker_id || '',
          worker_name: receiveLot.worker_name,
          good_recd: qty,
          rejection: rej,
          shortage: short,
          remaining_pending: Math.max(0, pending - total),
          notes: receiveNoteInput.trim(),
        };
        setReceiveLot(null);
        setReceiveQtyInput('');
        setReceiveRejInput('0');
        setReceiveShortInput('0');
        setReceiveNoteInput('');
        setPrintReceiveReceipt(receipt);
        if (autoSendReceiveWhatsApp) sendReceiveWhatsApp(receipt);
        await fetchData();
      } else {
        showToast(json.error || 'Failed to update lot');
      }
    } finally {
      setIsSavingReceive(false);
    }
  };

  const handleAcceptLot = async (lot: LotRow) => {
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'accept_lot',
          lot_no: lot.lot_no,
          contractor_name: user?.name || lot.worker_name,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Accepted Lot #${lot.lot_no} (${getGiven(lot)} pcs)`);
        await fetchData();
      } else {
        showToast(json.error || 'Could not accept lot');
      }
    } catch {
      showToast('Failed to accept lot');
    }
  };

  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositModalLot) return;
    const qty = Math.max(0, Number(depositQty) || 0);
    const pending = getPending(depositModalLot);
    if (qty <= 0 || qty > pending) {
      showToast(`Enter pieces between 1 and ${pending}`);
      return;
    }
    setIsSavingDeposit(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit_deposit',
          lot_no: depositModalLot.lot_no,
          qty,
          location: depositLocation,
          notes: depositNotes.trim(),
          contractor_name: user?.name || depositModalLot.worker_name,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Deposit request sent for Lot #${depositModalLot.lot_no} (${qty} pcs → ${depositLocation})`);
        setDepositModalLot(null);
        setDepositQty('');
        setDepositNotes('');
        await fetchData();
      } else {
        showToast(json.error || 'Could not submit deposit');
      }
    } finally {
      setIsSavingDeposit(false);
    }
  };

  const handleAcceptDeposit = async (lot: LotRow) => {
    if (!lot.pending_deposit) return;
    const dep = lot.pending_deposit;
    const pending = getPending(lot);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lot_no: lot.lot_no,
          add_received_qty: dep.qty,
          add_rejection_qty: 0,
          add_shortage_qty: 0,
          received_date: dep.date || new Date().toISOString().slice(0, 10),
          receive_location: dep.location,
          closure_note: dep.notes || `Accepted contractor deposit (${dep.qty} pcs)`,
          clear_pending_deposit: true,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Accepted ${dep.qty} pcs deposit on Lot #${lot.lot_no} (${dep.location})`);
        setPrintReceiveReceipt(json.receipt || {
          id: `REC-${String(receiveReceipts.length + 1).padStart(3, '0')}`,
          date: dep.date || new Date().toISOString().slice(0, 10),
          lot_no: lot.lot_no,
          code: lot.code,
          worker_id: lot.worker_id || '',
          worker_name: lot.worker_name,
          good_recd: dep.qty,
          rejection: 0,
          shortage: 0,
          remaining_pending: Math.max(0, pending - dep.qty),
          notes: dep.notes || `Contractor deposit accepted → ${dep.location}`,
        });
        await fetchData();
      } else {
        showToast(json.error || 'Could not accept deposit');
      }
    } catch {
      showToast('Failed to accept deposit');
    }
  };

  const handleRejectDeposit = async (lot: LotRow) => {
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject_deposit', lot_no: lot.lot_no }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Rejected deposit request on Lot #${lot.lot_no}`);
        await fetchData();
      }
    } catch {
      showToast('Failed to reject deposit');
    }
  };

  const openEditLot = (lot: LotRow) => {
    requireActionPassword(`Edit Lot #${lot.lot_no} & Receiving`, () => {
      setEditLotTarget(lot);
      setEditLotNo(String(lot.lot_no));
      setEditLotDate(lot.date || new Date().toISOString().slice(0, 10));
      setEditLotRecDate(lot.received_date || '');
      const matchedC = contractors.find(
        (c) => c.id === lot.worker_id || c.name.toUpperCase() === lot.worker_name?.toUpperCase()
      );
      setEditLotContractorId(isCutOnlyLot(lot) ? '__CUT_ONLY__' : (matchedC?.id || lot.worker_id || '__CUT_ONLY__'));
      setEditLotCode(lot.code || '');
      setEditLotSize(lot.size || '');
      setEditLotGiven(String(getGiven(lot)));
      setEditLotRecd(String(getReceived(lot)));
      setEditLotRej(String(getRejection(lot)));
      setEditLotShort(String(getShortage(lot)));
      setEditLotRate(String(lot.stitching_rate ?? 0));
      setEditLotFabricId(lot.fabric_id || '');
      setEditLotFabricMtr(String(lot.fabric_consumed_mtr ?? ''));
      setEditLotStatus((lot.status as any) || 'cutting');
      setEditLotNotes(lot.closure_note || '');
    });
  };

  const handleSaveEditLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editLotTarget) return;
    const given = Math.max(1, Number(editLotGiven) || 1);
    const recd = Math.max(0, Number(editLotRecd) || 0);
    const rej = Math.max(0, Number(editLotRej) || 0);
    const short = Math.max(0, Number(editLotShort) || 0);
    if (recd + rej + short > given) {
      showToast(`Received + Rejection + Shortage (${recd + rej + short}) cannot exceed Given (${given}).`);
      return;
    }

    const isUnassigned = editLotContractorId === '__CUT_ONLY__' || !editLotContractorId;
    const contractor = isUnassigned ? null : contractors.find((c) => c.id === editLotContractorId);
    const fabric = fabrics.find((f) => f.id === editLotFabricId);
    setIsSavingEditLot(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_lot_no: editLotTarget.lot_no,
          lot_no: Number(editLotNo) || editLotTarget.lot_no,
          date: editLotDate,
          received_date: editLotRecDate,
          worker_id: isUnassigned ? '' : (contractor?.id || editLotTarget.worker_id),
          worker_name: isUnassigned ? 'UNASSIGNED (Cut Only)' : (contractor?.name || editLotTarget.worker_name),
          worker_hindi: isUnassigned ? 'Pending Assignment' : (contractor?.hindi_name || editLotTarget.worker_hindi),
          code: editLotCode.trim(),
          size: editLotSize.trim(),
          given_qty: given,
          received_qty: recd,
          rejection_qty: rej,
          shortage_qty: short,
          stitching_rate: Number(editLotRate) || 0,
          fabric_id: editLotFabricId,
          fabric_name: fabric?.fabric_name || editLotTarget.fabric_name || '',
          fabric_consumed_mtr: Number(editLotFabricMtr) || 0,
          status: isUnassigned ? 'cut_only' : editLotStatus,
          closure_note: editLotNotes.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setEditLotTarget(null);
        showToast(`Updated Lot #${editLotNo} successfully!`);
        await fetchData();
      } else {
        showToast(json.error || 'Failed to update lot');
      }
    } finally {
      setIsSavingEditLot(false);
    }
  };

  const DESIGN_PRESETS = useMemo(() => {
    return customProducts.map((p) => ({
      code: p.code,
      rate: p.job_work_rate,
      size: p.sizes,
      default_fabric_id: p.default_fabric_id || '',
    }));
  }, [customProducts]);

  const openAddProduct = () => {
    if (!canEdit) {
      showToast('View-only access: you cannot add products.');
      return;
    }
    setEditingProduct(null);
    setProdCode('');
    setProdName('');
    setProdCategory('Gents');
    setProdGsm('270 GSM');
    setProdSizes('M / L / XL');
    setProdJobRate('');
    setProdWholesaleRate('');
    setProdImage('');
    setProdNotes('');
    setProdDefaultFabricId(fabrics[0]?.id || '');
    setShowProductModal(true);
  };

  const openEditProduct = (p: CustomProduct) => {
    requireActionPassword(`Edit Product: ${p.code}`, () => {
      setEditingProduct(p);
      setProdCode(p.code);
      setProdName(p.name);
      setProdCategory(p.category);
      setProdGsm(p.gsm);
      setProdSizes(p.sizes);
      setProdJobRate(String(p.job_work_rate));
      setProdWholesaleRate(String(p.wholesale_rate));
      setProdImage(p.image);
      setProdNotes(p.notes || '');
      setProdDefaultFabricId(p.default_fabric_id || '');
      setShowProductModal(true);
    });
  };

  const handleProdImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setProdImage(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async () => {
    if (!prodCode.trim()) {
      showToast('Enter Design Code');
      return;
    }
    setIsSavingProduct(true);
    try {
      const payload = {
        ...(editingProduct ? { id: editingProduct.id } : {}),
        code: prodCode.trim().toUpperCase(),
        name: prodName.trim() || prodCode.trim().toUpperCase(),
        category: prodCategory,
        gsm: prodGsm,
        sizes: prodSizes,
        job_work_rate: Number(prodJobRate) || 0,
        wholesale_rate: Number(prodWholesaleRate) || 0,
        image: prodImage,
        notes: prodNotes,
        default_fabric_id: prodDefaultFabricId,
      };
      const res = await fetch('/api/production/products', {
        method: editingProduct ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setShowProductModal(false);
        showToast(editingProduct ? `Updated ${payload.code}` : `Added ${payload.code} to Product Master!`);
        await fetchData();
      } else {
        showToast(json.error || 'Could not save product');
      }
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = (id: string, code: string) => {
    requireActionPassword(`Delete Product: ${code}`, async () => {
      await fetch(`/api/production/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast(`Deleted ${code}`);
      await fetchData();
    });
  };

  const openAddLotModal = () => {
    if (!canEdit) {
      showToast('View-only access: you cannot issue lots.');
      return;
    }
    const maxLot = lots.reduce((max, l) => Math.max(max, Number(l.lot_no) || 0), 100);
    setNewLotNo(String(maxLot + 1));
    if (contractors.length > 0 && !contractors.some((c) => c.id === newLotContractorId)) {
      setNewLotContractorId(contractors[0].id);
    }
    const availableFab = fabrics.find((f) => (Number(f.remaining_mtr) || 0) > 0);
    const currentFab1Valid = fabrics.some((f) => f.id === newLotFabricId && (Number(f.remaining_mtr) || 0) > 0);
    if (!currentFab1Valid) {
      setNewLotFabricId(availableFab ? availableFab.id : '');
    }
    const currentFab2Valid = fabrics.some((f) => f.id === newLotFabric2Id && (Number(f.remaining_mtr) || 0) > 0);
    if (!currentFab2Valid && newLotFabric2Id) {
      setNewLotFabric2Id('');
    }
    setShowAddLotModal(true);
  };

  const openReceiveModal = (targetLot?: LotRow) => {
    if (!canEdit) {
      showToast('View-only access: you cannot receive lots.');
      return;
    }
    const pendingLots = lots.filter((l) => getPending(l) > 0 && !isCutOnlyLot(l));
    const chosen = targetLot || pendingLots[0] || null;
    if (!chosen) {
      showToast('No assigned pending lots to receive!');
      return;
    }
    setReceiveContractorFilter(targetLot ? (targetLot.worker_name || 'ALL') : 'ALL');
    setReceiveLot(chosen);
    setReceiveQtyInput(String(Math.min(50, getPending(chosen))));
    setReceiveRejInput('0');
    setReceiveShortInput('0');
    setReceiveNoteInput('');
  };

  const isCutOnlyLot = (l: LotRow) =>
    l.status === 'cut_only' || (!l.worker_id && (!l.worker_name || l.worker_name.toUpperCase().includes('UNASSIGNED')));

  const handleAssignJobWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalLot) return;
    const contractor = contractors.find((c) => c.id === assignContractorId) || contractors[0];
    if (!contractor) {
      showToast('Please add a contractor first!');
      return;
    }
    setIsSavingAssign(true);
    try {
      const res = await fetch('/api/production/lots', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original_lot_no: assignModalLot.lot_no,
          date: assignDate || assignModalLot.date,
          worker_id: contractor.id,
          worker_name: contractor.name,
          worker_hindi: contractor.hindi_name || '',
          stitching_rate: Number(assignRate) || assignModalLot.stitching_rate || 0,
          status: 'cutting',
        }),
      });
      const json = await res.json();
      if (json.success) {
        const assignedLot = assignModalLot;
        const assignedRate = Number(assignRate) || assignedLot.stitching_rate || 0;
        const assignedDate = assignDate || assignedLot.date;
        setAssignModalLot(null);
        showToast(`Lot #${assignedLot.lot_no} assigned to ${contractor.name}!`);
        if (autoSendAssignWhatsApp) {
          const rawPhone = (contractor.phone || '').replace(/\D/g, '');
          const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
          const msg = [
            `*LOT ISSUE SLIP — #${assignedLot.lot_no}*`,
            `Date: ${assignedDate}`,
            `Contractor: ${contractor.name}`,
            `Design: ${assignedLot.code} (${assignedLot.size || 'Std'})`,
            `Given Pcs: ${getGiven(assignedLot)} pcs`,
            `Rate: ₹${assignedRate}/pc`,
            assignedLot.fabric_name ? `Fabric: ${assignedLot.fabric_name}` : '',
          ]
            .filter(Boolean)
            .join('\n');
          window.open(
            waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
            '_blank'
          );
        }
        if (autoSendPrinterWhatsApp && assignedLot.printer_name) {
          setTimeout(() => {
            sendPrinterWhatsApp({
              lot_no: assignedLot.lot_no,
              date: assignedDate,
              printer_name: assignedLot.printer_name || '',
              code: assignedLot.code,
              size: assignedLot.size,
              pieces: getGiven(assignedLot),
              worker_name: contractor.name,
              printer_status: assignedLot.printer_status,
            });
          }, autoSendAssignWhatsApp ? 500 : 0);
        }
        await fetchData();
      } else {
        showToast(json.error || 'Failed to assign job-worker');
      }
    } finally {
      setIsSavingAssign(false);
    }
  };

  const handleAddManualLot = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e && 'preventDefault' in e) e.preventDefault();
    const isCutOnly = newLotContractorId === '__CUT_ONLY__' || (!newLotContractorId && contractors.length === 0);
    const contractor = isCutOnly ? null : (contractors.find((c) => c.id === newLotContractorId) || contractors[0] || null);
    if (!isCutOnly && !contractor) {
      showToast('Select a contractor or choose "Cut Only (Not Assigned Yet)"');
      return;
    }
    const given = Math.max(1, Number(newLotGiven) || 0);
    const rate = Math.max(0, Number(newLotRate) || 0);
    const lotNum = Number(newLotNo) || 101;
    if (lots.some((l) => Number(l.lot_no) === lotNum)) {
      showToast(`Lot #${lotNum} already exists! A used lot number cannot be reused.`);
      return;
    }
    const selectedFabric = fabrics.find((f) => f.id === newLotFabricId);
    const consumedMtr = Number(newLotFabricMtr) || 0;
    const selectedFabric2 = fabrics.find((f) => f.id === newLotFabric2Id);
    const consumedMtr2 = Number(newLotFabric2Mtr) || 0;

    if (!selectedFabric) {
      showToast('Lack of fabric! Please purchase/select a fabric in stock before issuing a lot.');
      return;
    }
    if (consumedMtr <= 0) {
      showToast('Enter fabric meters/kg consumed for cutting this lot.');
      return;
    }
    if (consumedMtr > selectedFabric.remaining_mtr) {
      showToast(`Lack of fabric stock! Only ${selectedFabric.remaining_mtr} ${selectedFabric.unit || 'mtr'} of "${selectedFabric.fabric_name}" left.`);
      return;
    }
    if (selectedFabric2 && consumedMtr2 > 0) {
      if (selectedFabric2.id === selectedFabric.id && consumedMtr + consumedMtr2 > selectedFabric.remaining_mtr) {
        showToast(`Combined qty (${consumedMtr + consumedMtr2}) exceeds ${selectedFabric.remaining_mtr} left in "${selectedFabric.fabric_name}".`);
        return;
      }
      if (consumedMtr2 > selectedFabric2.remaining_mtr) {
        showToast(`Lack of Fabric 2 stock! Only ${selectedFabric2.remaining_mtr} ${selectedFabric2.unit || 'mtr'} of "${selectedFabric2.fabric_name}" left.`);
        return;
      }
    }

    const validExtraFabrics = extraLotFabrics
      .filter((ef) => ef.fabric_id && (Number(ef.mtr) || 0) > 0)
      .map((ef) => ({
        fabric_id: ef.fabric_id,
        fabric_name: fabrics.find((f) => f.id === ef.fabric_id)?.fabric_name || '',
        mtr: Number(ef.mtr) || 0,
        rate: Number(fabrics.find((f) => f.id === ef.fabric_id)?.rate_per_mtr) || 0,
      }));

    const totalFabCost =
      consumedMtr * (Number(selectedFabric.rate_per_mtr) || 0) +
      (selectedFabric2 && consumedMtr2 > 0 ? consumedMtr2 * (Number(selectedFabric2.rate_per_mtr) || 0) : 0) +
      validExtraFabrics.reduce((s, ef) => s + ef.mtr * ef.rate, 0);
    const fabricCostPerPc = given > 0 ? Number((totalFabCost / given).toFixed(2)) : 0;
    const cuttingRate = Math.max(0, Number(newLotCuttingRate) || 0);
    const processRate = Math.max(0, Number(newLotProcessRate) || 0);
    const costPricePerPc = Number((fabricCostPerPc + cuttingRate + processRate + rate).toFixed(2));
    const retailPrice = Math.max(0, Number(newLotRetailPrice) || 0);
    const cleanCode = (newLotCode.trim() || 'STYLE-01').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase() || 'LOT';
    const autoBarcode = `LS-${lotNum}-${cleanCode}`;

    setIsSavingLot(true);
    try {
      const payload: LotRow = {
        lot_no: lotNum,
        date: newLotDate || new Date().toISOString().slice(0, 10),
        code: newLotCode.trim() || 'STYLE-01',
        master: newLotMaster.trim() || 'MAIN',
        cutting_rate: cuttingRate,
        process_rate: processRate,
        fabric_cost_per_pc: fabricCostPerPc,
        cost_price_per_pc: costPricePerPc,
        retail_price: retailPrice,
        barcode: autoBarcode,
        factory: newLotFactory,
        size: newLotSize.trim() || 'M / L / XL',
        weight: Number((given * 0.25).toFixed(1)),
        given_qty: given,
        received_qty: 0,
        pieces: given,
        colour: newLotColour.trim() || 'MIX',
        worker_id: contractor ? contractor.id : '',
        worker_name: contractor ? contractor.name : 'UNASSIGNED (Cut Only)',
        worker_hindi: contractor ? (contractor.hindi_name || '') : 'Pending Assignment',
        challan_no: lotNum,
        stitching_rate: rate,
        wage_earned: 0,
        status: isCutOnly ? 'cut_only' : 'cutting',
        ...(newLotPrinterName.trim()
          ? {
              printer_name: newLotPrinterName.trim(),
              printer_status: newLotPrinterStatus,
            }
          : {}),
        ...(selectedFabric && consumedMtr > 0
          ? {
              fabric_id: selectedFabric.id,
              fabric_name: selectedFabric.fabric_name,
              fabric_consumed_mtr: consumedMtr,
            }
          : {}),
        ...(selectedFabric2 && consumedMtr2 > 0
          ? {
              fabric_2_id: selectedFabric2.id,
              fabric_2_name: selectedFabric2.fabric_name,
              fabric_2_consumed_mtr: consumedMtr2,
            }
          : {}),
        ...(validExtraFabrics.length > 0
          ? {
              extra_fabrics: validExtraFabrics.map(({ fabric_id, fabric_name, mtr }) => ({ fabric_id, fabric_name, mtr })),
            }
          : {}),
      };

      const res = await fetch('/api/production/lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddLotModal(false);
        showToast(`Lot #${lotNum} issued to ${payload.worker_name} (${given} pcs)!`);
        if (autoSendIssueWhatsApp && !isCutOnly) {
          const rawPhone = (contractor?.phone || '').replace(/\D/g, '');
          const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
          const msg = [
            `*LOT ISSUE SLIP — #${lotNum}*`,
            `Date: ${payload.date}`,
            `Contractor: ${payload.worker_name}`,
            `Design: ${payload.code} (${payload.size})`,
            `Given Pcs: ${given} pcs`,
            `Rate: ₹${rate}/pc`,
            payload.printer_name ? `Via Printer/Process: ${payload.printer_name}` : '',
            payload.fabric_name ? `Fabric: ${payload.fabric_name}` : '',
          ]
            .filter(Boolean)
            .join('\n');
          window.open(
            waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
            '_blank'
          );
        }
        if (autoSendPrinterWhatsApp && payload.printer_name) {
          setTimeout(() => {
            sendPrinterWhatsApp({
              lot_no: lotNum,
              date: payload.date,
              printer_name: payload.printer_name || '',
              code: payload.code,
              size: payload.size,
              pieces: given,
              worker_name: payload.worker_name,
              printer_status: payload.printer_status,
            });
          }, autoSendIssueWhatsApp && !isCutOnly ? 500 : 0);
        }
        await fetchData();
      } else {
        showToast(`Error: ${json.error || 'Could not issue lot'}`);
      }
    } catch (err) {
      console.error('Issue lot error:', err);
      showToast('Failed to issue lot. Check connection.');
    } finally {
      setIsSavingLot(false);
    }
  };

  const sendPrinterWhatsApp = (lotInfo: {
    lot_no: number | string;
    date: string;
    printer_name: string;
    code: string;
    size?: string;
    pieces: number;
    worker_name: string;
    printer_status?: string;
  }) => {
    const printerUnit = contractors.find(
      (c) => c.name.trim().toLowerCase() === lotInfo.printer_name.trim().toLowerCase()
    );
    const rawPhone = (printerUnit?.phone || '').replace(/\D/g, '');
    const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const msg = [
      `*PRINTER / PROCESS SLIP — #${lotInfo.lot_no}*`,
      `Date: ${lotInfo.date}`,
      `Process Unit: ${lotInfo.printer_name}`,
      `Design: ${lotInfo.code}${lotInfo.size ? ` (${lotInfo.size})` : ''}`,
      `Qty: ${lotInfo.pieces} pcs`,
      `For Contractor: ${lotInfo.worker_name}`,
      `Status: ${lotInfo.printer_status === 'sent_to_contractor' ? 'Sent to Contractor' : 'At Printer'}`,
    ].join('\n');
    window.open(
      waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleAskAssistant = async (queryText?: string) => {
    const text = queryText || chatInput;
    if (!text.trim()) return;
    setChatMessages((prev) => [
      ...prev,
      { sender: 'user', text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
    ]);
    if (!queryText) setChatInput('');
    setIsAsking(true);
    try {
      const res = await fetch('/api/production/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text }),
      });
      const data = await res.json();
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.response || data.reply || 'Sorry, could not process that.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setChatMessages((prev) => [...prev, { sender: 'bot', text: 'Error connecting to assistant.', time: 'Now' }]);
    } finally {
      setIsAsking(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Helpers for Given / Received / Rejection / Shortage / Pending
  const getGiven = (l: LotRow) => Number(l.given_qty ?? l.pieces) || 0;
  const getReceived = (l: LotRow) => Number(l.received_qty ?? l.pieces) || 0;
  const getRejection = (l: LotRow) => Number(l.rejection_qty ?? 0) || 0;
  const getShortage = (l: LotRow) => Number(l.shortage_qty ?? 0) || 0;
  const getPending = (l: LotRow) => Math.max(0, getGiven(l) - (getReceived(l) + getRejection(l) + getShortage(l)));
  const getDaysPending = (l: LotRow) => {
    if (getPending(l) <= 0 || !l.date) return 0;
    const d = new Date(l.date);
    if (Number.isNaN(d.getTime())) return 0;
    const now = new Date();
    const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const lotMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.max(0, Math.floor((todayMid - lotMid) / 86400000));
  };

  // KPIs
  const totalGivenPcs = useMemo(() => lots.reduce((acc, l) => acc + getGiven(l), 0), [lots]);
  const totalReceivedPcs = useMemo(() => lots.reduce((acc, l) => acc + getReceived(l), 0), [lots]);
  const totalPendingPcs = useMemo(() => lots.reduce((acc, l) => acc + getPending(l), 0), [lots]);
  const totalWagesEarned = useMemo(() => lots.reduce((acc, l) => acc + (Number(l.wage_earned) || 0), 0), [lots]);
  const totalWagesPaid = useMemo(() => contractors.reduce((acc, c) => acc + (Number(c.total_paid) || 0), 0), [contractors]);
  const totalWagesPending = useMemo(() => contractors.reduce((acc, c) => acc + Math.max(0, Number(c.pending_balance) || 0), 0), [contractors]);

  // Filtering Lots
  const filteredLots = useMemo(() => {
    return lots.filter((l) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        String(l.lot_no).includes(q) ||
        (l.code || '').toLowerCase().includes(q) ||
        (l.master || '').toLowerCase().includes(q) ||
        (l.factory || '').toLowerCase().includes(q) ||
        (l.worker_name || '').toLowerCase().includes(q) ||
        (l.colour || '').toLowerCase().includes(q);

      const pending = getPending(l);
      const recd = getReceived(l);
      let matchesFilter = true;
      if (activeFilter === 'CUT ONLY') matchesFilter = isCutOnlyLot(l);
      else if (activeFilter === 'PENDING') matchesFilter = pending > 0;
      else if (activeFilter === 'PARTIAL') matchesFilter = recd > 0 && pending > 0;
      else if (activeFilter === 'COMPLETE') matchesFilter = pending === 0;
      else if (activeFilter === 'UNIT-A') matchesFilter = l.factory === 'UNIT-A';
      else if (activeFilter === 'UNIT-B') matchesFilter = l.factory === 'UNIT-B';
      else if (activeFilter === 'UNIT-C') matchesFilter = l.factory === 'UNIT-C';

      return matchesSearch && matchesFilter;
    });
  }, [lots, searchQuery, activeFilter]);

  const groupedLots = useMemo(() => {
    if (groupBy === 'none') return { 'All Job-Work Lots': filteredLots };
    const groups: { [key: string]: LotRow[] } = {};
    filteredLots.forEach((l) => {
      let key = 'Other';
      if (groupBy === 'worker') key = `Contractor: ${l.worker_name || 'UNASSIGNED'}`;
      else if (groupBy === 'master') key = `Cutting Master: ${l.master || 'UNASSIGNED'}`;
      else if (groupBy === 'factory') key = `Unit: ${l.factory || 'MAIN'}`;
      else if (groupBy === 'status') key = `${(STATUS_CONFIG[l.status || 'verified']?.label || 'Verified').toUpperCase()}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(l);
    });
    return groups;
  }, [filteredLots, groupBy]);

  const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
    overview: { title: 'Job-Work Overview', subtitle: `${contractors.length} contractors · ${totalPendingPcs.toLocaleString('en-IN')} pcs currently pending` },
    list: { title: 'Job-Work Lots (Given vs Received)', subtitle: `${filteredLots.length} of ${lots.length} lots · Track receiving & pending balances` },
    lot_register: { title: 'Daily Lot Cut Register', subtitle: 'Date-wise, serial-wise & month-wise register of all cut lots with cost, MRP & barcode' },
    kanban: { title: 'Job-Work Stage Board', subtitle: 'Issued → Partial Received → Full Received → Packed' },
    scanner: { title: 'AI Challan & Register Scanner', subtitle: 'Scan job-work register with Gemini Vision' },
    wages: { title: 'Contractors & Payments', subtitle: `${contractors.length} contractors · ₹${totalWagesPending.toLocaleString('en-IN')} payment due` },
    daybook: { title: 'Daily Day Book & Payment History', subtitle: `${payments.length} payments · ${lots.length} lots · Printable Payment Parchi` },
    fabric: { title: 'Fabric Stock & Lot Consumption', subtitle: `${fabrics.reduce((s, f) => s + f.remaining_mtr, 0).toLocaleString('en-IN')} mtr available in stock` },
    warehouse: { title: 'Warehouse Ready Stock', subtitle: `${totalReceivedPcs.toLocaleString('en-IN')} ready pcs received from contractors` },
    products: { title: 'Product Master (Self-Service Catalog)', subtitle: `${customProducts.length} products · Manage rates, GSM, sizes & photos` },
    analytics: { title: 'Contractor Analytics', subtitle: 'Pending pieces & output breakdown across contractors' },
    color_avg: { title: 'Color-Wise Average Calculator', subtitle: 'Compare yard/mtr/kg per piece across colors — find best & highest consumption' },
    rejections: { title: 'Rejections & Alterations Account', subtitle: 'Consolidated pool of rejected pcs, Master repair batches & panel/part swaps' },
    assistant: { title: 'AI Job-Work Assistant', subtitle: 'Ask anything about contractors, pending pcs & payments' },
    approvals: { title: 'Pending Approval Queue (Owner Only)', subtitle: 'Approve Cutting Master entries & Warehouse receive entries' },
    notifications: { title: 'Notifications & Live Alerts (Owner Only)', subtitle: `${ownerNotifs.unreadCount} unread · ${ownerNotifs.pendingApprovals} waiting for approval` },
    users: { title: 'Users & Access Control (Owner Only)', subtitle: `${erpUsers.length} users · Manage PINs, roles, Edit & Delete permissions` },
    audit: { title: 'Activity Log & Trash (Owner Only)', subtitle: `${auditLogs.length} logged actions · ${trashItems.length} soft-deleted items recoverable` },
  };

  const currentPage = PAGE_TITLES[activeView] || PAGE_TITLES.overview;

  // Dedicated restricted portals for Cutting Master & Warehouse Receiver
  if (role === 'cutting_master') {
    return (
      <ErpGate pageTitle="Cutting Master Portal" pageSubtitle="Cut Entry & Private Ledger" requiredRole="manager">
        <InAppNoticeReceiver enabled={true} />
        <CuttingMasterPortal masterName={user?.name || 'Master'} />
      </ErpGate>
    );
  }
  if (role === 'warehouse') {
    return (
      <ErpGate pageTitle="Warehouse Receive Portal" pageSubtitle="Receive Stock → Pending Approval Queue" requiredRole="manager">
        <InAppNoticeReceiver enabled={true} />
        <WarehousePortal staffName={user?.name || 'Warehouse Staff'} />
      </ErpGate>
    );
  }

  return (
    <ErpGate pageTitle="Job-Work & Contractor ERP" pageSubtitle="Contractor Tracking, Given vs Received & Payments" requiredRole="manager">
      <div className="flex h-screen overflow-hidden" style={{ background: '#F0F2F7', fontFamily: 'Inter, system-ui, sans-serif' }}>
        {/* In-App Broadcast Notices for non-owner users */}
        {role !== 'owner' && <InAppNoticeReceiver enabled={true} />}

        {/* Toast */}
        {toast && (
          <div className="fixed top-5 right-5 z-[300] flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white"
            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}

        {/* Live Owner Activity Alert Popup */}
        {role === 'owner' && (
          <LiveAlertPopup
            entry={ownerNotifs.popupAlert}
            onDismiss={ownerNotifs.dismissPopup}
            onOpenNotifications={() => setActiveView('notifications')}
          />
        )}

        {/* Floating Undo Last Delete Banner */}
        {undoItem && (
          <div className="fixed bottom-6 right-6 z-[290] flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border bg-slate-900 text-white text-xs print:hidden" style={{ borderColor: '#334155' }}>
            <span>Deleted <b>{undoItem.label}</b></span>
            <button
              onClick={async () => {
                const fn = undoItem.restore;
                setUndoItem(null);
                await fn();
                showToast(`Restored ${undoItem.label}!`);
                await fetchData();
              }}
              className="px-3 py-1 rounded-xl font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition"
            >
              ↩ Undo Delete
            </button>
            <button onClick={() => setUndoItem(null)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Mobile Sidebar Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* ════════════════════════════════════════════════════════════════════
            LEFT SIDEBAR (Drawer on mobile, Fixed on desktop)
        ════════════════════════════════════════════════════════════════════ */}
        <aside
          className={`flex flex-col h-full fixed left-0 top-0 z-50 transition-all duration-300 md:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full'
          } ${sidebarCollapsed ? 'md:w-16' : 'md:w-60'}`}
          style={{
            background: '#0A0E1A',
            borderRight: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center px-4 py-5 border-b" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <div className="flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
              <Factory className="w-5 h-5 text-white" />
            </div>
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="ml-3 overflow-hidden">
                <div className="text-white font-bold text-sm leading-none">JOBWORK ERP</div>
                <div className="text-xs mt-0.5 font-medium" style={{ color: '#a5b4fc' }}>Contractor ERP</div>
              </div>
            )}
            <button onClick={() => setSidebarCollapsed((c) => !c)} className="hidden md:block ml-auto p-1 rounded-lg transition" style={{ color: '#4b5563' }}>
              <Menu className="w-4 h-4" />
            </button>
            <button onClick={() => setMobileMenuOpen(false)} className="md:hidden ml-auto p-1 rounded-lg text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 py-4 px-2 space-y-0.5 overflow-y-auto">
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#374151' }}>
                Job-Work Control
              </div>
            )}
            {NAV_ITEMS.filter((item) => {
              if (isContractor) return ['overview', 'list', 'wages'].includes(item.id);
              if ((item as any).ownerOnly) return role === 'owner';
              if (role !== 'owner' && Array.isArray(user?.allowedSections) && user.allowedSections.length > 0) {
                return user.allowedSections.includes(item.id);
              }
              return true;
            }).map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveView(item.id as any);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center rounded-xl transition-all duration-150"
                  style={{
                    padding: sidebarCollapsed && !mobileMenuOpen ? '10px 12px' : '9px 12px',
                    background: isActive ? 'rgba(99,102,241,0.15)' : 'transparent',
                    borderLeft: isActive ? '2px solid #6366f1' : '2px solid transparent',
                  }}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" style={{ color: isActive ? '#a5b4fc' : '#6b7280' }} />
                  {(!sidebarCollapsed || mobileMenuOpen) && (
                    <span className="ml-3 text-sm font-medium" style={{ color: isActive ? '#c7d2fe' : '#9ca3af' }}>
                      {item.label}
                    </span>
                  )}
                  {isActive && (!sidebarCollapsed || mobileMenuOpen) && <div className="ml-auto w-1.5 h-1.5 rounded-full" style={{ background: '#6366f1' }} />}
                </button>
              );
            })}

            {!isContractor && (
              <>
                <div className="pt-4 pb-2">
                  <div className="border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }} />
                </div>

                {(!sidebarCollapsed || mobileMenuOpen) && (
                  <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: '#374151' }}>
                    Other Modules
                  </div>
                )}

                {[
                  { href: '/dispatch', label: 'Dispatch & Sales', icon: Truck },
                ].map(({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full flex items-center rounded-xl transition-all duration-150"
                    style={{ padding: sidebarCollapsed && !mobileMenuOpen ? '10px 12px' : '9px 12px' }}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" style={{ color: '#6b7280' }} />
                    {(!sidebarCollapsed || mobileMenuOpen) && <span className="ml-3 text-sm font-medium" style={{ color: '#9ca3af' }}>{label}</span>}
                  </Link>
                ))}
              </>
            )}
          </nav>

          <div className="px-3 py-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
            <div className="flex items-center gap-2 px-2 py-2 rounded-xl" style={{ background: 'rgba(99,102,241,0.08)' }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: '#6366f1' }}>J</div>
              {(!sidebarCollapsed || mobileMenuOpen) && (
                <div className="flex-1 overflow-hidden">
                  <div className="text-xs font-semibold text-white/80 leading-none">Job-Work Desk</div>
                  <div className="text-[10px] mt-0.5" style={{ color: '#a5b4fc' }}>{contractors.length} Contractors</div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ════════════════════════════════════════════════════════════════════
            MAIN CONTENT
        ════════════════════════════════════════════════════════════════════ */}
        <main className={`flex-1 flex flex-col h-full overflow-y-auto transition-all duration-300 ml-0 pb-20 md:pb-0 ${sidebarCollapsed ? 'md:ml-16' : 'md:ml-60'}`}>
          {/* Top Header */}
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-3 border-b" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 rounded-xl border text-slate-700 hover:bg-slate-50 flex-shrink-0"
                style={{ borderColor: '#e5e7eb' }}
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">{currentPage.title}</h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">{currentPage.subtitle}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 ml-auto">
              {role === 'owner' && (
                <NotificationBell
                  logs={ownerNotifs.logs}
                  pendingApprovals={ownerNotifs.pendingApprovals}
                  unreadCount={ownerNotifs.unreadCount}
                  soundEnabled={ownerNotifs.soundEnabled}
                  isUnread={ownerNotifs.isUnread}
                  onMarkAllRead={ownerNotifs.markAllRead}
                  onToggleSound={ownerNotifs.toggleSound}
                  onOpenAll={() => setActiveView('notifications')}
                  onOpenApprovals={() => setActiveView('approvals')}
                />
              )}
              <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fde68a' }}>
                <Package className="w-3.5 h-3.5" />
                {totalPendingPcs.toLocaleString('en-IN')} pcs {isContractor ? 'pending' : 'with contractors'}
              </div>
              {isContractor ? (
                <div className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{user?.name} · View-Only Portal</span>
                </div>
              ) : (
                <>
                  {!canEdit && !canPay && !canDelete && (
                    <div className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Only</span>
                    </div>
                  )}
                  {canEdit && (
                    <button
                      onClick={() => setShowFabricModal(true)}
                      className="flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-2 rounded-xl text-white transition shadow-sm hover:opacity-95"
                      style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Fabric Purchase</span>
                    </button>
                  )}
                  {canPay && (
                    <button
                      onClick={() => {
                        if (contractors.length === 0) {
                          showToast('Please add a contractor first!');
                          if (canEdit) setShowAddContractorModal(true);
                          return;
                        }
                        const first = contractors[0];
                        setSelectedContractorForPay(first);
                        setPayAmount(first.pending_balance > 0 ? String(first.pending_balance) : '');
                        setPayNotes('');
                        setShowPayModal(true);
                      }}
                      className="flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-2 rounded-xl text-white transition shadow-sm hover:opacity-95"
                      style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Payment</span>
                    </button>
                  )}
                  {canEdit && (
                    <button
                      onClick={openAddLotModal}
                      className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl text-white transition shadow-sm hover:opacity-95"
                      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Issue Lot</span>
                    </button>
                  )}
                  {canEdit && (
                    <button
                      onClick={() => openReceiveModal()}
                      className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-2 rounded-xl text-white transition shadow-sm hover:opacity-95"
                      style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Receive</span>
                    </button>
                  )}
                  <button
                    onClick={handleExportFullPdf}
                    className="flex items-center gap-1 text-[11px] sm:text-xs font-bold px-2.5 sm:px-3 py-2 rounded-xl text-white transition shadow-sm hover:opacity-95"
                    style={{ background: 'linear-gradient(135deg,#e11d48,#be123c)' }}
                    title="Export Full Dashboard Report (PDF)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                  <button
                    onClick={handleExportAllBackup}
                    className="flex items-center gap-1 text-xs font-semibold px-2.5 sm:px-3 py-2 rounded-xl border transition hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb', color: '#475569' }}
                    title="Export Full ERP Backup (JSON)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Backup</span>
                  </button>
                </>
              )}
              <button
                onClick={fetchData}
                className="flex items-center gap-1 text-xs font-medium p-2 sm:px-3 sm:py-2 rounded-xl border transition hover:bg-slate-50"
                style={{ borderColor: '#e5e7eb', color: '#6b7280' }}
                aria-label="Refresh"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* KPI Row */}
          {!loading && (
            <div className="px-3 sm:px-6 pt-4 pb-2 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
              {[
                { label: 'Total Lots', value: lots.length, icon: Hash, color: '#6366f1', bg: '#eef2ff', trend: 'Issued' },
                { label: 'Total Issued', value: totalGivenPcs.toLocaleString('en-IN'), icon: Scissors, color: '#8b5cf6', bg: '#f5f3ff', trend: 'All-time Outward' },
                { label: 'Received Back', value: totalReceivedPcs.toLocaleString('en-IN'), icon: CheckCircle2, color: '#10b981', bg: '#f0fdf4', trend: `${Math.round((totalReceivedPcs / Math.max(1, totalGivenPcs)) * 100)}%` },
                { label: 'With Contractor (Pending)', value: totalPendingPcs.toLocaleString('en-IN'), icon: Package, color: '#f59e0b', bg: '#fffbeb', trend: `${totalGivenPcs.toLocaleString('en-IN')} - ${totalReceivedPcs.toLocaleString('en-IN')}` },
                { label: 'Payment Due', value: `₹${(totalWagesPending / 1000).toFixed(1)}k`, icon: IndianRupee, color: '#ec4899', bg: '#fdf2f8', trend: 'On Recd Pcs' },
                { label: 'Contractors', value: contractors.length, icon: Users, color: '#06b6d4', bg: '#ecfeff', trend: 'Active Units' },
              ].map((kpi, i) => {
                const Icon = kpi.icon;
                return (
                  <div key={i} className="rounded-2xl p-4 border" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: kpi.bg }}>
                        <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                      </div>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: kpi.bg, color: kpi.color }}>
                        {kpi.trend}
                      </span>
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
              <div className="text-sm font-semibold text-slate-600">Loading Job-Work Contractors & Lots…</div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: OVERVIEW
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'overview' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              {/* Quick Start Onboarding (shown when fresh & empty) */}
              {lots.length === 0 && contractors.length === 0 && (
                <div className="rounded-2xl border p-6 bg-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4" style={{ borderColor: '#c7d2fe', background: 'linear-gradient(135deg,#eef2ff,#f5f3ff)' }}>
                  <div>
                    <div className="text-sm font-black text-indigo-950">Welcome to JOBWORK ERP — Ready to Start</div>
                    <p className="text-xs text-indigo-700 mt-1">Set up your business in 3 quick steps: add your contractors, add your product styles &amp; rates, then issue your first lot.</p>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setShowAddContractorModal(true)} className="px-3.5 py-2 rounded-xl text-xs font-bold text-white" style={{ background: '#4f46e5' }}>
                        1. + Add Contractor
                      </button>
                      <button onClick={() => { setActiveView('products'); openAddProduct(); }} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-indigo-700 border" style={{ borderColor: '#c7d2fe' }}>
                        2. + Add Product
                      </button>
                      <button onClick={openAddLotModal} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white">
                        3. + Issue First Lot
                      </button>
                    </div>
                  )}
                </div>
              )}
              {/* Quick Tiles */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { title: 'Job-Work Lots', desc: `${totalGivenPcs} given · ${totalReceivedPcs} recd · ${totalPendingPcs} pending`, icon: List, color: '#6366f1', bg: '#eef2ff', action: 'Track Lots', view: 'list' as const, badge: `${lots.length} lots` },
                  { title: 'Contractors', desc: `${contractors.length} contractors · ₹${totalWagesPending.toLocaleString('en-IN')} payment due`, icon: Wallet, color: '#f59e0b', bg: '#fffbeb', action: 'View Contractors', view: 'wages' as const, badge: 'Payments' },
                  ...(!isContractor ? [
                    { title: 'Stage Board', desc: 'Visual flow: Issued → Partial Recd → Full Recd → Packed', icon: LayoutGrid, color: '#8b5cf6', bg: '#f5f3ff', action: 'Open Board', view: 'kanban' as const, badge: 'Kanban' },
                    { title: 'AI Assistant', desc: 'Ask contractor pending pieces or payment balances instantly', icon: Bot, color: '#10b981', bg: '#f0fdf4', action: 'Ask AI', view: 'assistant' as const, badge: 'Live' },
                  ] : []),
                ].map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <button key={i} onClick={() => setActiveView(c.view)} className="text-left p-5 rounded-2xl border transition hover:shadow-lg group" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.bg }}>
                          <Icon className="w-5 h-5" style={{ color: c.color }} />
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: c.bg, color: c.color }}>{c.badge}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mb-1">{c.title}</div>
                      <div className="text-xs text-slate-500 mb-3 leading-relaxed">{c.desc}</div>
                      <div className="flex items-center gap-1 text-xs font-semibold group-hover:gap-2 transition-all" style={{ color: c.color }}>
                        {c.action} <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* In-Transit Fabric Reminder Banner */}
              {!isContractor && fabrics.some((f) => f.stock_status === 'in_transit') && (
                <div className="rounded-2xl border border-sky-300 bg-sky-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-sky-950">
                      🚚 {fabrics.filter((f) => f.stock_status === 'in_transit').length} Upcoming Fabric Order(s) (Not Yet Received in Godown)
                    </div>
                    <div className="text-xs text-sky-700">
                      Out-of-city / pending fabric deliveries waiting to be marked received.
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveView('fabric');
                      setFabricSubTab('in_transit');
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700"
                  >
                    View Upcoming Fabric →
                  </button>
                </div>
              )}

              {/* Pending Contractor Deposits Banner (Admin Approval) */}
              {!isContractor && lots.some((l) => l.pending_deposit) && (
                <div className="rounded-2xl border border-indigo-300 bg-indigo-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-indigo-950">
                      {lots.filter((l) => l.pending_deposit).length} Contractor Deposit(s) Waiting for Your Acceptance
                    </div>
                    <div className="text-xs text-indigo-700">
                      Contractors have submitted finished pieces — review &amp; click &ldquo;Accept Deposit&rdquo; below to credit wages and add to stock.
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveView('list')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                  >
                    Review in Lots →
                  </button>
                </div>
              )}

              {/* Cut-Only Unassigned Lots Banner */}
              {!isContractor && lots.some(isCutOnlyLot) && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                      <Scissors className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-amber-950">
                        {lots.filter(isCutOnlyLot).length} Cut Lot(s) Pending Job-Worker Assignment ({lots.filter(isCutOnlyLot).reduce((s, l) => s + getGiven(l), 0).toLocaleString('en-IN')} pcs)
                      </div>
                      <div className="text-xs text-amber-800">
                        These lots are cut &amp; deducted from fabric stock, waiting to be assigned to a job-worker.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setActiveFilter('CUT ONLY');
                      setActiveView('list');
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700"
                  >
                    View &amp; Assign Job-Worker →
                  </button>
                </div>
              )}

              {/* Pending Receiving Table */}
              <div className="rounded-2xl border overflow-hidden" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Pending Receiving from Contractors</div>
                    <div className="text-xs text-slate-400">Live tracking of pieces given vs received back</div>
                  </div>
                  <button onClick={() => setActiveView('list')} className="text-xs font-semibold text-indigo-600">View All Lots →</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Lot #', 'Contractor', 'Design Code', 'Given', 'Received', 'Pending', 'Payable', 'Action'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lots.filter((l) => getPending(l) > 0).slice(0, 8).map((lot, i) => {
                        const given = getGiven(lot);
                        const recd = getReceived(lot);
                        const pending = getPending(lot);
                        return (
                          <tr key={i} className="hover:bg-slate-50 transition">
                            <td className="px-4 py-3">
                              <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-lg bg-slate-900 text-white">#{lot.lot_no}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-slate-900">{lot.worker_name}</div>
                              <div className="text-[10px] text-slate-400">{lot.worker_hindi}</div>
                              {!isCutOnlyLot(lot) && (
                                <div className="mt-1">
                                  {lot.contractor_accepted ? (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      ✓ Accepted ({given} pcs)
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                      ⏳ Awaiting Accept
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-indigo-600 font-semibold">{lot.code}</td>
                            <td className="px-4 py-3 font-bold text-slate-800">{given}</td>
                            <td className="px-4 py-3 font-bold text-emerald-600">{recd}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                                {pending} pending
                              </span>
                              <div className="mt-1">
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                  style={{
                                    background: getDaysPending(lot) > 7 ? '#fef2f2' : getDaysPending(lot) > 3 ? '#fffbeb' : '#f1f5f9',
                                    color: getDaysPending(lot) > 7 ? '#dc2626' : getDaysPending(lot) > 3 ? '#d97706' : '#475569',
                                  }}
                                >
                                  {getDaysPending(lot) === 0 ? 'Today' : `${getDaysPending(lot)}d old`}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-800">₹{lot.wage_earned.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3">
                              {isContractor ? (
                                !lot.contractor_accepted ? (
                                  <button
                                    onClick={() => handleAcceptLot(lot)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white shadow-sm"
                                    style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                                  >
                                    <Check className="w-3 h-3" /> Accept Lot ({given} pcs)
                                  </button>
                                ) : lot.pending_deposit ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    ⏳ Deposit Sent ({lot.pending_deposit.qty} pcs → {lot.pending_deposit.location})
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => {
                                      setDepositModalLot(lot);
                                      setDepositQty(String(pending));
                                      setDepositLocation('Warehouse');
                                      setDepositNotes('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white shadow-sm"
                                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                  >
                                    <Send className="w-3 h-3" /> Deposit Pcs
                                  </button>
                                )
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {lot.pending_deposit && (
                                    <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                                      <span className="text-[10px] font-bold text-emerald-800">
                                        Deposit: {lot.pending_deposit.qty} ({lot.pending_deposit.location})
                                      </span>
                                      <button
                                        onClick={() => handleAcceptDeposit(lot)}
                                        className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                                      >
                                        Accept
                                      </button>
                                      <button
                                        onClick={() => handleRejectDeposit(lot)}
                                        title="Reject Deposit"
                                        className="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  )}
                                  <button
                                    onClick={() => { setReceiveLot(lot); setReceiveQtyInput(String(Math.min(50, pending))); }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white"
                                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                  >
                                    <Plus className="w-3 h-3" /> Receive Pcs
                                  </button>
                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeleteLot(lot.lot_no)}
                                      title="Delete Lot"
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Job-Worker-Wise Summary Table */}
              <div className="rounded-2xl border overflow-hidden" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Job-Worker-Wise Summary (All {contractors.length} Contractors)</div>
                    <div className="text-xs text-slate-400">Total pieces given, received back, and pending per contractor</div>
                  </div>
                  <button onClick={() => setActiveView('wages')} className="text-xs font-semibold text-indigo-600">Open Contractor Cards →</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Contractor', 'Lots', 'Given Pcs', 'Received Pcs', 'Pending Pcs', 'Payable', 'Paid', 'Balance Due'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {contractors.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50 transition">
                          <td className="px-4 py-2.5">
                            <div className="font-bold text-slate-900">{c.name}</div>
                            <div className="text-[10px] text-slate-400">{c.hindi_name}</div>
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-700">{c.lots_count}</td>
                          <td className="px-4 py-2.5 font-bold text-slate-900">{c.total_given.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 font-bold text-emerald-600">{c.total_received.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5">
                            {c.total_pending_pcs > 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                                {c.total_pending_pcs.toLocaleString('en-IN')} pending
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">0</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-indigo-600">₹{c.gross_earned.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-600">₹{c.total_paid.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2.5 font-black" style={{ color: c.pending_balance > 0 ? '#f59e0b' : '#10b981' }}>
                            ₹{Math.max(0, c.pending_balance).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 font-black text-slate-900" style={{ background: '#f8fafc', borderColor: '#e2e8f0' }}>
                        <td className="px-4 py-3">GRAND TOTAL ({contractors.length} Contractors)</td>
                        <td className="px-4 py-3">{lots.length}</td>
                        <td className="px-4 py-3">{totalGivenPcs.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-emerald-600">{totalReceivedPcs.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-amber-600">{totalPendingPcs.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-indigo-600">₹{totalWagesEarned.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-emerald-600">₹{totalWagesPaid.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3 text-amber-600">₹{totalWagesPending.toLocaleString('en-IN')}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: JOB-WORK LOTS LIST
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'list' && (
            <div className="px-3 sm:px-6 pb-8 pt-4 space-y-4">
              {canDelete && selectedLotNos.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-rose-800">
                    {selectedLotNos.length} {selectedLotNos.length === 1 ? 'lot' : 'lots'} selected
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedLotNos([])}
                      className="px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                    <button
                      onClick={handleBulkDeleteLots}
                      disabled={isBulkDeleting}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isBulkDeleting ? 'Deleting…' : `Delete Selected (${selectedLotNos.length})`}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search contractor, lot #, design code…"
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                    style={{ borderColor: '#e5e7eb', background: '#fff' }}
                  />
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {(['ALL', 'CUT ONLY', 'PENDING', 'PARTIAL', 'COMPLETE', 'UNIT-A', 'UNIT-B', 'UNIT-C'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setActiveFilter(f)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold transition"
                      style={{
                        background: activeFilter === f ? '#6366f1' : '#fff',
                        color: activeFilter === f ? '#fff' : '#6b7280',
                        border: `1px solid ${activeFilter === f ? '#6366f1' : '#e5e7eb'}`,
                      }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as any)}
                  className="text-xs px-3 py-2 rounded-xl border outline-none"
                  style={{ borderColor: '#e5e7eb', background: '#fff', color: '#6b7280' }}
                >
                  <option value="none">No Grouping</option>
                  <option value="worker">Group by Contractor</option>
                  <option value="status">Group by Stage</option>
                  <option value="factory">Group by Unit</option>
                </select>
                <button
                  onClick={() =>
                    downloadCsv(
                      `jobwork-lots-${new Date().toISOString().slice(0, 10)}.csv`,
                      ['Lot #', 'Date', 'Days Pending', 'Design Code', 'Contractor', 'Unit', 'Given Pcs', 'Received Pcs', 'Rejection Pcs', 'Shortage Pcs', 'Pending Pcs', 'Rate (₹)', 'Payable (₹)', 'Stage', 'Fabric', 'Meters Used', 'Notes'],
                      filteredLots.map((l) => [
                        l.lot_no,
                        l.date,
                        getPending(l) > 0 ? getDaysPending(l) : 0,
                        l.code,
                        l.worker_name,
                        l.factory || 'UNIT-A',
                        getGiven(l),
                        getReceived(l),
                        getRejection(l),
                        getShortage(l),
                        getPending(l),
                        l.stitching_rate,
                        l.wage_earned,
                        STATUS_CONFIG[l.status || 'verified']?.label || l.status || '',
                        l.fabric_name || '',
                        l.fabric_consumed_mtr || 0,
                        l.closure_note || '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                  style={{ borderColor: '#e5e7eb' }}
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>

              {Object.entries(groupedLots).map(([groupName, groupLots]) => (
                <div key={groupName} className="rounded-2xl border overflow-hidden" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                  {groupBy !== 'none' && (
                    <div className="px-5 py-3 border-b flex items-center gap-2" style={{ borderColor: '#f3f4f6', background: '#f9fafb' }}>
                      <span className="text-xs font-bold text-slate-700">{groupName}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: '#eef2ff', color: '#6366f1' }}>{groupLots.length} lots</span>
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {canDelete && (
                            <th className="px-3 py-3 text-left w-8">
                              <input
                                type="checkbox"
                                aria-label="Select all lots in group"
                                checked={groupLots.length > 0 && groupLots.every((l) => selectedLotNos.includes(l.lot_no))}
                                onChange={(e) => {
                                  const groupIds = groupLots.map((l) => l.lot_no);
                                  if (e.target.checked) {
                                    setSelectedLotNos((prev) => Array.from(new Set([...prev, ...groupIds])));
                                  } else {
                                    setSelectedLotNos((prev) => prev.filter((id) => !groupIds.includes(id)));
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded accent-indigo-600 cursor-pointer"
                              />
                            </th>
                          )}
                          {['Lot #', 'Date', 'Code', 'Contractor', 'Given', 'Received', 'Pending', 'Rate', 'Payable', 'Stage', 'Action'].map((h) => (
                            <th key={h} className="px-3 py-3 text-left font-semibold uppercase tracking-wider text-slate-500" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {groupLots.map((lot, i) => {
                          const st = STATUS_CONFIG[lot.status || 'verified'];
                          const given = getGiven(lot);
                          const recd = getReceived(lot);
                          const pending = getPending(lot);
                          const isSelected = selectedLotNos.includes(lot.lot_no);
                          return (
                            <tr key={i} className={`border-t hover:bg-indigo-50/30 transition ${isSelected ? 'bg-rose-50/40' : ''}`} style={{ borderColor: '#f3f4f6' }}>
                              {canDelete && (
                                <td className="px-3 py-2.5">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select Lot #${lot.lot_no}`}
                                    checked={isSelected}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedLotNos((prev) => (prev.includes(lot.lot_no) ? prev : [...prev, lot.lot_no]));
                                      } else {
                                        setSelectedLotNos((prev) => prev.filter((id) => id !== lot.lot_no));
                                      }
                                    }}
                                    className="w-3.5 h-3.5 rounded accent-indigo-600 cursor-pointer"
                                  />
                                </td>
                              )}
                              <td className="px-3 py-2.5">
                                <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-lg bg-slate-900 text-white">#{lot.lot_no}</span>
                              </td>
                              <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">
                                <div>Iss: {lot.date}</div>
                                {lot.received_date && (
                                  <div className="text-[10px] text-emerald-600 font-semibold">Rec: {lot.received_date}</div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold text-indigo-600">{lot.code}</td>
                              <td className="px-3 py-2.5">
                                <div className="font-bold text-slate-800">{lot.worker_name}</div>
                                {lot.worker_hindi && <div className="text-[10px] text-slate-400">{lot.worker_hindi}</div>}
                                {lot.printer_name && (
                                  <div className="mt-1 flex flex-wrap items-center gap-1">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${lot.printer_status === 'at_printer' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                                      Via {lot.printer_name} · {lot.printer_status === 'at_printer' ? 'At Printer' : 'Printed'}
                                    </span>
                                    {!isContractor && (
                                      <button
                                        onClick={() =>
                                          sendPrinterWhatsApp({
                                            lot_no: lot.lot_no,
                                            date: lot.date,
                                            printer_name: lot.printer_name || '',
                                            code: lot.code,
                                            size: lot.size,
                                            pieces: getGiven(lot),
                                            worker_name: lot.worker_name,
                                            printer_status: lot.printer_status,
                                          })
                                        }
                                        title="Send Lot Slip to Printer / Embroidery on WhatsApp"
                                        className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                      >
                                        WA Printer
                                      </button>
                                    )}
                                    {!isContractor && lot.printer_status === 'at_printer' && (
                                      <button
                                        onClick={async () => {
                                          await fetch('/api/production/lots', {
                                            method: 'PATCH',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                              action: 'update_printer_status',
                                              lot_no: lot.lot_no,
                                              printer_status: 'sent_to_contractor',
                                            }),
                                          });
                                          showToast(`Lot #${lot.lot_no} marked Printed & sent to ${lot.worker_name}`);
                                          await fetchData();
                                        }}
                                        className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                                      >
                                        Sent to Contractor
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-bold text-slate-900">{given}</td>
                              <td className="px-3 py-2.5 font-bold text-emerald-600">
                                {recd}
                                {(getRejection(lot) > 0 || getShortage(lot) > 0) && (
                                  <div className="text-[10px] font-semibold text-rose-500">
                                    {getRejection(lot) > 0 ? `Rej: ${getRejection(lot)} ` : ''}
                                    {getShortage(lot) > 0 ? `Short: ${getShortage(lot)}` : ''}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                {pending > 0 ? (
                                  <div className="flex flex-col items-start gap-1">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-200">{pending}</span>
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap"
                                      style={{
                                        background: getDaysPending(lot) > 7 ? '#fef2f2' : getDaysPending(lot) > 3 ? '#fffbeb' : '#f1f5f9',
                                        color: getDaysPending(lot) > 7 ? '#dc2626' : getDaysPending(lot) > 3 ? '#d97706' : '#475569',
                                      }}
                                    >
                                      {getDaysPending(lot) === 0 ? 'Today' : `${getDaysPending(lot)}d pending`}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">0</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">₹{lot.stitching_rate}</td>
                              <td className="px-3 py-2.5 font-bold text-emerald-600">₹{lot.wage_earned.toLocaleString('en-IN')}</td>
                              <td className="px-3 py-2.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.color}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                  {st.label}
                                </span>
                                {!isCutOnlyLot(lot) && (
                                  <div className="mt-1">
                                    {lot.contractor_accepted ? (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        ✓ Accepted ({given} pcs)
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                        ⏳ Awaiting Accept
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                {isContractor ? (
                                  !lot.contractor_accepted && !isCutOnlyLot(lot) ? (
                                    <button
                                      onClick={() => handleAcceptLot(lot)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-sm whitespace-nowrap"
                                      style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                                    >
                                      <Check className="w-3 h-3" /> Accept Lot ({given} pcs)
                                    </button>
                                  ) : lot.pending_deposit ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
                                      ⏳ Deposit Sent ({lot.pending_deposit.qty} pcs)
                                    </span>
                                  ) : lot.contractor_accepted && pending > 0 ? (
                                    <button
                                      onClick={() => {
                                        setDepositModalLot(lot);
                                        setDepositQty(String(pending));
                                        setDepositLocation('Warehouse');
                                        setDepositNotes('');
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white shadow-sm whitespace-nowrap"
                                      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                    >
                                      <Send className="w-3 h-3" /> Deposit Pcs
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3" /> {lot.contractor_accepted ? 'Accepted' : 'View Only'}
                                    </span>
                                  )
                                ) : (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {lot.pending_deposit && (
                                      <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                                        <span className="text-[10px] font-bold text-emerald-800 whitespace-nowrap">
                                          Deposit: {lot.pending_deposit.qty} ({lot.pending_deposit.location})
                                        </span>
                                        <button
                                          onClick={() => handleAcceptDeposit(lot)}
                                          className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                                        >
                                          Accept
                                        </button>
                                        <button
                                          onClick={() => handleRejectDeposit(lot)}
                                          title="Reject Deposit"
                                          className="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-bold"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    )}
                                    {isCutOnlyLot(lot) ? (
                                      <button
                                        onClick={() => {
                                          setAssignModalLot(lot);
                                          setAssignContractorId(contractors[0]?.id || '');
                                          setAssignDate(new Date().toISOString().slice(0, 10));
                                          setAssignRate(String(lot.stitching_rate || 0));
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white bg-amber-600 hover:bg-amber-700 whitespace-nowrap"
                                      >
                                        <Users className="w-3 h-3" /> Assign Worker
                                      </button>
                                    ) : pending > 0 ? (
                                      <button
                                        onClick={() => { setReceiveLot(lot); setReceiveQtyInput(String(Math.min(50, pending))); }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold text-white"
                                        style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                      >
                                        <Plus className="w-3 h-3" /> Receive
                                      </button>
                                    ) : (
                                      <span className="text-[10px] text-emerald-600 font-bold">Done</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openHangTagForLot(lot)}
                                      title="View / Print Garment Hang-Tag"
                                      className="p-1 rounded-lg text-slate-700 hover:bg-slate-100"
                                    >
                                      <Hash className="w-3.5 h-3.5" />
                                    </button>
                                    {canEdit && (
                                      <button
                                        onClick={() => openEditLot(lot)}
                                        title="Edit Lot / Receiving / Fabric"
                                        className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-50"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        onClick={() => handleDeleteLot(lot.lot_no)}
                                        title="Delete Lot (Owner/Authorized)"
                                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 font-black text-slate-900" style={{ background: '#f8fafc', borderColor: '#e2e8f0' }}>
                          <td className="px-3 py-3" colSpan={4}>TOTAL ({groupLots.length} Lots)</td>
                          <td className="px-3 py-3">{groupLots.reduce((a, l) => a + getGiven(l), 0).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-3 text-emerald-600">{groupLots.reduce((a, l) => a + getReceived(l), 0).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-3 text-amber-600">{groupLots.reduce((a, l) => a + getPending(l), 0).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-3" />
                          <td className="px-3 py-3 text-emerald-600">₹{groupLots.reduce((a, l) => a + (Number(l.wage_earned) || 0), 0).toLocaleString('en-IN')}</td>
                          <td className="px-3 py-3" colSpan={2} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: DAILY LOT CUT REGISTER (DATE / SERIAL / MONTH-WISE)
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'lot_register' && (() => {
            const regRows = lots
              .filter((l) => (!lotRegMonth || (l.date || '').startsWith(lotRegMonth)) && (!lotRegDate || l.date === lotRegDate))
              .sort((a, b) => {
                const dc = (a.date || '').localeCompare(b.date || '');
                return dc !== 0 ? dc : Number(a.lot_no) - Number(b.lot_no);
              });
            return (
              <div className="px-6 pb-8 pt-4 space-y-4">
                <div className="rounded-2xl border p-4 bg-white flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#e5e7eb' }}>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-700">Month:</span>
                      <input
                        type="month"
                        value={lotRegMonth}
                        onChange={(e) => { setLotRegMonth(e.target.value); setLotRegDate(''); }}
                        className="px-2.5 py-1.5 rounded-xl border font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-700">Date:</span>
                      <input
                        type="date"
                        value={lotRegDate}
                        onChange={(e) => setLotRegDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border font-semibold"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    {(lotRegMonth || lotRegDate) && (
                      <button
                        onClick={() => { setLotRegMonth(''); setLotRegDate(''); }}
                        className="text-indigo-600 font-bold hover:underline"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-slate-700">
                      Lots: <b>{regRows.length}</b> · Total Pcs: <b className="text-indigo-700">{regRows.reduce((s, l) => s + getGiven(l), 0).toLocaleString('en-IN')}</b>
                    </span>
                    <button
                      onClick={() =>
                        downloadCsv(
                          `lot-register-${lotRegMonth || lotRegDate || 'all'}.csv`,
                          ['Date', 'Lot #', 'Design', 'Cutting Master', 'Contractor', 'Fabric 1', 'Fabric 2', 'Given Pcs', 'Cost/Pc', 'Retail Price', 'Barcode'],
                          regRows.map((l) => [
                            l.date,
                            l.lot_no,
                            l.code,
                            l.master || 'MAIN',
                            l.worker_name,
                            l.fabric_name ? `${l.fabric_name} (${l.fabric_consumed_mtr || 0})` : '',
                            l.fabric_2_name ? `${l.fabric_2_name} (${l.fabric_2_consumed_mtr || 0})` : '',
                            getGiven(l),
                            l.cost_price_per_pc || 0,
                            l.retail_price || 0,
                            l.barcode || `LS-${l.lot_no}`,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border font-semibold text-slate-700 bg-white hover:bg-slate-50"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Date', 'Lot #', 'Design', 'Cutting Master', 'Contractor', 'Fabric(s)', 'Given Pcs', 'Cost / Pc', 'Retail (MRP)', 'Barcode'].map((h) => (
                            <th key={h} className="px-3 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {regRows.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="px-4 py-8 text-center text-slate-400">No lots cut for this period</td>
                          </tr>
                        ) : (
                          regRows.map((l) => (
                            <tr key={l.lot_no} className="hover:bg-slate-50">
                              <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{l.date}</td>
                              <td className="px-3 py-2.5 font-mono font-bold text-slate-900">#{l.lot_no}</td>
                              <td className="px-3 py-2.5 font-mono font-bold text-indigo-600">{l.code}</td>
                              <td className="px-3 py-2.5 font-semibold text-slate-700">{l.master || 'MAIN'}</td>
                              <td className="px-3 py-2.5 font-bold text-slate-800">{l.worker_name}</td>
                              <td className="px-3 py-2.5 text-[11px] text-slate-600">
                                {l.fabric_name ? `${l.fabric_name} (${l.fabric_consumed_mtr || 0})` : '—'}
                                {l.fabric_2_name ? ` + ${l.fabric_2_name} (${l.fabric_2_consumed_mtr || 0})` : ''}
                              </td>
                              <td className="px-3 py-2.5 font-black text-slate-900">{getGiven(l)}</td>
                              <td className="px-3 py-2.5 font-bold text-amber-700">{l.cost_price_per_pc ? `₹${l.cost_price_per_pc}` : '—'}</td>
                              <td className="px-3 py-2.5 font-bold text-emerald-700">{l.retail_price ? `₹${l.retail_price}` : '—'}</td>
                              <td className="px-3 py-2.5">
                                <button
                                  onClick={() => openHangTagForLot(l)}
                                  className="px-2 py-1 rounded-lg font-mono text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700"
                                >
                                  {l.barcode || `LS-${l.lot_no}`}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: KANBAN STAGE BOARD
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'kanban' && (
            <div className="px-6 pb-8 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { key: 'cut_only', label: 'Cut Only (Unassigned)', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
                  { key: 'cutting', label: 'Issued (0 Recd)', color: '#f59e0b', bg: '#fffbeb', border: '#fde68a' },
                  { key: 'stitching', label: 'Partial Received', color: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe' },
                  { key: 'verified', label: 'Full Received', color: '#6366f1', bg: '#eef2ff', border: '#c7d2fe' },
                  { key: 'bagged', label: 'Packed / Ready', color: '#10b981', bg: '#f0fdf4', border: '#a7f3d0' },
                ].map((col) => {
                  const colLots = lots.filter((l) => (l.status || 'verified') === col.key);
                  return (
                    <div key={col.key} className="rounded-2xl overflow-hidden border" style={{ background: '#fff', borderColor: '#e5e7eb' }}>
                      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ background: col.bg, borderColor: col.border }}>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ background: col.color }} />
                          <span className="text-xs font-bold" style={{ color: col.color }}>{col.label}</span>
                        </div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(255,255,255,0.7)', color: col.color }}>{colLots.length}</span>
                      </div>
                      <div className="p-3 space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto">
                        {colLots.map((lot, i) => {
                          const g = getGiven(lot);
                          const r = getReceived(lot);
                          const p = getPending(lot);
                          return (
                            <div key={i} className="rounded-xl p-3 border hover:shadow-md transition" style={{ background: '#fff', borderColor: '#f3f4f6' }}>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="font-mono font-black text-[11px] px-2 py-0.5 rounded-lg bg-slate-900 text-white">#{lot.lot_no}</span>
                                {p > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{p} pending</span>}
                              </div>
                              <div className="text-xs font-bold text-slate-800">{lot.worker_name}</div>
                              <div className="text-[10px] text-slate-500 font-mono mb-2">{lot.code}</div>
                              <div className="flex items-center justify-between text-[10px] text-slate-600">
                                <span>Given: <b>{g}</b> · Recd: <b className="text-emerald-600">{r}</b></span>
                                <span className="font-bold" style={{ color: col.color }}>₹{lot.wage_earned.toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: AI SCANNER
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'scanner' && (
            <div className="px-3 sm:px-6 pb-8 pt-4">
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 lg:gap-5 lg:h-[calc(100vh-220px)]">
                <div className="lg:col-span-2 h-72 lg:h-auto rounded-2xl overflow-hidden border flex flex-col" style={{ background: '#0a0e1a', borderColor: '#1e293b' }}>
                  <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: '#1e293b' }}>
                    <div className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-bold text-white">Job-Work Register / Challan</span>
                    </div>
                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
                    <button onClick={() => fileInputRef.current?.click()} className="text-xs px-3 py-1.5 rounded-lg font-semibold text-indigo-200 bg-indigo-500/20">
                      <Upload className="w-3 h-3 inline mr-1" />Upload
                    </button>
                  </div>
                  <div className="flex-1 overflow-hidden relative">
                    {registerImage && (
                      <img src={registerImage} alt="Register" className="w-full h-full object-contain transition-transform" style={{ transform: `scale(${zoomLevel}) rotate(${rotation}deg)` }} />
                    )}
                    {isScanning && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/85">
                        <div className="text-sm font-bold text-white">Gemini AI Scanning…</div>
                      </div>
                    )}
                  </div>
                  <div className="px-4 py-3 flex items-center gap-2 border-t" style={{ borderColor: '#1e293b' }}>
                    <button onClick={() => setZoomLevel((z) => Math.min(z + 0.25, 3))} className="p-2 rounded-lg text-slate-400 bg-white/5"><ZoomIn className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setZoomLevel((z) => Math.max(z - 0.25, 0.5))} className="p-2 rounded-lg text-slate-400 bg-white/5"><ZoomOut className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setRotation((r) => (r + 90) % 360)} className="p-2 rounded-lg text-slate-400 bg-white/5"><RotateCw className="w-3.5 h-3.5" /></button>
                    <span className="text-xs text-slate-500 ml-auto">{Math.round(zoomLevel * 100)}%</span>
                  </div>
                </div>

                <div className="lg:col-span-3 flex flex-col gap-4">
                  <div className="rounded-2xl p-4 border flex items-center gap-3 bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <button onClick={() => runOCR(registerImage)} disabled={isScanning} className="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-white" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                      <Sparkles className="w-4 h-4" />
                      {isScanning ? 'Scanning…' : 'Run AI Scan'}
                    </button>
                    {ocrSuccess && extractedRows.length > 0 && (
                      <>
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl">{extractedRows.length} rows extracted</span>
                        {canEdit && (
                          <button onClick={handleCommitLots} className="ml-auto flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-white bg-emerald-500">
                            <Check className="w-4 h-4" />
                            {commitSuccess ? 'Saved!' : 'Commit to JOBWORK ERP'}
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex-1 rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="overflow-auto max-h-[calc(100vh-380px)]">
                      <table className="w-full text-xs">
                        <thead>
                          <tr style={{ background: '#f9fafb' }}>
                            {['Lot#', 'Contractor', 'Code', 'Given Pcs', 'Rate', 'Amount'].map((h) => (
                              <th key={h} className="px-3 py-2.5 text-left font-semibold uppercase tracking-wider text-slate-500" style={{ fontSize: 10 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {extractedRows.map((row, i) => (
                            <tr key={i} className="border-t" style={{ borderColor: '#f3f4f6' }}>
                              <td className="px-3 py-2 font-mono font-bold">#{row.lot_no}</td>
                              <td className="px-3 py-2 font-medium">{row.worker_name}</td>
                              <td className="px-3 py-2 font-mono text-indigo-600">{row.code}</td>
                              <td className="px-3 py-2 font-bold">{row.pieces}</td>
                              <td className="px-3 py-2">₹{row.stitching_rate}</td>
                              <td className="px-3 py-2 font-bold text-emerald-600">₹{row.wage_earned}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: CONTRACTORS & PAYMENTS
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'wages' && (
            <div className="px-6 pb-8 pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500">Manage job-work contractor units, pending pieces &amp; settlements</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      downloadCsv(
                        `jobwork-contractors-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['Name', 'Details', 'Phone', 'Lots', 'Given Pcs', 'Received Pcs', 'Pending Pcs', 'Earned (₹)', 'Paid (₹)', 'Balance Due (₹)'],
                        contractors.map((c) => [
                          c.name,
                          c.hindi_name,
                          c.phone || '',
                          c.lots_count,
                          c.total_given,
                          c.total_received,
                          c.total_pending_pcs,
                          c.gross_earned,
                          c.total_paid,
                          c.pending_balance,
                        ])
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  {!isContractor && canEdit && (
                    <button
                      onClick={() => setShowAddContractorModal(true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Contractor
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                {[
                  { label: 'Payable (On Received Pcs)', value: `₹${totalWagesEarned.toLocaleString('en-IN')}`, color: '#6366f1', bg: '#eef2ff' },
                  { label: 'Total Paid to Contractors', value: `₹${totalWagesPaid.toLocaleString('en-IN')}`, color: '#10b981', bg: '#f0fdf4' },
                  { label: 'Balance Due', value: `₹${totalWagesPending.toLocaleString('en-IN')}`, color: '#f59e0b', bg: '#fffbeb' },
                ].map((s, i) => (
                  <div key={i} className="rounded-2xl p-4 border flex items-center gap-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-black" style={{ background: s.bg, color: s.color }}>₹</div>
                    <div>
                      <div className="text-xs text-slate-500 font-medium">{s.label}</div>
                      <div className="text-lg font-black text-slate-900">{s.value}</div>
                    </div>
                  </div>
                ))}
              </div>

              {!isContractor && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {['ALL', 'Cutting Master', 'Stitching', 'Printer', 'Embroidery', 'Smocking', 'Button', 'Washing', 'Press'].map((dep) => {
                    const active = contractorRoleFilter === dep;
                    return (
                      <button
                        key={dep}
                        onClick={() => setContractorRoleFilter(dep)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white border text-slate-600 hover:bg-slate-50'
                        }`}
                        style={!active ? { borderColor: '#e5e7eb' } : undefined}
                      >
                        {dep === 'ALL' ? 'All Departments' : dep}
                      </button>
                    );
                  })}
                </div>
              )}

              {contractors.length === 0 ? (
                <div className="rounded-2xl border p-12 bg-white text-center space-y-3" style={{ borderColor: '#e5e7eb' }}>
                  <Users className="w-10 h-10 text-indigo-400 mx-auto" />
                  <div className="text-sm font-bold text-slate-900">No Contractors Added Yet</div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">Add your job-work contractors (Stitching, Printer, Embroidery, Smocking, Button, Washing, Press) to start issuing lots and tracking balances.</p>
                  {!isContractor && canEdit && (
                    <button onClick={() => setShowAddContractorModal(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                      <Plus className="w-4 h-4" /> Add Your First Contractor
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {contractors
                  .filter((c) => {
                    if (contractorRoleFilter === 'ALL') return true;
                    const r = (c.role || 'Stitching').toLowerCase();
                    if (contractorRoleFilter === 'Stitching') return r.includes('stitch') || r.includes('job-work');
                    return r.includes(contractorRoleFilter.toLowerCase());
                  })
                  .map((c, i) => {
                  const isDue = c.pending_balance > 0;
                  const pctRecd = c.total_given > 0 ? Math.round((c.total_received / c.total_given) * 100) : 0;
                  return (
                    <div
                      key={c.id}
                      className="rounded-2xl border p-4 flex flex-col gap-3 hover:shadow-md transition bg-white"
                      style={{
                        borderColor: '#e5e7eb',
                        borderLeft: `4px solid ${c.total_pending_pcs > 0 ? '#f59e0b' : '#10b981'}`,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: `hsl(${(i * 37) % 360},65%,50%)` }}>
                          {c.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">{c.name}</div>
                          <div className="text-xs text-slate-400">
                            {c.hindi_name}
                            {!isContractor && c.pin && (
                              <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px]">
                                PIN: {c.pin}
                              </span>
                            )}
                          </div>
                          {c.phone && (
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                              📞 {c.phone}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: c.total_pending_pcs > 0 ? '#fffbeb' : '#f0fdf4', color: c.total_pending_pcs > 0 ? '#d97706' : '#16a34a' }}>
                          {String(c.role || '').toLowerCase().includes('cutting')
                            ? 'Cutting Done'
                            : c.total_pending_pcs > 0
                            ? `${c.total_pending_pcs} pcs pending`
                            : 'All Received'}
                        </span>
                      </div>

                      {/* Given vs Received Progress */}
                      <div>
                        {String(c.role || '').toLowerCase().includes('cutting') ? (
                          <>
                            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                              <span>Total Cut: <b className="text-emerald-600">{c.total_given} pcs</b> · Issued to Contractors</span>
                              <span className="font-bold text-emerald-600">100%</span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden bg-slate-100">
                              <div className="h-full rounded-full" style={{ width: c.total_given > 0 ? '100%' : '0%', background: '#10b981' }} />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                              <span>Given: <b>{c.total_given}</b> · Recd: <b className="text-emerald-600">{c.total_received}</b></span>
                              <span className="font-bold text-indigo-600">{pctRecd}%</span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden bg-slate-100">
                              <div className="h-full rounded-full" style={{ width: `${pctRecd}%`, background: pctRecd === 100 ? '#10b981' : '#6366f1' }} />
                            </div>
                          </>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black text-indigo-600">₹{c.gross_earned.toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-slate-400">Earned</div>
                        </div>
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black text-emerald-600">₹{(c.total_cash_bank_paid ?? c.total_paid).toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-slate-400">Paid</div>
                          {(c.total_deductions ?? 0) > 0 && (
                            <div className="text-[9px] font-bold text-rose-600 mt-0.5">
                              -₹{(c.total_deductions ?? 0).toLocaleString('en-IN')} Ded.
                            </div>
                          )}
                        </div>
                        <div className="rounded-xl py-2 bg-slate-50">
                          <div className="text-xs font-black" style={{ color: c.pending_balance > 0 ? '#f59e0b' : c.pending_balance < 0 ? '#0284c7' : '#10b981' }}>
                            ₹{Math.abs(c.pending_balance).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {c.pending_balance < 0 ? 'Advance' : 'Due'}
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button onClick={() => { setPassbookContractor(c); setShowPassbookModal(true); }} className="flex-1 py-1.5 text-xs font-semibold rounded-xl border text-slate-600 hover:bg-slate-50" style={{ borderColor: '#e5e7eb' }}>
                          <BookOpen className="w-3 h-3 inline mr-1" />Passbook
                        </button>
                        {!isContractor && c.total_pending_pcs > 0 && (
                          <button
                            onClick={() => {
                              const firstPendingLot = lots.find(
                                (l) => (l.worker_id === c.id || l.worker_name === c.name) && getPending(l) > 0
                              );
                              openReceiveModal(firstPendingLot);
                            }}
                            className="flex-1 py-1.5 text-xs font-semibold rounded-xl text-white"
                            style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                          >
                            <Plus className="w-3 h-3 inline mr-1" />Receive
                          </button>
                        )}
                        {canPay && (
                          <button
                            onClick={() => {
                              setSelectedContractorForPay(c);
                              setPayAmount(c.pending_balance > 0 ? String(c.pending_balance) : '');
                              setPayNotes('');
                              setShowPayModal(true);
                            }}
                            className="flex-1 py-1.5 text-xs font-semibold rounded-xl text-white"
                            style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                          >
                            <CreditCard className="w-3 h-3 inline mr-1" />Pay
                          </button>
                        )}
                        {canEdit && !isContractor && (
                          <button
                            onClick={() => {
                              setEditContractorTarget(c);
                              setEditContractorName(c.name || '');
                              setEditContractorPhone(c.phone || '');
                              setEditContractorRole(c.role || 'Stitching');
                              setEditContractorHindi(c.hindi_name || '');
                            }}
                            title="Edit Contractor / Phone"
                            className="px-2.5 py-1.5 rounded-xl border text-slate-600 hover:bg-slate-50"
                            style={{ borderColor: '#e5e7eb' }}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteContractor(c.id, c.name)}
                            title="Delete Contractor"
                            className="px-2.5 py-1.5 rounded-xl border text-rose-500 hover:bg-rose-50"
                            style={{ borderColor: '#fecdd3' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: DAILY DAY BOOK & PAYMENT HISTORY
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'daybook' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              {/* Filter Bar */}
              <div className="rounded-2xl border p-4 bg-white flex flex-wrap items-center gap-3" style={{ borderColor: '#e5e7eb' }}>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-700">Filter Date:</span>
                  <input
                    type="date"
                    value={dayBookDate}
                    onChange={(e) => setDayBookDate(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-xl border outline-none"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                  {dayBookDate && (
                    <button onClick={() => setDayBookDate('')} className="text-xs text-indigo-600 font-semibold">
                      All Dates
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 ml-auto">
                  {(['ALL', 'RECEIPTS', 'PAYMENTS', 'LOTS'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDayBookType(t)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold transition"
                      style={{
                        background: dayBookType === t ? '#6366f1' : '#f8fafc',
                        color: dayBookType === t ? '#fff' : '#64748b',
                        border: `1px solid ${dayBookType === t ? '#6366f1' : '#e5e7eb'}`,
                      }}
                    >
                      {t === 'ALL' ? 'All Entries' : t === 'RECEIPTS' ? 'Receipt Series' : t === 'PAYMENTS' ? 'Payments Only' : 'Lots Issued Only'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Received vs Paid Summary in Day Book */}
              {(() => {
                const custRecd = salesLedger.filter((t: any) => Number(t.credit) > 0 && (!dayBookDate || t.date === dayBookDate));
                const totalIn = custRecd.reduce((s: number, t: any) => s + (Number(t.credit) || 0), 0);
                const contOut = payments.filter((p) => !dayBookDate || p.date === dayBookDate).reduce((s, p) => s + (Number(p.amount) || 0), 0);
                const fabOut = fabricPayments.filter((p) => !dayBookDate || p.date === dayBookDate).reduce((s, p) => s + (Number(p.amount) || 0), 0);
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-2xl border p-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
                        <div className="text-xs text-slate-500">Customer Payment Received (In)</div>
                        <div className="text-xl font-black text-emerald-600 mt-1">₹{totalIn.toLocaleString('en-IN')}</div>
                      </div>
                      <div className="rounded-2xl border p-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
                        <div className="text-xs text-slate-500">Paid Out (Contractors + Fabric)</div>
                        <div className="text-xl font-black text-rose-600 mt-1">₹{(contOut + fabOut).toLocaleString('en-IN')}</div>
                      </div>
                      <div className="rounded-2xl border p-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
                        <div className="text-xs text-slate-500">Net Cash Flow</div>
                        <div className="text-xl font-black text-indigo-700 mt-1">₹{(totalIn - contOut - fabOut).toLocaleString('en-IN')}</div>
                      </div>
                    </div>
                    {(dayBookType === 'ALL' || dayBookType === 'PAYMENTS') && custRecd.length > 0 && (
                      <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                        <div className="px-5 py-3 border-b flex items-center justify-between bg-emerald-50/60" style={{ borderColor: '#a7f3d0' }}>
                          <span className="text-sm font-bold text-emerald-950">Payment Received Register ({custRecd.length})</span>
                          <span className="text-xs font-black text-emerald-700">Total In: ₹{totalIn.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr style={{ background: '#f9fafb' }}>
                                {['Date', 'Party', 'Mode', 'Description', 'Amount Received'].map((h) => (
                                  <th key={h} className="px-4 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {custRecd.map((t: any) => (
                                <tr key={t.id} className="hover:bg-slate-50">
                                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{t.date}</td>
                                  <td className="px-4 py-2.5 font-bold text-slate-900">{t.party_name}</td>
                                  <td className="px-4 py-2.5"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">{t.payment_mode}</span></td>
                                  <td className="px-4 py-2.5 text-slate-600">{t.description}</td>
                                  <td className="px-4 py-2.5 font-black text-emerald-600">₹{Number(t.credit).toLocaleString('en-IN')}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Payment History with Print Parchi */}
              {(dayBookType === 'ALL' || dayBookType === 'PAYMENTS') && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Contractor Payment History</div>
                      <div className="text-xs text-slate-400">Click &ldquo;Print Parchi&rdquo; on any entry to print a payment voucher</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-emerald-600">
                        Total Paid: ₹{payments
                          .filter((p) => !dayBookDate || p.date === dayBookDate)
                          .reduce((s, p) => s + (Number(p.amount) || 0), 0)
                          .toLocaleString('en-IN')}
                      </span>
                      <button
                        onClick={() =>
                          downloadCsv(
                            `jobwork-payments-${new Date().toISOString().slice(0, 10)}.csv`,
                            ['Parchi #', 'Date', 'Contractor', 'Mode', 'Notes', 'Amount (₹)'],
                            payments
                              .filter((p) => !dayBookDate || p.date === dayBookDate)
                              .map((p) => [p.id, p.date, p.worker_name, p.mode, p.notes || '', p.amount])
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <Download className="w-3 h-3" /> Export CSV
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Parchi #', 'Date', 'Contractor', 'Mode', 'Notes', 'Amount', 'Action'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments
                          .filter((p) => !dayBookDate || p.date === dayBookDate)
                          .map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono font-bold text-slate-800">{p.id}</td>
                              <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{p.date}</td>
                              <td className="px-4 py-3 font-bold text-slate-900">{p.worker_name}</td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">{p.mode}</span>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{p.notes}</td>
                              <td className="px-4 py-3 font-black text-emerald-600">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => setPrintParchi(p)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white"
                                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                                  >
                                    <Printer className="w-3 h-3" /> Print Parchi
                                  </button>
                                  {canDelete && (
                                    <button
                                      onClick={() => handleDeletePayment(p.id)}
                                      title="Delete Payment"
                                      className="p-1.5 rounded-xl border text-rose-500 hover:bg-rose-50"
                                      style={{ borderColor: '#fecdd3' }}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Receiving Receipt Series (Serial-Wise) */}
              {(dayBookType === 'ALL' || dayBookType === 'RECEIPTS') && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Receiving Receipt Series (Serial-Wise)</div>
                      <div className="text-xs text-slate-400">REC-001, REC-002… chronological receiving receipts</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold">
                      {receiveReceipts.filter((r) => !dayBookDate || r.date === dayBookDate).length} Receipts
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Receipt No', 'Date', 'Lot #', 'Contractor', 'Design', 'Good Recd', 'Rej / Short', 'Pending', 'Location', 'Actions'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {receiveReceipts
                          .filter((r) => !dayBookDate || r.date === dayBookDate)
                          .slice()
                          .sort((a, b) => (Number(a.serial_no) || 0) - (Number(b.serial_no) || 0))
                          .map((r) => (
                            <tr key={r.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-mono font-black text-indigo-700 whitespace-nowrap">{r.id}</td>
                              <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{r.date}</td>
                              <td className="px-4 py-2.5 font-mono font-bold">#{r.lot_no}</td>
                              <td className="px-4 py-2.5 font-bold text-slate-800">{r.worker_name}</td>
                              <td className="px-4 py-2.5 font-mono text-slate-600">{r.code}</td>
                              <td className="px-4 py-2.5 font-black text-emerald-600">{r.good_recd} pcs</td>
                              <td className="px-4 py-2.5 text-rose-600 font-semibold">
                                {r.rejection > 0 || r.shortage > 0 ? `${r.rejection} / ${r.shortage}` : '—'}
                              </td>
                              <td className="px-4 py-2.5 font-bold text-amber-600">{r.remaining_pending} pcs</td>
                              <td className="px-4 py-2.5 text-slate-600">{r.location || 'Warehouse'}</td>
                              <td className="px-4 py-2.5 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => setPrintReceiveReceipt(r)}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                                  >
                                    Print / PDF
                                  </button>
                                  <button
                                    onClick={() => sendReceiveWhatsApp(r)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold"
                                  >
                                    WhatsApp
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        {receiveReceipts.filter((r) => !dayBookDate || r.date === dayBookDate).length === 0 && (
                          <tr>
                            <td colSpan={10} className="px-4 py-6 text-center text-slate-400">
                              No serial receiving receipts recorded yet. Receive pieces on a lot to generate REC-001.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Daily Lots Day Book */}
              {(dayBookType === 'ALL' || dayBookType === 'LOTS') && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: '#f3f4f6' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Daily Job-Work Register (Day Book)</div>
                      <div className="text-xs text-slate-400">Chronological log of all lots issued & received</div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Date', 'Lot #', 'Contractor', 'Design', 'Given', 'Received', 'Pending', 'Payable'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {lots
                          .filter((l) => !dayBookDate || l.date === dayBookDate)
                          .map((l, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{l.date}</td>
                              <td className="px-4 py-2.5 font-mono font-bold">#{l.lot_no}</td>
                              <td className="px-4 py-2.5 font-bold text-slate-800">{l.worker_name}</td>
                              <td className="px-4 py-2.5 font-mono text-indigo-600">{l.code}</td>
                              <td className="px-4 py-2.5 font-bold">{getGiven(l)}</td>
                              <td className="px-4 py-2.5 font-bold text-emerald-600">{getReceived(l)}</td>
                              <td className="px-4 py-2.5 font-bold text-amber-600">{getPending(l)}</td>
                              <td className="px-4 py-2.5 font-bold text-emerald-600">₹{l.wage_earned.toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: FABRIC STOCK & LOT CONSUMPTION
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'fabric' && (() => {
            const getFabBalance = (f: FabricBatch) =>
              Number(f.balance_due ?? ((Number(f.total_cost) || 0) - (Number(f.paid_amount) || 0)));
            const pendingPaymentFabrics = fabrics
              .filter((f) => getFabBalance(f) > 0 && f.stock_status !== 'in_transit')
              .sort((a, b) => (b.days_overdue ?? 0) - (a.days_overdue ?? 0));
            const inTransitFabrics = fabrics
              .filter((f) => f.stock_status === 'in_transit')
              .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
            const inStockFabrics = fabrics
              .filter((f) => (Number(f.remaining_mtr) || 0) > 0 && f.stock_status !== 'in_transit')
              .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
            const registerVendorOptions = Array.from(
              new Set([
                ...fabricVendors.map((v) => v.name.trim()),
                ...fabrics.map((f) => (f.supplier || '').trim()).filter(Boolean),
              ])
            ).sort((a, b) => a.localeCompare(b));
            const registerRows = fabrics
              .filter((f) =>
                fabRegVendorFilter === 'ALL'
                  ? true
                  : (f.supplier || '').trim().toLowerCase() === fabRegVendorFilter.trim().toLowerCase()
              )
              .sort((a, b) =>
                fabRegDateSort === 'desc'
                  ? (b.date || '').localeCompare(a.date || '')
                  : (a.date || '').localeCompare(b.date || '')
              );
            const grRows = [...fabricGrs]
              .filter((g) =>
                fabRegVendorFilter === 'ALL'
                  ? true
                  : (g.supplier || '').trim().toLowerCase() === fabRegVendorFilter.trim().toLowerCase()
              )
              .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

            return (
            <div className="px-6 pb-8 pt-4 space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  { label: 'Total Purchase Value', value: `₹${fabrics.reduce((s, f) => s + (Number(f.total_cost) || 0), 0).toLocaleString('en-IN')}`, color: '#6366f1', bg: '#eef2ff' },
                  { label: 'Paid to Suppliers', value: `₹${fabricPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toLocaleString('en-IN')}`, color: '#10b981', bg: '#f0fdf4' },
                  { label: 'Fabric Balance Due', value: `₹${Math.max(0, fabrics.reduce((s, f) => s + (Number(f.total_cost) || 0), 0) - fabricPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0)).toLocaleString('en-IN')}`, color: '#f59e0b', bg: '#fffbeb' },
                  { label: 'Active Fabric Batches', value: `${fabrics.length}`, color: '#8b5cf6', bg: '#f5f3ff' },
                ].map((s, i) => (
                  <div key={i} className="rounded-2xl p-4 border bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="text-xs text-slate-500 font-medium">{s.label}</div>
                    <div className="text-xl font-black mt-1" style={{ color: s.color }}>{s.value}</div>
                  </div>
                ))}
              </div>

              {/* Fabric Sub-Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b pb-3" style={{ borderColor: '#e5e7eb' }}>
                {[
                  { id: 'all' as const, label: `All Batches (${fabrics.length})` },
                  { id: 'register' as const, label: 'Purchase Register' },
                  { id: 'pending_payment' as const, label: `Pending Payment (${pendingPaymentFabrics.length})` },
                  { id: 'in_stock' as const, label: `Fabric In Stock (${inStockFabrics.length})` },
                  { id: 'in_transit' as const, label: `Upcoming (${inTransitFabrics.length})` },
                  { id: 'gr_register' as const, label: `GR Register (${fabricGrs.length})` },
                ].map((tab) => {
                  const active = fabricSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setFabricSubTab(tab.id)}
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500">Purchase fabric rolls and track automatic meter deductions per job-work lot</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      downloadCsv(
                        `jobwork-fabric-stock-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['Date', 'Fabric Name', 'Supplier', 'Purchased (mtr)', 'Consumed (mtr)', 'Remaining (mtr)', 'Rate (₹/mtr)', 'Total Cost (₹)', 'Notes'],
                        fabrics.map((f) => [
                          f.date,
                          f.fabric_name,
                          f.supplier || '',
                          f.purchased_mtr,
                          f.consumed_mtr,
                          f.remaining_mtr,
                          f.rate_per_mtr,
                          f.total_cost,
                          f.notes || '',
                        ])
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  {canEdit && (
                    <>
                      <button
                        onClick={() => setShowAddFabVendorModal(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100"
                      >
                        <Plus className="w-4 h-4" /> Add Fabric Vendor
                      </button>
                      <button
                        onClick={() => {
                          if (!fabSupplier && fabricVendors.length > 0) setFabSupplier(fabricVendors[0].name);
                          setShowFabricModal(true);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                        style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                      >
                        <Plus className="w-4 h-4" /> Purchase Fabric
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* SUB-TAB: PURCHASE REGISTER (Date-wise & Vendor-wise) */}
              {fabricSubTab === 'in_transit' && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-sky-50/70 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#bae6fd' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Upcoming Fabric ({inTransitFabrics.length})</div>
                      <div className="text-[11px] text-sky-800">Fabric ordered or paid for, but not yet received in godown — click &ldquo;Mark Received&rdquo; when stock arrives</div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Order Date', 'Days Waiting', 'Vendor', 'Fabric Name', 'Ordered Qty', 'Bill', 'Paid', 'Balance', 'Action'].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inTransitFabrics.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-emerald-600 font-semibold">All ordered fabric batches have been received!</td>
                          </tr>
                        ) : (
                          inTransitFabrics.map((f) => {
                            const due = getFabBalance(f);
                            const daysWait = f.days_since_purchase ?? 0;
                            return (
                              <tr key={f.id} className="hover:bg-slate-50">
                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{f.date}</td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${daysWait >= 5 ? 'bg-rose-100 text-rose-700' : 'bg-sky-100 text-sky-700'}`}>
                                    {daysWait} days waiting
                                  </span>
                                </td>
                                <td className="px-4 py-3 font-bold text-slate-800">{f.supplier || '—'}</td>
                                <td className="px-4 py-3 font-semibold text-slate-900">{f.fabric_name}</td>
                                <td className="px-4 py-3 font-black text-indigo-700">{f.purchased_mtr} {f.unit || 'mtr'}</td>
                                <td className="px-4 py-3 font-semibold">₹{(Number(f.total_cost) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3 font-semibold text-emerald-600">₹{(Number(f.paid_amount) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3 font-bold text-amber-600">₹{Math.max(0, due).toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3">
                                  <button
                                    onClick={() => handleMarkFabricReceived(f)}
                                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                                  >
                                    ✓ Mark Received
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {fabricSubTab === 'register' && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-slate-50 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#f3f4f6' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Fabric Purchase Register {fabRegVendorFilter !== 'ALL' ? `— ${fabRegVendorFilter}` : '(All Vendors · Date-wise)'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {fabRegVendorFilter === 'ALL'
                          ? 'Showing all vendors sorted by purchase date'
                          : `Showing only ${fabRegVendorFilter} purchases`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={fabRegVendorFilter}
                        onChange={(e) => setFabRegVendorFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border text-xs font-bold bg-white text-slate-700"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="ALL">All Vendors (Date-wise)</option>
                        {registerVendorOptions.map((vName) => (
                          <option key={vName} value={vName}>{vName} (Vendor Register)</option>
                        ))}
                      </select>
                      <button
                        onClick={() => setFabRegDateSort((s) => (s === 'desc' ? 'asc' : 'desc'))}
                        className="px-3 py-1.5 rounded-xl border text-xs font-semibold bg-white text-slate-700 hover:bg-slate-50"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        Date: {fabRegDateSort === 'desc' ? 'Newest First' : 'Oldest First'}
                      </button>
                      {fabRegVendorFilter !== 'ALL' && (
                        <button
                          onClick={() => setFabRegVendorFilter('ALL')}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100"
                        >
                          Show All Vendors
                        </button>
                      )}
                    </div>
                  </div>
                  {fabRegVendorFilter !== 'ALL' && (
                    <div className="px-5 py-3 bg-indigo-50/60 border-b flex flex-wrap items-center gap-5 text-xs" style={{ borderColor: '#e0e7ff' }}>
                      <span>Vendor: <b className="text-indigo-900">{fabRegVendorFilter}</b></span>
                      <span>Bills: <b>{registerRows.length}</b></span>
                      <span>Purchased: <b>{registerRows.reduce((s, f) => s + (Number(f.purchased_mtr) || 0), 0).toLocaleString('en-IN')}</b></span>
                      <span>GR: <b className="text-rose-600">{registerRows.reduce((s, f) => s + (Number(f.gr_qty) || 0), 0).toLocaleString('en-IN')}</b></span>
                      <span>Net Bill: <b>₹{registerRows.reduce((s, f) => s + (Number(f.total_cost) || 0), 0).toLocaleString('en-IN')}</b></span>
                      <span>Paid: <b className="text-emerald-600">₹{registerRows.reduce((s, f) => s + (Number(f.paid_amount) || 0), 0).toLocaleString('en-IN')}</b></span>
                      <span>Due: <b className="text-amber-600">₹{Math.max(0, registerRows.reduce((s, f) => s + getFabBalance(f), 0)).toLocaleString('en-IN')}</b></span>
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Date', 'Batch', 'Vendor', 'Fabric', 'Purchased', 'GR', 'Net Qty', 'Rate', 'Net Bill', 'Paid', 'Balance', 'Due Date', 'Action'].map((h) => (
                            <th key={h} className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {registerRows.length === 0 ? (
                          <tr>
                            <td colSpan={13} className="px-4 py-8 text-center text-slate-400">No fabric purchases found for this filter</td>
                          </tr>
                        ) : (
                          registerRows.map((f) => {
                            const due = getFabBalance(f);
                            return (
                              <tr key={f.id} className="hover:bg-slate-50">
                                <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 font-medium">{f.date}</td>
                                <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{f.id}</td>
                                <td className="px-3 py-2.5">
                                  <button
                                    onClick={() => setFabRegVendorFilter(f.supplier || 'Unassigned')}
                                    className="font-bold text-indigo-700 hover:underline text-left"
                                  >
                                    {f.supplier || '—'}
                                  </button>
                                </td>
                                <td className="px-3 py-2.5 font-semibold text-slate-900">{f.fabric_name}</td>
                                <td className="px-3 py-2.5">{f.purchased_mtr} {f.unit || 'mtr'}</td>
                                <td className="px-3 py-2.5 text-rose-600 font-semibold">{(f.gr_qty || 0) > 0 ? `-${f.gr_qty}` : '0'}</td>
                                <td className="px-3 py-2.5 font-bold text-slate-800">{f.net_purchased_mtr ?? f.purchased_mtr}</td>
                                <td className="px-3 py-2.5">₹{f.rate_per_mtr}</td>
                                <td className="px-3 py-2.5 font-bold text-slate-900">₹{(Number(f.total_cost) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-3 py-2.5 font-bold text-emerald-600">₹{(Number(f.paid_amount) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-3 py-2.5 font-black" style={{ color: due > 0 ? '#f59e0b' : '#10b981' }}>
                                  ₹{Math.max(0, due).toLocaleString('en-IN')}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">{f.due_date || '—'}</td>
                                <td className="px-3 py-2.5">
                                  <div className="flex items-center gap-1.5">
                                    {canPay && (
                                      <button
                                        onClick={() => {
                                          setPayFabricTarget(f);
                                          setFabPayModalTab('pay');
                                          setPayFabricAmount(due > 0 ? String(due) : '');
                                          setPayFabricNotes('');
                                        }}
                                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                                      >
                                        Pay / GR
                                      </button>
                                    )}
                                    {canDelete && (
                                      <button
                                        onClick={() => handleDeleteFabric(f.id, f.fabric_name)}
                                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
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
              )}

              {/* SUB-TAB: PENDING PAYMENT */}
              {fabricSubTab === 'pending_payment' && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-amber-50/70 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#fde68a' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Pending Fabric Payments ({pendingPaymentFabrics.length})</div>
                      <div className="text-[11px] text-amber-800">Only unpaid / partially paid bills with due date and days count</div>
                    </div>
                    <div className="text-xs font-black text-amber-700">
                      Total Pending: ₹{pendingPaymentFabrics.reduce((s, f) => s + getFabBalance(f), 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Purchase Date', 'Due Date', 'Age / Overdue', 'Vendor', 'Fabric', 'Net Bill', 'Paid', 'Pending Balance', 'Action'].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pendingPaymentFabrics.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-emerald-600 font-semibold">All fabric vendor payments are cleared!</td>
                          </tr>
                        ) : (
                          pendingPaymentFabrics.map((f) => {
                            const due = getFabBalance(f);
                            const overdue = f.days_overdue ?? 0;
                            const age = f.days_since_purchase ?? 0;
                            return (
                              <tr key={f.id} className="hover:bg-slate-50">
                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{f.date}</td>
                                <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-900">{f.due_date || '—'}</td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  {overdue > 0 ? (
                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-700">
                                      {overdue} days overdue ({age} days)
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
                                      {age} days · {Math.abs(overdue)} days left
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 font-bold text-slate-800">{f.supplier || '—'}</td>
                                <td className="px-4 py-3 font-semibold text-slate-900">{f.fabric_name}</td>
                                <td className="px-4 py-3 font-semibold">₹{(Number(f.total_cost) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3 font-semibold text-emerald-600">₹{(Number(f.paid_amount) || 0).toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3 font-black text-amber-600">₹{due.toLocaleString('en-IN')}</td>
                                <td className="px-4 py-3">
                                  {canPay && (
                                    <button
                                      onClick={() => {
                                        setPayFabricTarget(f);
                                        setFabPayModalTab('pay');
                                        setPayFabricAmount(String(due));
                                        setPayFabricNotes('');
                                      }}
                                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-white"
                                      style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                                    >
                                      Pay Now
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-TAB: FABRIC IN STOCK (Unused Purchased Fabric - Paid & Unpaid) */}
              {fabricSubTab === 'in_stock' && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-emerald-50/60 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#a7f3d0' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Fabric In Stock — Unused Purchased Fabric ({inStockFabrics.length})</div>
                      <div className="text-[11px] text-emerald-800">Shows only purchased fabric with unused stock remaining (both Paid &amp; Unpaid)</div>
                    </div>
                    <div className="text-xs font-black text-emerald-700">
                      Total Unused Qty: {inStockFabrics.reduce((s, f) => s + (Number(f.remaining_mtr) || 0), 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Date', 'Batch', 'Fabric Name', 'Vendor', 'Purchased', 'GR', 'Consumed', 'Unused In Stock', 'Rate', 'Stock Value', 'Payment Status'].map((h) => (
                            <th key={h} className="px-3 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inStockFabrics.length === 0 ? (
                          <tr>
                            <td colSpan={11} className="px-4 py-8 text-center text-slate-400">No unused fabric currently in stock</td>
                          </tr>
                        ) : (
                          inStockFabrics.map((f) => {
                            const due = getFabBalance(f);
                            const isPaid = due <= 0;
                            const u = f.unit || 'mtr';
                            const stockVal = Math.round((Number(f.remaining_mtr) || 0) * (Number(f.rate_per_mtr) || 0));
                            return (
                              <tr key={f.id} className="hover:bg-slate-50">
                                <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{f.date}</td>
                                <td className="px-3 py-2.5 font-mono font-bold text-slate-800">{f.id}</td>
                                <td className="px-3 py-2.5 font-bold text-slate-900">{f.fabric_name}</td>
                                <td className="px-3 py-2.5 text-slate-700">{f.supplier || '—'}</td>
                                <td className="px-3 py-2.5">{f.purchased_mtr} {u}</td>
                                <td className="px-3 py-2.5 text-rose-600">{(f.gr_qty || 0) > 0 ? `-${f.gr_qty}` : '0'}</td>
                                <td className="px-3 py-2.5 text-amber-600 font-semibold">{f.consumed_mtr} {u}</td>
                                <td className="px-3 py-2.5 font-black text-emerald-700">{f.remaining_mtr} {u}</td>
                                <td className="px-3 py-2.5">₹{f.rate_per_mtr}/{u}</td>
                                <td className="px-3 py-2.5 font-bold text-slate-900">₹{stockVal.toLocaleString('en-IN')}</td>
                                <td className="px-3 py-2.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                    {isPaid ? 'Paid' : `Unpaid (₹${due.toLocaleString('en-IN')})`}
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
              )}

              {/* SUB-TAB: GR REGISTER (Only Goods Return Fabric) */}
              {fabricSubTab === 'gr_register' && (
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-rose-50/60 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: '#fecdd3' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Fabric GR Register — Goods Return ({grRows.length})</div>
                      <div className="text-[11px] text-rose-700">Only fabric returned (GR) to suppliers</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        value={fabRegVendorFilter}
                        onChange={(e) => setFabRegVendorFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl border text-xs font-bold bg-white text-slate-700"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="ALL">All Vendors</option>
                        {registerVendorOptions.map((vName) => (
                          <option key={vName} value={vName}>{vName}</option>
                        ))}
                      </select>
                      <span className="text-xs font-black text-rose-700">
                        Total GR: {grRows.reduce((s, g) => s + (Number(g.gr_qty) || 0), 0).toLocaleString('en-IN')} · ₹{grRows.reduce((s, g) => s + (Number(g.gr_amount) || 0), 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['GR #', 'Date', 'Vendor', 'Fabric Name', 'Batch ID', 'GR Qty', 'GR Amount', 'Notes', 'Action'].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {grRows.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-slate-400">No GR (Goods Return) entries recorded yet</td>
                          </tr>
                        ) : (
                          grRows.map((g) => (
                            <tr key={g.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono font-bold text-slate-800">{g.id}</td>
                              <td className="px-4 py-3 whitespace-nowrap text-slate-600">{g.date}</td>
                              <td className="px-4 py-3 font-bold text-slate-800">{g.supplier || '—'}</td>
                              <td className="px-4 py-3 font-semibold text-slate-900">{g.fabric_name}</td>
                              <td className="px-4 py-3 font-mono text-slate-500">{g.fabric_id}</td>
                              <td className="px-4 py-3 font-black text-rose-600">-{g.gr_qty} {g.unit || 'mtr'}</td>
                              <td className="px-4 py-3 font-bold text-rose-700">₹{(Number(g.gr_amount) || 0).toLocaleString('en-IN')}</td>
                              <td className="px-4 py-3 text-slate-600">{g.notes}</td>
                              <td className="px-4 py-3">
                                {canDelete && (
                                  <button
                                    onClick={() => handleDeleteFabricGr(g.id, `${g.fabric_name} (${g.gr_qty} ${g.unit || 'mtr'})`)}
                                    className="p-1.5 rounded-xl border text-rose-500 hover:bg-rose-50"
                                    style={{ borderColor: '#fecdd3' }}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB-TAB: ALL BATCHES & PAYMENTS */}
              {fabricSubTab === 'all' && (
              <>
              {/* Saved Fabric Vendor Ledger */}
              {(() => {
                const vendorLedgerMap: Record<string, {
                  name: string;
                  phone: string;
                  location: string;
                  batches: number;
                  purchased: number;
                  grQty: number;
                  netQty: number;
                  netBill: number;
                  paid: number;
                  due: number;
                  latestBatch: FabricBatch | null;
                }> = {};

                fabricVendors.forEach((v) => {
                  const key = v.name.trim().toLowerCase();
                  vendorLedgerMap[key] = {
                    name: v.name,
                    phone: v.phone || '',
                    location: v.location || '',
                    batches: 0,
                    purchased: 0,
                    grQty: 0,
                    netQty: 0,
                    netBill: 0,
                    paid: 0,
                    due: 0,
                    latestBatch: null,
                  };
                });

                fabrics.forEach((f) => {
                  const sup = (f.supplier || 'Unassigned').trim();
                  const key = sup.toLowerCase();
                  if (!vendorLedgerMap[key]) {
                    vendorLedgerMap[key] = {
                      name: sup,
                      phone: '',
                      location: '',
                      batches: 0,
                      purchased: 0,
                      grQty: 0,
                      netQty: 0,
                      netBill: 0,
                      paid: 0,
                      due: 0,
                      latestBatch: null,
                    };
                  }
                  const row = vendorLedgerMap[key];
                  row.batches += 1;
                  row.purchased += Number(f.purchased_mtr) || 0;
                  row.grQty += Number(f.gr_qty) || 0;
                  row.netQty += Number(f.net_purchased_mtr ?? f.purchased_mtr) || 0;
                  row.netBill += Number(f.total_cost) || 0;
                  row.paid += Number(f.paid_amount) || 0;
                  row.due = row.netBill - row.paid;
                  if (!row.latestBatch) row.latestBatch = f;
                });

                const vendorRows = Object.values(vendorLedgerMap);
                if (vendorRows.length === 0) return null;

                return (
                  <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="px-5 py-3.5 border-b bg-slate-50 flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#f3f4f6' }}>
                      <div>
                        <div className="text-sm font-bold text-slate-900">Saved Fabric Vendor Ledger ({vendorRows.length})</div>
                        <div className="text-[11px] text-slate-500">Click any vendor to open their Purchase Register — Purchased, GR (Goods Return), Paid &amp; Net Balance</div>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr style={{ background: '#f9fafb' }}>
                            {['Vendor', 'Batches', 'Purchased', 'GR (Return)', 'Net Payable Qty', 'Net Bill', 'Paid', 'Balance Due', 'Action'].map((h) => (
                              <th key={h} className="px-4 py-2.5 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {vendorRows.map((v) => (
                            <tr key={v.name} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5">
                                <button
                                  onClick={() => {
                                    setFabRegVendorFilter(v.name);
                                    setFabricSubTab('register');
                                  }}
                                  className="font-bold text-indigo-700 hover:underline text-left"
                                >
                                  {v.name}
                                </button>
                                {(v.phone || v.location) && (
                                  <div className="text-[10px] text-slate-400">{[v.phone, v.location].filter(Boolean).join(' · ')}</div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-slate-700">{v.batches}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-800">{v.purchased.toLocaleString('en-IN')}</td>
                              <td className="px-4 py-2.5 font-bold text-rose-600">{v.grQty > 0 ? `-${v.grQty.toLocaleString('en-IN')}` : '0'}</td>
                              <td className="px-4 py-2.5 font-bold text-indigo-700">{v.netQty.toLocaleString('en-IN')}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-800">₹{v.netBill.toLocaleString('en-IN')}</td>
                              <td className="px-4 py-2.5 font-semibold text-emerald-600">₹{v.paid.toLocaleString('en-IN')}</td>
                              <td className="px-4 py-2.5 font-black" style={{ color: v.due > 0 ? '#f59e0b' : '#10b981' }}>
                                ₹{Math.max(0, v.due).toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      setFabRegVendorFilter(v.name);
                                      setFabricSubTab('register');
                                    }}
                                    className="px-2 py-1 rounded-lg text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                                  >
                                    Register
                                  </button>
                                  {v.latestBatch && canPay ? (
                                    <button
                                      onClick={() => {
                                        setPayFabricTarget(v.latestBatch!);
                                        setFabPayModalTab('pay');
                                        setPayFabricAmount(v.due > 0 ? String(v.due) : '');
                                        setPayFabricNotes('');
                                      }}
                                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                                    >
                                      Pay / GR
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {(() => {
                const isUsedAndSettled = (f: FabricBatch) => {
                  const rem = Number(f.remaining_mtr) || 0;
                  const due = (Number(f.total_cost) || 0) - (Number(f.paid_amount) || 0);
                  return rem <= 0 && due <= 0 && f.stock_status !== 'in_transit';
                };
                const unusedBatches = fabrics.filter((f) => !isUsedAndSettled(f));
                const usedBatches = fabrics.filter(isUsedAndSettled);
                const visibleBatches =
                  fabricBatchFilter === 'used'
                    ? usedBatches
                    : fabricBatchFilter === 'all'
                    ? fabrics
                    : unusedBatches;

                if (fabrics.length === 0) {
                  return (
                    <div className="rounded-2xl border p-12 bg-white text-center space-y-3" style={{ borderColor: '#e5e7eb' }}>
                      <Layers className="w-10 h-10 text-indigo-400 mx-auto" />
                      <div className="text-sm font-bold text-slate-900">No Fabric Stock Added Yet</div>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto">Add a fabric purchase (e.g. 5,000 mtr). When you issue lots and enter meters consumed, remaining stock updates automatically.</p>
                      {canEdit && (
                        <button onClick={() => setShowFabricModal(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                          <Plus className="w-4 h-4" /> Add First Fabric Purchase
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {/* Unused / Active vs Used Up (0 Left & Paid) toggle */}
                    <div className="flex flex-wrap items-center gap-2">
                      {([
                        { id: 'unused' as const, label: `Unused / Active (${unusedBatches.length})` },
                        { id: 'used' as const, label: `Used & Paid (${usedBatches.length})` },
                        { id: 'all' as const, label: `All (${fabrics.length})` },
                      ]).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFabricBatchFilter(opt.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            fabricBatchFilter === opt.id
                              ? opt.id === 'used'
                                ? 'bg-slate-800 text-white border-slate-800'
                                : 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {visibleBatches.length === 0 ? (
                      <div className="rounded-2xl border p-8 bg-white text-center text-xs text-slate-400" style={{ borderColor: '#e5e7eb' }}>
                        {fabricBatchFilter === 'used'
                          ? 'No fully used & paid fabric batches yet.'
                          : 'No active fabric batches with stock or balance due.'}
                      </div>
                    ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {visibleBatches.map((f) => {
                    const u = f.unit || 'mtr';
                    const pctLeft = f.purchased_mtr > 0 ? Math.round((f.remaining_mtr / f.purchased_mtr) * 100) : 0;
                    const paid = Number(f.paid_amount) || 0;
                    const due = (Number(f.total_cost) || 0) - paid;
                    const isEmpty = (Number(f.remaining_mtr) || 0) <= 0;
                    return (
                      <div key={f.id} className="rounded-2xl border p-5 bg-white space-y-3" style={{ borderColor: '#e5e7eb', borderLeft: `4px solid ${f.remaining_mtr > 0 ? '#10b981' : due > 0 ? '#f59e0b' : '#94a3b8'}` }}>
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white">{f.id}</span>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">{u}</span>
                              <span className="text-xs text-slate-400">{f.date}</span>
                            </div>
                            <div className="text-base font-black text-slate-900 mt-1">{f.fabric_name}</div>
                            {f.supplier && <div className="text-xs text-slate-500">Supplier: {f.supplier}</div>}
                          </div>
                          <div className="text-right">
                            <span className={`text-xs font-black px-2.5 py-1 rounded-full border ${
                              isEmpty
                                ? 'bg-slate-100 text-slate-600 border-slate-300'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                              {isEmpty
                                ? `0 ${u} · Used Up`
                                : `${f.remaining_mtr.toLocaleString('en-IN')} ${u} in stock`}
                            </span>
                            {f.rate_per_mtr > 0 && <div className="text-[11px] text-slate-400 mt-1">₹{f.rate_per_mtr}/{u}</div>}
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs text-slate-600 mb-1">
                            <span>
                              Purchased: <b>{f.purchased_mtr.toLocaleString('en-IN')} {u}</b>
                              {(f.gr_qty || 0) > 0 && (
                                <> · GR: <b className="text-rose-600">-{f.gr_qty} {u}</b></>
                              )}
                              {' '}· Consumed: <b className="text-amber-600">{f.consumed_mtr.toLocaleString('en-IN')} {u}</b>
                            </span>
                            <span className="font-bold text-emerald-600">{pctLeft}% left</span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden bg-slate-100">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pctLeft}%` }} />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-xl py-1.5 bg-slate-50">
                            <div className="text-xs font-black text-indigo-600">₹{(Number(f.total_cost) || 0).toLocaleString('en-IN')}</div>
                            <div className="text-[10px] text-slate-400">Bill</div>
                          </div>
                          <div className="rounded-xl py-1.5 bg-slate-50">
                            <div className="text-xs font-black text-emerald-600">₹{paid.toLocaleString('en-IN')}</div>
                            <div className="text-[10px] text-slate-400">Paid</div>
                          </div>
                          <div className="rounded-xl py-1.5 bg-slate-50">
                            <div className="text-xs font-black" style={{ color: due > 0 ? '#f59e0b' : '#10b981' }}>
                              ₹{Math.abs(due).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-slate-400">{due < 0 ? 'Advance' : 'Due'}</div>
                          </div>
                        </div>

                        {f.lots_used && f.lots_used.length > 0 && (
                          <div className="pt-1">
                            <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">Lot-wise Consumption</div>
                            <div className="flex flex-wrap gap-1.5">
                              {f.lots_used.map((lu, idx) => (
                                <span key={idx} className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
                                  Lot #{lu.lot_no} ({lu.contractor}): <b>{lu.mtr} {u}</b>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-1 gap-2">
                          {canPay && (
                            <button
                              onClick={() => {
                                setPayFabricTarget(f);
                                setPayFabricAmount(due > 0 ? String(due) : '');
                                setPayFabricNotes('');
                              }}
                              className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-white"
                              style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                            >
                              <CreditCard className="w-3 h-3 inline mr-1" /> Pay Supplier
                            </button>
                          )}
                          {canDelete && (
                            <button onClick={() => handleDeleteFabric(f.id, f.fabric_name)} className="ml-auto text-[11px] font-semibold text-rose-500 hover:text-rose-700 flex items-center gap-1">
                              <Trash2 className="w-3 h-3" /> Delete Batch
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                    )}
                  </div>
                );
              })()}

              {/* Fabric Supplier Payment History */}
              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2" style={{ borderColor: '#f3f4f6' }}>
                  <div>
                    <div className="text-sm font-bold text-slate-900">Fabric Supplier Payment History</div>
                    <div className="text-xs text-slate-400">All payments made to fabric mills / suppliers</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-emerald-600">
                      Total Paid: ₹{fabricPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0).toLocaleString('en-IN')}
                    </span>
                    <button
                      onClick={() =>
                        downloadCsv(
                          `jobwork-fabric-payments-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Payment #', 'Date', 'Fabric', 'Supplier', 'Mode', 'Notes', 'Amount (₹)'],
                          fabricPayments.map((p) => [p.id, p.date, p.fabric_name, p.supplier, p.mode, p.notes || '', p.amount])
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold text-slate-700 bg-white hover:bg-slate-50"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <Download className="w-3 h-3" /> Export CSV
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['Payment #', 'Date', 'Fabric', 'Supplier', 'Mode', 'Notes', 'Amount', 'Action'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fabricPayments.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-slate-400">No fabric payments recorded yet</td>
                        </tr>
                      ) : (
                        fabricPayments.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono font-bold text-slate-800">{p.id}</td>
                            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{p.date}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">{p.fabric_name}</td>
                            <td className="px-4 py-3 text-slate-700">{p.supplier || '—'}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700">{p.mode}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-600">{p.notes}</td>
                            <td className="px-4 py-3 font-black text-emerald-600">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3">
                              {canDelete && (
                                <button
                                  onClick={() => handleDeleteFabricPayment(p.id)}
                                  className="p-1.5 rounded-xl border text-rose-500 hover:bg-rose-50"
                                  style={{ borderColor: '#fecdd3' }}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              </>
              )}
            </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: WAREHOUSE READY STOCK
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'warehouse' && (() => {
            const readyLots = lots.filter((l) => getReceived(l) > 0);
            const packedPcs = readyLots.filter((l) => l.status === 'bagged').reduce((s, l) => s + getReceived(l), 0);
            const checkingPcs = Math.max(0, totalReceivedPcs - packedPcs);
            const styleMap: Record<string, { code: string; sizes: Set<string>; received: number; packed: number; checking: number; rejection: number; lotsCount: number; lastRecDate: string }> = {};
            readyLots.forEach((l) => {
              const k = (l.code || 'GENERAL').toUpperCase();
              if (!styleMap[k]) {
                styleMap[k] = { code: k, sizes: new Set(), received: 0, packed: 0, checking: 0, rejection: 0, lotsCount: 0, lastRecDate: '' };
              }
              const recd = getReceived(l);
              styleMap[k].sizes.add(l.size || 'MIX');
              styleMap[k].received += recd;
              if (l.status === 'bagged') styleMap[k].packed += recd;
              else styleMap[k].checking += recd;
              styleMap[k].rejection += getRejection(l);
              styleMap[k].lotsCount += 1;
              const d = l.received_date || l.date || '';
              if (d && d > styleMap[k].lastRecDate) styleMap[k].lastRecDate = d;
            });
            const styleRows = Object.values(styleMap).sort((a, b) => b.received - a.received);

            return (
              <div className="px-3 sm:px-6 pb-8 pt-4 space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: 'Total Ready in Warehouse', value: `${totalReceivedPcs.toLocaleString('en-IN')} pcs`, color: '#10b981', bg: '#f0fdf4' },
                    { label: 'Packed / Dispatch Ready', value: `${packedPcs.toLocaleString('en-IN')} pcs`, color: '#6366f1', bg: '#eef2ff' },
                    { label: 'In Checking / Finishing', value: `${checkingPcs.toLocaleString('en-IN')} pcs`, color: '#f59e0b', bg: '#fffbeb' },
                    { label: 'Active Design Styles', value: `${styleRows.length}`, color: '#8b5cf6', bg: '#f5f3ff' },
                  ].map((k, idx) => (
                    <div key={idx} className="rounded-2xl bg-white border p-4" style={{ borderColor: '#e5e7eb' }}>
                      <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                      <div className="text-xl font-black mt-1" style={{ color: k.color }}>{k.value}</div>
                    </div>
                  ))}
                </div>

                {/* Style-Wise Warehouse Summary */}
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2 bg-slate-50" style={{ borderColor: '#f3f4f6' }}>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Warehouse Stock by Design Style</div>
                      <div className="text-xs text-slate-400">Ready garments received from contractors &amp; stored in warehouse</div>
                    </div>
                    <button
                      onClick={() =>
                        downloadCsv(
                          `warehouse-stock-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Design Code', 'Sizes', 'Lots', 'Total Ready Pcs', 'Packed Pcs', 'In Checking Pcs', 'Rejection Pcs', 'Last Received'],
                          styleRows.map((r) => [r.code, Array.from(r.sizes).join(' / '), r.lotsCount, r.received, r.packed, r.checking, r.rejection, r.lastRecDate || '-'])
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Design Code', 'Sizes', 'Lots', 'Total Ready', 'Packed', 'In Checking', 'Rejection', 'Last Recd Date'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {styleRows.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                              No garments received in warehouse yet. Receive lots from contractors to see warehouse stock here.
                            </td>
                          </tr>
                        ) : (
                          styleRows.map((r) => (
                            <tr key={r.code} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono font-bold text-indigo-600">{r.code}</td>
                              <td className="px-4 py-3 text-slate-600">{Array.from(r.sizes).join(', ')}</td>
                              <td className="px-4 py-3 font-semibold text-slate-700">{r.lotsCount}</td>
                              <td className="px-4 py-3 font-black text-emerald-600">{r.received.toLocaleString('en-IN')} pcs</td>
                              <td className="px-4 py-3 font-bold text-indigo-600">{r.packed.toLocaleString('en-IN')} pcs</td>
                              <td className="px-4 py-3 font-bold text-amber-600">{r.checking.toLocaleString('en-IN')} pcs</td>
                              <td className="px-4 py-3 text-rose-500 font-semibold">{r.rejection}</td>
                              <td className="px-4 py-3 text-slate-500">{r.lastRecDate || '—'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Lot-Wise Warehouse Ready Register */}
                <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="px-5 py-4 border-b bg-slate-50" style={{ borderColor: '#f3f4f6' }}>
                    <div className="text-sm font-bold text-slate-900">Lot-Wise Ready Stock Register</div>
                    <div className="text-xs text-slate-400">Mark received lots as Packed when ready for dispatch</div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Lot #', 'Receive Date', 'Design Code', 'Size', 'Contractor', 'Ready Pcs', 'Stage', 'Action'].map((h) => (
                            <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {readyLots.map((lot) => {
                          const st = STATUS_CONFIG[lot.status || 'stitching'];
                          return (
                            <tr key={lot.lot_no} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-mono font-bold text-slate-900">#{lot.lot_no}</td>
                              <td className="px-4 py-2.5 text-slate-500">{lot.received_date || lot.date}</td>
                              <td className="px-4 py-2.5 font-mono font-bold text-indigo-600">{lot.code}</td>
                              <td className="px-4 py-2.5 text-slate-600">{lot.size}</td>
                              <td className="px-4 py-2.5 font-semibold text-slate-800">{lot.worker_name}</td>
                              <td className="px-4 py-2.5 font-black text-emerald-600">{getReceived(lot).toLocaleString('en-IN')} pcs</td>
                              <td className="px-4 py-2.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.bg} ${st.color}`}>
                                  {st.label}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                {lot.status !== 'bagged' ? (
                                  <button
                                    onClick={async () => {
                                      const res = await fetch('/api/production/lots', {
                                        method: 'PUT',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ original_lot_no: lot.lot_no, status: 'bagged' }),
                                      });
                                      if ((await res.json()).success) {
                                        showToast(`Lot #${lot.lot_no} marked as Packed in Warehouse!`);
                                        await fetchData();
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                                  >
                                    Mark Packed
                                  </button>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-600">Packed ✓</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: SELF-SERVICE PRODUCT MASTER
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'products' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 w-full sm:w-auto sm:min-w-60 sm:max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    value={prodSearch}
                    onChange={(e) => setProdSearch(e.target.value)}
                    placeholder="Search design code, product name, category…"
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border outline-none bg-white"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      downloadCsv(
                        `jobwork-products-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['Design Code', 'Product Name', 'Category', 'Fabric/GSM', 'Sizes', 'Job-Work Rate (₹)', 'Wholesale Rate (₹)', 'Notes'],
                        customProducts.map((p) => [
                          p.code,
                          p.name,
                          p.category,
                          p.gsm,
                          p.sizes,
                          p.job_work_rate,
                          p.wholesale_rate,
                          p.notes || '',
                        ])
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  {canEdit && (
                    <>
                      <button
                        onClick={() => setShowFabricModal(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                        style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                      >
                        <Layers className="w-4 h-4" /> Create Fabric
                      </button>
                      <button
                        onClick={openAddProduct}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                        style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                      >
                        <Plus className="w-4 h-4" /> Add New Product
                      </button>
                    </>
                  )}
                </div>
              </div>

              {customProducts.length === 0 ? (
                <div className="rounded-2xl border p-12 bg-white text-center space-y-3" style={{ borderColor: '#e5e7eb' }}>
                  <Shirt className="w-10 h-10 text-indigo-400 mx-auto" />
                  <div className="text-sm font-bold text-slate-900">No Products Added Yet</div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">Add your own garment styles, job-work rates, wholesale rates, and photos. They automatically appear as presets when issuing lots.</p>
                  {canEdit && (
                    <button onClick={openAddProduct} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                      <Plus className="w-4 h-4" /> Add Your First Product
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {customProducts
                    .filter(
                      (p) =>
                        !prodSearch ||
                        p.code.toLowerCase().includes(prodSearch.toLowerCase()) ||
                        p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
                        p.category.toLowerCase().includes(prodSearch.toLowerCase())
                    )
                    .map((p) => (
                      <div key={p.id} className="rounded-2xl border overflow-hidden bg-white flex flex-col hover:shadow-lg transition" style={{ borderColor: '#e5e7eb' }}>
                        <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden flex items-center justify-center">
                          {p.image ? (
                            <img src={p.image} alt={p.name} className="w-full h-full object-cover object-top" />
                          ) : (
                            <Shirt className="w-12 h-12 text-slate-300" />
                          )}
                          <span className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900/80 text-white">
                            {p.category} · {p.gsm}
                          </span>
                        </div>
                      <div className="p-4 flex-1 flex flex-col gap-2">
                        <div>
                          <div className="font-mono text-xs font-bold text-indigo-600">{p.code}</div>
                          <div className="font-bold text-sm text-slate-900 mt-0.5">{p.name}</div>
                          <div className="text-[11px] text-slate-400">Sizes: {p.sizes}</div>
                        </div>
                        {p.notes && <p className="text-[11px] text-slate-500 line-clamp-2">{p.notes}</p>}
                        <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
                          <div className="rounded-xl p-2 bg-amber-50 text-center">
                            <div className="text-xs font-black text-amber-700">₹{p.job_work_rate}/pc</div>
                            <div className="text-[10px] text-amber-600">Job-Work Rate</div>
                          </div>
                          <div className="rounded-xl p-2 bg-emerald-50 text-center">
                            <div className="text-xs font-black text-emerald-700">₹{p.wholesale_rate}/pc</div>
                            <div className="text-[10px] text-emerald-600">Wholesale Rate</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2">
                          <button
                            onClick={() => openHangTagForProduct(p)}
                            className="flex-1 py-1.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1"
                            style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                          >
                            <Printer className="w-3 h-3" /> Print Tag
                          </button>
                          {canEdit && (
                            <button
                              onClick={() => openEditProduct(p)}
                              className="px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                              style={{ borderColor: '#e5e7eb' }}
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteProduct(p.id, p.code)}
                              className="px-3 py-1.5 rounded-xl border text-xs font-semibold text-rose-600 hover:bg-rose-50"
                              style={{ borderColor: '#fecdd3' }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: ANALYTICS
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'color_avg' && (
            <ColorAvgCalculator />
          )}

          {!loading && activeView === 'notifications' && role === 'owner' && (
            <NotificationsSection
              logs={ownerNotifs.logs}
              pendingApprovals={ownerNotifs.pendingApprovals}
              unreadCount={ownerNotifs.unreadCount}
              soundEnabled={ownerNotifs.soundEnabled}
              loading={ownerNotifs.loading}
              isUnread={ownerNotifs.isUnread}
              onMarkAllRead={ownerNotifs.markAllRead}
              onToggleSound={ownerNotifs.toggleSound}
              onRefresh={ownerNotifs.refresh}
              onOpenApprovals={() => setActiveView('approvals')}
              contractors={contractors}
              lots={lots}
            />
          )}

          {!loading && activeView === 'approvals' && role === 'owner' && (
            <ApprovalsQueue
              showToast={showToast}
              onDataChanged={fetchData}
              onOpenAssign={(lotNo) => {
                const target = lots.find((l) => Number(l.lot_no) === Number(lotNo));
                setActiveView('list');
                if (target) {
                  setAssignModalLot(target);
                  setAssignRate(String(target.stitching_rate || ''));
                  setAssignDate(target.date || new Date().toISOString().slice(0, 10));
                  if (contractors.length > 0 && !assignContractorId) {
                    setAssignContractorId(contractors[0].id);
                  }
                }
              }}
            />
          )}

          {!loading && activeView === 'rejections' && (
            <RejectionsLedger
              contractors={contractors}
              canEdit={canEdit}
              canDelete={canDelete}
              showToast={showToast}
            />
          )}

          {!loading && activeView === 'analytics' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              <div className="rounded-2xl border p-5 bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="flex items-center justify-between mb-4">
                  <div className="text-sm font-bold text-slate-900">Pending Pieces by Contractor</div>
                  <button
                    onClick={() =>
                      downloadCsv(
                        `jobwork-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['Contractor', 'Details', 'Given Pcs', 'Received Pcs', 'Pending Pcs', 'Earned (₹)', 'Paid (₹)', 'Due (₹)'],
                        contractors.map((c) => [
                          c.name,
                          c.hindi_name,
                          c.total_given,
                          c.total_received,
                          c.total_pending_pcs,
                          c.gross_earned,
                          c.total_paid,
                          c.pending_balance,
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
                <div className="space-y-3">
                  {[...contractors]
                    .filter((c) => !String(c.role || '').toLowerCase().includes('cutting'))
                    .sort((a, b) => b.total_pending_pcs - a.total_pending_pcs)
                    .slice(0, 8)
                    .map((c) => {
                    const pct = c.total_given > 0 ? Math.round((c.total_pending_pcs / c.total_given) * 100) : 0;
                    return (
                      <div key={c.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-700">{c.name} ({c.hindi_name})</span>
                          <span className="font-bold text-amber-600">{c.total_pending_pcs} / {c.total_given} pcs pending</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden bg-slate-100">
                          <div className="h-full rounded-full bg-amber-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: AI ASSISTANT
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'assistant' && (
            <div className="px-3 sm:px-6 pb-6 pt-4 flex flex-col md:flex-row gap-4 md:gap-5 h-[calc(100vh-200px)] min-h-[440px]">
              <div className="flex md:hidden gap-2 overflow-x-auto pb-1 flex-shrink-0">
                {[
                  'Show pending contractor dues',
                  'Pending job work summary',
                  'Top contractors by output',
                  'Show pending dispatch orders',
                ].map((q, i) => (
                  <button key={i} onClick={() => handleAskAssistant(q)} className="whitespace-nowrap text-[11px] px-3 py-1.5 rounded-full border bg-white text-slate-600 flex-shrink-0" style={{ borderColor: '#e5e7eb' }}>
                    {q}
                  </button>
                ))}
              </div>
              <div className="flex-1 flex flex-col rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-3.5 border-b flex items-center gap-3" style={{ background: 'linear-gradient(135deg,#0a0e1a,#1e293b)' }}>
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Job-Work AI Assistant</div>
                    <div className="text-[10px] text-indigo-300">Live access to 12 contractors, given/received pcs & payments</div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                  {chatMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className="max-w-md px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap"
                        style={
                          msg.sender === 'user'
                            ? { background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff' }
                            : { background: '#fff', color: '#374151', border: '1px solid #e5e7eb' }
                        }
                      >
                        {msg.text}
                        <div className="text-[10px] mt-1 opacity-60">{msg.time}</div>
                      </div>
                    </div>
                  ))}
                  {isAsking && <div className="text-xs text-slate-400">Thinking…</div>}
                  <div ref={chatEndRef} />
                </div>

                <div className="px-4 py-3.5 border-t" style={{ borderColor: '#f3f4f6' }}>
                  <div className="flex gap-2">
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleAskAssistant()}
                      placeholder="Ask: Ramesh Job Works pending pieces or Balaji payment due"
                      className="flex-1 px-4 py-2.5 text-xs rounded-xl border outline-none"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                    <button onClick={() => handleAskAssistant()} disabled={isAsking} className="px-4 py-2.5 rounded-xl text-white font-semibold text-xs" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="w-64 hidden md:flex flex-col gap-4">
                <div className="rounded-2xl border p-4 bg-white" style={{ borderColor: '#e5e7eb' }}>
                  <div className="text-xs font-bold text-slate-900 mb-3">Quick Queries</div>
                  <div className="space-y-2">
                    {[
                      'Show pending contractor dues',
                      'Pending job work summary',
                      'Top contractors by output',
                      'Show pending dispatch orders',
                      'Total receivables summary',
                    ].map((q, i) => (
                      <button key={i} onClick={() => handleAskAssistant(q)} className="w-full text-left text-xs px-3 py-2 rounded-xl border hover:border-indigo-300 hover:bg-indigo-50 text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: USERS & ACCESS CONTROL (OWNER ONLY)
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'users' && role === 'owner' && (
            <div className="px-6 pb-8 pt-4 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-semibold text-slate-500">
                  Only the Owner can add staff/managers, change PINs, or grant Edit &amp; Delete permissions.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      downloadCsv(
                        `jobwork-users-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['ID', 'Name', 'Role', 'Can Edit', 'Can Delete', 'Can Pay', 'Active'],
                        erpUsers.map((u) => [
                          u.id,
                          u.name,
                          u.role,
                          u.role === 'owner' || u.canEdit ? 'Yes' : 'No',
                          u.role === 'owner' || u.canDelete ? 'Yes' : 'No',
                          u.role === 'owner' || u.canPay ? 'Yes' : 'No',
                          u.active !== false ? 'Active' : 'Disabled',
                        ])
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                  <span
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-500 bg-slate-50"
                    style={{ borderColor: '#e5e7eb' }}
                    title="PINs are protected server-side and never sent to the browser"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    PINs Protected
                  </span>
                  <button
                    onClick={openAddUser}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    <Plus className="w-4 h-4" /> Add User
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: '#f9fafb' }}>
                        {['User', 'Role', 'Login (Email / PIN)', 'Permissions & Access', 'Status', 'Actions'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase tracking-wider" style={{ fontSize: 10 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {erpUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{u.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{u.id}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase"
                              style={{
                                background: u.role === 'owner' ? '#fef3c7' : u.role === 'manager' ? '#eef2ff' : '#f1f5f9',
                                color: u.role === 'owner' ? '#b45309' : u.role === 'manager' ? '#4f46e5' : '#475569',
                              }}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-700 space-y-0.5">
                            {u.email ? (
                              <div className="text-[11px] font-semibold text-indigo-700">{u.email}</div>
                            ) : (
                              <div className="text-[10px] text-slate-400">No email login</div>
                            )}
                            <div className="font-mono font-bold text-xs">
                              PIN: {u.hasPin ? '•••• (Set)' : '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {(u.role === 'owner' || u.canEdit) && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700">Edit</span>
                              )}
                              {(u.role === 'owner' || u.canDelete) && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700">Delete</span>
                              )}
                              {(u.role === 'owner' || u.canPay) && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">Pay</span>
                              )}
                              {u.role !== 'owner' && !u.canEdit && !u.canDelete && !u.canPay && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500">Issue &amp; Receive Only</span>
                              )}
                              {u.role !== 'owner' && Array.isArray(u.allowedSections) && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700">
                                  {u.allowedSections.length}/{ALL_SECTION_IDS.length} Tabs
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => handleToggleUserActive(u)}
                              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                background: u.active !== false ? '#f0fdf4' : '#fef2f2',
                                color: u.active !== false ? '#16a34a' : '#dc2626',
                              }}
                            >
                              {u.active !== false ? 'Active' : 'Disabled'}
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => openEditUser(u)}
                                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                style={{ borderColor: '#e5e7eb' }}
                              >
                                <Edit3 className="w-3 h-3 inline mr-1" />Edit
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg border text-rose-600 hover:bg-rose-50"
                                style={{ borderColor: '#fecdd3' }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cloud Backup & Recovery (Free-Tier Safe) */}
              <div className="rounded-2xl border bg-white p-5 space-y-4" style={{ borderColor: '#e5e7eb' }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">Cloud Backup &amp; Recovery (Free-Tier Safe)</div>
                    <div className="text-xs text-slate-500">
                      Automatic daily snapshots in Supabase + manual JSON download &amp; 1-click restore
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={restoreFileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleRestoreJsonFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={loadBackups}
                      disabled={isLoadingBackups}
                      className="px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      {isLoadingBackups ? 'Loading…' : 'Refresh Snapshots'}
                    </button>
                    <button
                      type="button"
                      onClick={() => restoreFileInputRef.current?.click()}
                      className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold"
                    >
                      Restore JSON File
                    </button>
                    <button
                      type="button"
                      onClick={handleCloudBackupNow}
                      disabled={isBackingUp}
                      className="px-4 py-2 rounded-xl text-white text-xs font-bold shadow-sm disabled:opacity-60"
                      style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                    >
                      {isBackingUp ? 'Backing up…' : 'Backup Now (Cloud + JSON)'}
                    </button>
                  </div>
                </div>

                {backupSnapshots.length > 0 ? (
                  <div className="overflow-x-auto border rounded-xl" style={{ borderColor: '#e5e7eb' }}>
                    <table className="w-full text-xs">
                      <thead>
                        <tr style={{ background: '#f9fafb' }}>
                          {['Snapshot Key', 'Type', 'Summary', 'Saved At', 'Action'].map((h) => (
                            <th key={h} className="px-3.5 py-2.5 text-left font-semibold text-slate-500 uppercase" style={{ fontSize: 10 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {backupSnapshots.slice(0, 25).map((b) => (
                          <tr key={b.key} className="hover:bg-slate-50">
                            <td className="px-3.5 py-2 font-mono font-bold text-slate-700">{b.key.replace('backup:', '')}</td>
                            <td className="px-3.5 py-2">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">{b.type}</span>
                            </td>
                            <td className="px-3.5 py-2 text-slate-600">{b.summary}</td>
                            <td className="px-3.5 py-2 text-slate-400 whitespace-nowrap">{new Date(b.updated_at).toLocaleString()}</td>
                            <td className="px-3.5 py-2">
                              <button
                                type="button"
                                onClick={() => handleRestoreSnapshot(b.key)}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold"
                              >
                                Restore
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 bg-slate-50 rounded-xl p-4 text-center">
                    Click <b>Refresh Snapshots</b> to view saved daily snapshots, or <b>Backup Now</b> to create your first cloud + JSON backup.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              VIEW: ACTIVITY LOG & SOFT-DELETE TRASH (OWNER ONLY)
          ══════════════════════════════════════════════════════════════════ */}
          {!loading && activeView === 'audit' && role === 'owner' && (() => {
            const uniqueActors = Array.from(new Set(auditLogs.map((l) => l.actor_name).filter(Boolean)));
            const filteredLogs = auditLogs.filter((l) => {
              if (auditUserFilter !== 'ALL' && l.actor_name !== auditUserFilter) return false;
              if (auditActionFilter !== 'ALL' && l.action !== auditActionFilter) return false;
              if (auditSearch.trim()) {
                const q = auditSearch.toLowerCase();
                return (
                  (l.label || '').toLowerCase().includes(q) ||
                  (l.details || '').toLowerCase().includes(q) ||
                  (l.actor_name || '').toLowerCase().includes(q) ||
                  (l.entity_type || '').toLowerCase().includes(q)
                );
              }
              return true;
            });

            return (
              <div className="px-6 pb-8 pt-4 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAuditSubTab('logs')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        auditSubTab === 'logs' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white border text-slate-600'
                      }`}
                      style={auditSubTab !== 'logs' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      User Activity Log ({auditLogs.length})
                    </button>
                    <button
                      onClick={() => setAuditSubTab('trash')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        auditSubTab === 'trash' ? 'bg-rose-600 text-white shadow-sm' : 'bg-white border text-slate-600'
                      }`}
                      style={auditSubTab !== 'trash' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      Trash / Restore ({trashItems.length})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={loadAuditAndTrash}
                      disabled={isLoadingAudit}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAudit ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                    {auditSubTab === 'trash' && trashItems.length > 0 && (
                      <button
                        onClick={handleEmptyTrash}
                        className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                      >
                        Empty Trash
                      </button>
                    )}
                  </div>
                </div>

                {auditSubTab === 'logs' ? (
                  <>
                    <div className="rounded-2xl border p-4 bg-white flex flex-wrap items-center gap-3" style={{ borderColor: '#e5e7eb' }}>
                      <input
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search by lot #, item, user, or details…"
                        className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border outline-none"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                      <select
                        value={auditUserFilter}
                        onChange={(e) => setAuditUserFilter(e.target.value)}
                        className="px-3 py-2 text-xs font-semibold rounded-xl border bg-white"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="ALL">All Users</option>
                        {uniqueActors.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                      <select
                        value={auditActionFilter}
                        onChange={(e) => setAuditActionFilter(e.target.value)}
                        className="px-3 py-2 text-xs font-semibold rounded-xl border bg-white"
                        style={{ borderColor: '#e5e7eb' }}
                      >
                        <option value="ALL">All Actions</option>
                        {['CREATE', 'EDIT', 'RECEIVE', 'PAYMENT', 'DELETE', 'RESTORE', 'PERMANENT_DELETE'].map((act) => (
                          <option key={act} value={act}>{act}</option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr style={{ background: '#f9fafb' }}>
                              {['Time', 'User', 'Action', 'Type', 'Item', 'Details'].map((h) => (
                                <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase" style={{ fontSize: 10 }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredLogs.slice(0, 200).map((l) => {
                              const badge =
                                l.action === 'DELETE' || l.action === 'PERMANENT_DELETE'
                                  ? 'bg-rose-50 text-rose-700'
                                  : l.action === 'RESTORE'
                                    ? 'bg-amber-50 text-amber-700'
                                    : l.action === 'PAYMENT' || l.action === 'RECEIVE'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : l.action === 'EDIT'
                                        ? 'bg-sky-50 text-sky-700'
                                        : 'bg-indigo-50 text-indigo-700';
                              return (
                                <tr key={l.id} className="hover:bg-slate-50">
                                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                                    {new Date(l.timestamp).toLocaleString('en-IN')}
                                  </td>
                                  <td className="px-4 py-2.5 whitespace-nowrap">
                                    <span className="font-bold text-slate-900">{l.actor_name}</span>
                                    <span className="ml-1.5 text-[10px] uppercase font-semibold text-slate-400">({l.actor_role})</span>
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${badge}`}>{l.action}</span>
                                  </td>
                                  <td className="px-4 py-2.5 uppercase text-[10px] font-bold text-slate-500">{l.entity_type}</td>
                                  <td className="px-4 py-2.5 font-bold text-slate-800">{l.label}</td>
                                  <td className="px-4 py-2.5 text-slate-600">{l.details || '—'}</td>
                                </tr>
                              );
                            })}
                            {filteredLogs.length === 0 && (
                              <tr>
                                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                  No activity logged yet. Any new entry, edit, receive, payment, or delete will appear here with user name &amp; timestamp.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr style={{ background: '#f9fafb' }}>
                            {['Deleted At', 'Deleted By', 'Type', 'Item Details', 'Actions'].map((h) => (
                              <th key={h} className="px-4 py-3 text-left font-semibold text-slate-500 uppercase" style={{ fontSize: 10 }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {trashItems.map((t) => (
                            <tr key={t.trash_id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                                {new Date(t.deleted_at).toLocaleString('en-IN')}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900">{t.deleted_by_name}</span>
                                <span className="ml-1.5 text-[10px] uppercase text-slate-400">({t.deleted_by_role})</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                                  {t.entity_type}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-800">{t.label}</td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleRestoreTrashItem(t)}
                                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                  >
                                    Restore
                                  </button>
                                  <button
                                    onClick={() => handlePermanentDeleteTrash(t)}
                                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold"
                                  >
                                    Delete Forever
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {trashItems.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                                Trash is empty. Deleted lots, payments, contractors, fabric, and products will safely land here for 1-click restore.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Mobile Bottom Navigation Bar */}
          <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t flex items-center justify-around py-1.5 px-2 shadow-lg print:hidden" style={{ borderColor: '#e5e7eb' }}>
            {[
              { id: 'overview', label: 'Overview', icon: Gauge },
              { id: 'list', label: 'Lots', icon: List },
              { id: 'wages', label: 'Contractors', icon: Wallet },
              { id: 'fabric', label: 'Fabric', icon: Layers },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id as any)}
                  className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xl text-[10px] font-semibold transition ${
                    active ? 'text-indigo-600 bg-indigo-50' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xl text-[10px] font-semibold text-slate-600"
            >
              <Menu className="w-4 h-4 mb-0.5" />
              <span>More</span>
            </button>
          </nav>
        </main>

        {/* ════════════════════════════════════════════════════════════════════
            MODALS
        ════════════════════════════════════════════════════════════════════ */}

        {/* Receive / Reject / Shortage Modal */}
        {!isContractor && receiveLot && (() => {
          const curPending = getPending(receiveLot);
          const qGood = Math.max(0, Number(receiveQtyInput) || 0);
          const qRej = Math.max(0, Number(receiveRejInput) || 0);
          const qShort = Math.max(0, Number(receiveShortInput) || 0);
          const totalEntered = qGood + qRej + qShort;
          const isOver = totalEntered > curPending;
          const remainingAfter = Math.max(0, curPending - totalEntered);
          return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
              <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white shadow-2xl max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
                <div className="px-5 py-4 border-b flex items-center justify-between flex-shrink-0" style={{ background: '#0a0e1a' }}>
                  <div>
                    <div className="text-sm font-bold text-white">Receive / Rejection / Shortage</div>
                    <div className="text-[11px] text-emerald-300">Updates received, rejection, shortage &amp; closes lot</div>
                  </div>
                  <button onClick={() => setReceiveLot(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
                </div>
                <div className="p-5 space-y-3.5 overflow-y-auto">
                  {(() => {
                    const allPendingAssigned = lots.filter((l) => getPending(l) > 0 && !isCutOnlyLot(l));
                    const contractorNames = Array.from(new Set(allPendingAssigned.map((l) => l.worker_name).filter(Boolean)));
                    const filteredPendingLots =
                      receiveContractorFilter === 'ALL'
                        ? allPendingAssigned
                        : allPendingAssigned.filter(
                            (l) => l.worker_name.toLowerCase() === receiveContractorFilter.toLowerCase()
                          );
                    return (
                      <>
                        <div>
                          <label className="text-xs font-semibold text-slate-700 mb-1 block">Filter by Contractor / Fabricator</label>
                          <select
                            value={receiveContractorFilter}
                            onChange={(e) => {
                              const nextContractor = e.target.value;
                              setReceiveContractorFilter(nextContractor);
                              const matching =
                                nextContractor === 'ALL'
                                  ? allPendingAssigned
                                  : allPendingAssigned.filter((l) => l.worker_name.toLowerCase() === nextContractor.toLowerCase());
                              if (matching[0]) {
                                setReceiveLot(matching[0]);
                                setReceiveQtyInput(String(Math.min(50, getPending(matching[0]))));
                                setReceiveRejInput('0');
                                setReceiveShortInput('0');
                              }
                            }}
                            className="w-full px-3 py-2 text-xs font-bold rounded-xl border outline-none bg-indigo-50/50 focus:ring-2 focus:ring-indigo-200"
                            style={{ borderColor: '#c7d2fe' }}
                          >
                            <option value="ALL">All Contractors ({allPendingAssigned.length} pending lots)</option>
                            {contractorNames.map((name) => {
                              const cnt = allPendingAssigned.filter((l) => l.worker_name === name).length;
                              return (
                                <option key={name} value={name}>
                                  {name} ({cnt} pending lot{cnt > 1 ? 's' : ''})
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-slate-700 mb-1 block">
                            Select Pending Lot {receiveContractorFilter !== 'ALL' ? `for ${receiveContractorFilter}` : ''}
                          </label>
                          <select
                            value={receiveLot.lot_no}
                            onChange={(e) => {
                              const next = lots.find((l) => Number(l.lot_no) === Number(e.target.value));
                              if (next) {
                                setReceiveLot(next);
                                setReceiveQtyInput(String(Math.min(50, getPending(next))));
                                setReceiveRejInput('0');
                                setReceiveShortInput('0');
                              }
                            }}
                            className="w-full px-3 py-2 text-xs font-semibold rounded-xl border outline-none focus:ring-2 focus:ring-emerald-200"
                            style={{ borderColor: '#e5e7eb' }}
                          >
                            {filteredPendingLots.map((l) => (
                              <option key={l.lot_no} value={l.lot_no}>
                                #{l.lot_no} — {l.code} ({getPending(l)} pcs pending)
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    );
                  })()}
                  <div className="p-3 rounded-xl bg-indigo-50 text-xs space-y-1">
                    <div className="font-bold text-slate-900">{receiveLot.worker_name} · {receiveLot.code}</div>
                    <div className="text-slate-600 flex flex-wrap gap-x-2">
                      <span>Given: <b>{getGiven(receiveLot)}</b></span>
                      <span>Recd: <b className="text-emerald-600">{getReceived(receiveLot)}</b></span>
                      {getRejection(receiveLot) > 0 && <span>Rej: <b className="text-rose-600">{getRejection(receiveLot)}</b></span>}
                      {getShortage(receiveLot) > 0 && <span>Short: <b className="text-orange-600">{getShortage(receiveLot)}</b></span>}
                      <span>Pending: <b className="text-amber-600">{curPending} pcs</b></span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-emerald-700 mb-1 block">Good Recd</label>
                      <input
                        type="number"
                        min={0}
                        value={receiveQtyInput}
                        onChange={(e) => setReceiveQtyInput(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm font-bold rounded-xl border outline-none focus:ring-2 focus:ring-emerald-200"
                        style={{ borderColor: isOver ? '#f43f5e' : '#e5e7eb' }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-rose-600 mb-1 block">Rejection</label>
                      <input
                        type="number"
                        min={0}
                        value={receiveRejInput}
                        onChange={(e) => setReceiveRejInput(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm font-bold rounded-xl border outline-none focus:ring-2 focus:ring-rose-200"
                        style={{ borderColor: isOver ? '#f43f5e' : '#e5e7eb' }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-amber-600 mb-1 block">Shortage</label>
                      <input
                        type="number"
                        min={0}
                        value={receiveShortInput}
                        onChange={(e) => setReceiveShortInput(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm font-bold rounded-xl border outline-none focus:ring-2 focus:ring-amber-200"
                        style={{ borderColor: isOver ? '#f43f5e' : '#e5e7eb' }}
                      />
                    </div>
                  </div>
                  {remainingAfter > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setReceiveRejInput(String(qRej + remainingAfter));
                        if (!receiveNoteInput) setReceiveNoteInput('Closed remaining pcs in rejection');
                      }}
                      className="w-full py-1.5 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition"
                    >
                      Close Lot: Move remaining {remainingAfter} pcs to Rejection
                    </button>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Receive Into Location</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Warehouse', 'Shop'] as const).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setReceiveLocation(loc)}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                            receiveLocation === loc
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                              : 'bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                          style={receiveLocation !== loc ? { borderColor: '#e5e7eb' } : undefined}
                        >
                          {loc === 'Warehouse' ? '🏭 Warehouse' : '🏪 Shop'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">Receive Date</label>
                      <input
                        type="date"
                        value={receiveDateInput}
                        onChange={(e) => setReceiveDateInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-semibold rounded-xl border outline-none"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes / Reason (Optional)</label>
                      <input
                        value={receiveNoteInput}
                        onChange={(e) => setReceiveNoteInput(e.target.value)}
                        placeholder="e.g. 5 pcs missing"
                        className="w-full px-3 py-2 text-xs rounded-xl border outline-none"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                  </div>
                  {isOver && (
                    <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold">
                      Total ({totalEntered} pcs) exceeds pending ({curPending} pcs) on Lot #{receiveLot.lot_no}!
                    </div>
                  )}
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs cursor-pointer">
                    <span className="font-semibold text-emerald-900">Auto-send Receiving Receipt on WhatsApp</span>
                    <input
                      type="checkbox"
                      checked={autoSendReceiveWhatsApp}
                      onChange={(e) => setAutoSendReceiveWhatsApp(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                  </label>
                  <div className="flex gap-3 pt-1">
                    <button onClick={() => setReceiveLot(null)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                    <button
                      onClick={handleReceivePieces}
                      disabled={isSavingReceive || totalEntered <= 0 || isOver}
                      className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                    >
                      {isSavingReceive ? 'Saving…' : remainingAfter === 0 && totalEntered > 0 ? 'Save & Close Lot' : 'Confirm Entry'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Contractor Deposit Finished Pieces Modal */}
        {isContractor && depositModalLot && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Deposit Finished Pieces — Lot #{depositModalLot.lot_no}</div>
                  <div className="text-[11px] text-indigo-300">{depositModalLot.code} · {getPending(depositModalLot)} pcs pending</div>
                </div>
                <button onClick={() => setDepositModalLot(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form onSubmit={handleSubmitDeposit} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Pieces to Deposit</label>
                  <input
                    type="number"
                    min={1}
                    max={getPending(depositModalLot)}
                    required
                    value={depositQty}
                    onChange={(e) => setDepositQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-black rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1.5 block">Depositing At</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Warehouse', 'Shop'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setDepositLocation(loc)}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                          depositLocation === loc
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        style={depositLocation !== loc ? { borderColor: '#e5e7eb' } : undefined}
                      >
                        {loc === 'Warehouse' ? '🏭 Warehouse' : '🏪 Shop'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes (Optional)</label>
                  <input
                    value={depositNotes}
                    onChange={(e) => setDepositNotes(e.target.value)}
                    placeholder="e.g. Sent via tempo / challan"
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setDepositModalLot(null)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDeposit}
                    className="flex-1 py-2.5 rounded-xl text-white font-bold disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    {isSavingDeposit ? 'Sending…' : 'Send Deposit for Approval'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Lot & Receiving Modal */}
        {editLotTarget && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-lg rounded-2xl border overflow-hidden bg-white shadow-2xl max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between flex-shrink-0" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Edit Lot #{editLotTarget.lot_no} &amp; Receiving</div>
                  <div className="text-[11px] text-indigo-300">Fix wrong fabric, contractor, given/received pcs, or dates</div>
                </div>
                <button onClick={() => setEditLotTarget(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form onSubmit={handleSaveEditLot} className="p-5 space-y-3.5 overflow-y-auto text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Lot #</label>
                    <input type="number" required value={editLotNo} onChange={(e) => setEditLotNo(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Issue Date</label>
                    <input type="date" value={editLotDate} onChange={(e) => setEditLotDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Receive Date</label>
                    <input type="date" value={editLotRecDate} onChange={(e) => setEditLotRecDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Contractor</label>
                    <select
                      value={editLotContractorId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditLotContractorId(val);
                        if (val === '__CUT_ONLY__') setEditLotStatus('cut_only' as any);
                        else if ((editLotStatus as string) === 'cut_only') setEditLotStatus('cutting');
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                    >
                      <option value="__CUT_ONLY__">— Unassigned (Cut Only) —</option>
                      {contractors.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Design Code</label>
                    <input value={editLotCode} onChange={(e) => setEditLotCode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Size</label>
                    <input value={editLotSize} onChange={(e) => setEditLotSize(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                    <input type="number" step="0.5" value={editLotRate} onChange={(e) => setEditLotRate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Stage</label>
                    <select value={editLotStatus} onChange={(e) => setEditLotStatus(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold">
                      <option value="cut_only">Cut Only (Unassigned)</option>
                      <option value="cutting">Issued</option>
                      <option value="stitching">Partial Recd</option>
                      <option value="verified">Full Recd</option>
                      <option value="bagged">Packed</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 mb-1 block">Given</label>
                    <input type="number" min={1} value={editLotGiven} onChange={(e) => setEditLotGiven(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-emerald-700 mb-1 block">Received</label>
                    <input type="number" min={0} value={editLotRecd} onChange={(e) => setEditLotRecd(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-rose-600 mb-1 block">Rejection</label>
                    <input type="number" min={0} value={editLotRej} onChange={(e) => setEditLotRej(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-amber-600 mb-1 block">Shortage</label>
                    <input type="number" min={0} value={editLotShort} onChange={(e) => setEditLotShort(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="col-span-2">
                    <label className="font-semibold text-slate-700 mb-1 block">Fabric Used</label>
                    <select value={editLotFabricId} onChange={(e) => setEditLotFabricId(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="">— No Fabric Linked —</option>
                      {fabrics.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.fabric_name} ({f.remaining_mtr} mtr left)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Meters Used</label>
                    <input type="number" step="any" min={0} value={editLotFabricMtr} onChange={(e) => setEditLotFabricMtr(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-bold" />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input value={editLotNotes} onChange={(e) => setEditLotNotes(e.target.value)} placeholder="Optional correction note…" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>

                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setEditLotTarget(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">
                    Cancel
                  </button>
                  <button type="submit" disabled={isSavingEditLot} className="flex-1 py-2.5 rounded-xl text-white font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                    {isSavingEditLot ? 'Saving…' : 'Save Lot Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Pay Contractor Modal */}
        {showPayModal && selectedContractorForPay && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: payEntryType === 'deduction' ? '#7f1d1d' : '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">
                  {payEntryType === 'deduction' ? 'Add Deduction (Panni / Tag / Label)' : 'Pay Contractor'}
                </div>
                <button onClick={() => setShowPayModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <div className="p-5 space-y-4">
                {/* Payment vs Deduction Tab Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setPayEntryType('payment')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition ${
                      payEntryType === 'payment'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Payment (Cash/Bank)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayEntryType('deduction')}
                    className={`py-2 px-2 rounded-lg text-[11px] font-bold transition ${
                      payEntryType === 'deduction'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Deduction (Panni/Tag)
                  </button>
                </div>

                {payEntryType === 'payment' && (() => {
                  const contractorCashPaid = payments
                    .filter((p) => (p.mode || 'Cash') === 'Cash')
                    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
                  const fabricCashPaid = fabricPayments
                    .filter((p) => (p.mode || 'Cash') === 'Cash')
                    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
                  const cashInHand = customerCollectedTotal - contractorCashPaid - fabricCashPaid;
                  return (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-emerald-900">Cash in Hand (Strictly Cash)</div>
                        <div className="text-emerald-700">
                          In: ₹{customerCollectedTotal.toLocaleString('en-IN')} · Out: ₹{(contractorCashPaid + fabricCashPaid).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="text-right font-black text-emerald-800">
                        Avail: ₹{cashInHand.toLocaleString('en-IN')}
                      </div>
                    </div>
                  );
                })()}
                {contractors.length > 1 && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Select Contractor</label>
                    <select
                      value={selectedContractorForPay.id}
                      onChange={(e) => {
                        const next = contractors.find((c) => c.id === e.target.value);
                        if (next) {
                          setSelectedContractorForPay(next);
                          setPayAmount(next.pending_balance > 0 ? String(next.pending_balance) : '');
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      {contractors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.pending_balance > 0 ? `Due ₹${c.pending_balance}` : c.pending_balance < 0 ? `Adv ₹${Math.abs(c.pending_balance)}` : '₹0'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-indigo-50">
                  <div className="text-sm font-bold text-slate-900">{selectedContractorForPay.name}</div>
                  <div className="text-xs text-indigo-600 font-semibold">
                    {selectedContractorForPay.pending_balance > 0
                      ? `Payment Due: ₹${selectedContractorForPay.pending_balance.toLocaleString('en-IN')}`
                      : selectedContractorForPay.pending_balance < 0
                        ? `Advance Paid: ₹${Math.abs(selectedContractorForPay.pending_balance).toLocaleString('en-IN')}`
                        : 'Current Balance: ₹0 (On-Account / Advance)'}
                  </div>
                </div>
                {payEntryType === 'payment' ? (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">Amount (₹)</label>
                      <input
                        type="number"
                        min="1"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="Enter any amount (e.g. 5000)"
                        className="w-full px-3 py-2.5 text-sm rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">Payment Date</label>
                        <input
                          type="date"
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border"
                          style={{ borderColor: '#e5e7eb' }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">Payment Mode</label>
                        <select value={payMode} onChange={(e) => setPayMode(e.target.value)} className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                          <option value="Cash">Cash</option>
                          <option value="Account">Account</option>
                          <option value="Transfer">Transfer</option>
                          <option value="Pakke Se (JGW)">Pakke Se (JGW)</option>
                        </select>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3 p-3 rounded-xl bg-rose-50/70 border border-rose-200">
                    <div className="text-[11px] font-bold text-rose-900">
                      Katauti / Deduction Breakdown (Does NOT affect Cash in Hand)
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="text-[10px] font-semibold text-rose-800 mb-0.5 block">Panni (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={dedPanni}
                          onChange={(e) => setDedPanni(e.target.value)}
                          placeholder="0"
                          className="w-full px-2.5 py-2 font-bold rounded-lg border bg-white"
                          style={{ borderColor: '#fecdd3' }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-rose-800 mb-0.5 block">Tag (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={dedTag}
                          onChange={(e) => setDedTag(e.target.value)}
                          placeholder="0"
                          className="w-full px-2.5 py-2 font-bold rounded-lg border bg-white"
                          style={{ borderColor: '#fecdd3' }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-rose-800 mb-0.5 block">Label (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={dedLabel}
                          onChange={(e) => setDedLabel(e.target.value)}
                          placeholder="0"
                          className="w-full px-2.5 py-2 font-bold rounded-lg border bg-white"
                          style={{ borderColor: '#fecdd3' }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-rose-800 mb-0.5 block">Other (₹)</label>
                        <input
                          type="number"
                          min="0"
                          value={dedOther}
                          onChange={(e) => setDedOther(e.target.value)}
                          placeholder="0"
                          className="w-full px-2.5 py-2 font-bold rounded-lg border bg-white"
                          style={{ borderColor: '#fecdd3' }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-rose-200 text-xs">
                      <span className="font-bold text-rose-900">Total Deduction</span>
                      <span className="font-black text-rose-700 text-sm">
                        ₹{((Number(dedPanni) || 0) + (Number(dedTag) || 0) + (Number(dedLabel) || 0) + (Number(dedOther) || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-rose-800 mb-0.5 block">Date</label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border bg-white"
                        style={{ borderColor: '#fecdd3' }}
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Optional note…" className="w-full px-3 py-2.5 text-sm rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs cursor-pointer">
                  <span className="font-semibold text-emerald-900">Auto-send Parchi on WhatsApp after saving</span>
                  <input
                    type="checkbox"
                    checked={autoSendParchiWhatsApp}
                    onChange={(e) => setAutoSendParchiWhatsApp(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
                <div className="flex gap-3">
                  <button onClick={() => setShowPayModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button
                    type="button"
                    disabled={isSavingPay}
                    onClick={async () => {
                      const isDed = payEntryType === 'deduction';
                      const dedTotal =
                        (Number(dedPanni) || 0) +
                        (Number(dedTag) || 0) +
                        (Number(dedLabel) || 0) +
                        (Number(dedOther) || 0);
                      const finalAmt = isDed ? dedTotal : Number(payAmount);
                      if (!finalAmt || finalAmt <= 0) {
                        showToast(isDed ? 'Enter at least one deduction amount (Panni/Tag/Label/Other)' : 'Enter payment amount');
                        return;
                      }
                      setIsSavingPay(true);
                      try {
                        const res = await fetch('/api/production/workers', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(
                            isDed
                              ? {
                                  entry_type: 'deduction',
                                  worker_id: selectedContractorForPay.id,
                                  worker_name: selectedContractorForPay.name,
                                  amount: finalAmt,
                                  mode: 'Deduction',
                                  deduction_items: {
                                    panni: Number(dedPanni) || 0,
                                    tag: Number(dedTag) || 0,
                                    label: Number(dedLabel) || 0,
                                    other: Number(dedOther) || 0,
                                  },
                                  date: payDate,
                                  notes: payNotes,
                                }
                              : {
                                  entry_type: 'payment',
                                  worker_id: selectedContractorForPay.id,
                                  worker_name: selectedContractorForPay.name,
                                  amount: finalAmt,
                                  mode: payMode,
                                  date: payDate,
                                  notes: payNotes,
                                }
                          ),
                        });
                        const json = await res.json();
                        if (json.success) {
                          setShowPayModal(false);
                          setPayEntryType('payment');
                          setDedPanni('');
                          setDedTag('');
                          setDedLabel('');
                          setDedOther('');
                          showToast(
                            isDed
                              ? `Deducted ₹${finalAmt.toLocaleString('en-IN')} from ${selectedContractorForPay.name}`
                              : `Paid ₹${finalAmt.toLocaleString('en-IN')} to ${selectedContractorForPay.name}`
                          );
                          if (json.payment) {
                            setPrintParchi(json.payment);
                            if (autoSendParchiWhatsApp) sendParchiWhatsApp(json.payment);
                          }
                          await fetchData();
                        } else {
                          showToast(json.error || 'Could not save entry');
                        }
                      } finally {
                        setIsSavingPay(false);
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold active:scale-95 transition disabled:opacity-60"
                    style={{ background: payEntryType === 'deduction' ? 'linear-gradient(135deg,#e11d48,#be123c)' : 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    {isSavingPay ? 'Saving…' : payEntryType === 'deduction' ? 'Save Deduction & Slip' : 'Save & Print Parchi'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Contractor / Cutting Master Passbook Modal */}
        {showPassbookModal && passbookContractor && (() => {
          const isMaster = String(passbookContractor.role || '').toLowerCase().includes('cutting');
          const pNameNorm = String(passbookContractor.name || '').trim().toUpperCase();
          const passbookLots = lots
            .filter((l) =>
              isMaster
                ? String(l.master || '').trim().toUpperCase() === pNameNorm
                : l.worker_id === passbookContractor.id ||
                  String(l.worker_name || '').trim().toUpperCase() === pNameNorm
            )
            .sort((a, b) => Number(b.lot_no) - Number(a.lot_no));
          const passbookPayments = payments.filter(
            (p) =>
              p.worker_id === passbookContractor.id ||
              String(p.worker_name || '').trim().toUpperCase() === pNameNorm
          );
          return (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-xl rounded-2xl border overflow-hidden bg-white max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between flex-shrink-0" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">
                    {isMaster ? 'Cutting Master Ledger' : 'Contractor Passbook'} — {passbookContractor.name}
                  </div>
                  <div className="text-xs mt-0.5 text-indigo-300">{passbookContractor.hindi_name}</div>
                </div>
                <button onClick={() => setShowPassbookModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="rounded-xl p-2.5 bg-slate-50 border" style={{ borderColor: '#e5e7eb' }}>
                    <div className="text-sm font-black text-indigo-600">
                      {isMaster
                        ? `${passbookContractor.total_given}`
                        : `${passbookContractor.total_given} / ${passbookContractor.total_received}`}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isMaster ? 'Total Cut Pcs' : 'Given / Recd'}
                    </div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-slate-50 border" style={{ borderColor: '#e5e7eb' }}>
                    <div className="text-sm font-black text-slate-900">
                      ₹{passbookContractor.gross_earned.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-slate-500">Total Earned</div>
                  </div>
                  <div className="rounded-xl p-2.5 bg-slate-50 border" style={{ borderColor: '#e5e7eb' }}>
                    <div className="text-sm font-black text-emerald-600">
                      ₹{passbookContractor.total_paid.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-slate-500">Total Paid</div>
                  </div>
                  <div className="rounded-xl p-2.5 border" style={{ borderColor: passbookContractor.pending_balance > 0 ? '#fde68a' : '#a7f3d0', background: passbookContractor.pending_balance > 0 ? '#fffbeb' : '#ecfdf5' }}>
                    <div className="text-sm font-black" style={{ color: passbookContractor.pending_balance > 0 ? '#b45309' : passbookContractor.pending_balance < 0 ? '#0284c7' : '#059669' }}>
                      ₹{Math.abs(passbookContractor.pending_balance).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-slate-600 font-semibold">
                      {passbookContractor.pending_balance < 0 ? 'Advance Paid' : 'Balance Due'}
                    </div>
                  </div>
                </div>
                <div className={`grid gap-2 ${canPay ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {canPay && (
                    <button
                      onClick={() => {
                        setShowPassbookModal(false);
                        setSelectedContractorForPay(passbookContractor);
                        setPayAmount(passbookContractor.pending_balance > 0 ? String(passbookContractor.pending_balance) : '');
                        setPayNotes('');
                        setShowPayModal(true);
                      }}
                      className="w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      {passbookContractor.pending_balance > 0
                        ? `Pay (Due: ₹${passbookContractor.pending_balance.toLocaleString('en-IN')})`
                        : `Pay ${passbookContractor.name}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const rawPhone = (passbookContractor.phone || '').replace(/\D/g, '');
                      const waPhone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
                      const ded = Number(passbookContractor.total_deductions ?? 0);
                      const paidOnly = Number(passbookContractor.total_cash_bank_paid ?? passbookContractor.total_paid);
                      const bal = Number(passbookContractor.pending_balance) || 0;
                      const todayStr = new Date().toISOString().slice(0, 10);
                      const lines = [
                        isMaster
                          ? `*CUTTING MASTER HISAB — ${passbookContractor.name}*`
                          : `*CONTRACTOR HISAB — ${passbookContractor.name}*`,
                        `Date: ${todayStr}`,
                        '',
                        isMaster
                          ? `Total Cut Pcs: ${passbookContractor.total_given} pcs`
                          : `Given: ${passbookContractor.total_given} pcs | Recd: ${passbookContractor.total_received} pcs | Pending: *${passbookContractor.total_pending_pcs} pcs*`,
                        `Total Earned: ₹${passbookContractor.gross_earned.toLocaleString('en-IN')}`,
                        `Total Paid: ₹${paidOnly.toLocaleString('en-IN')}`,
                        ded > 0 ? `Deductions (Panni/Tag/Label): ₹${ded.toLocaleString('en-IN')}` : '__SKIP__',
                        bal > 0
                          ? `*Balance Due: ₹${bal.toLocaleString('en-IN')}*`
                          : bal < 0
                          ? `*Advance Paid: ₹${Math.abs(bal).toLocaleString('en-IN')}*`
                          : `*Balance: ₹0 (Settled)*`,
                      ];
                      if (isMaster) {
                        if (passbookLots.length > 0) {
                          lines.push('', '*Lot-Wise Cutting:*');
                          passbookLots.slice(0, 15).forEach((l) => {
                            const g = getGiven(l);
                            const r = Number(l.cutting_rate) || 0;
                            lines.push(`• #${l.lot_no} ${l.code}: ${g} pcs × ₹${r} = ₹${(g * r).toLocaleString('en-IN')}`);
                          });
                        }
                      } else {
                        const pendingLotsList = passbookLots.filter((l) => getPending(l) > 0);
                        if (pendingLotsList.length > 0) {
                          lines.push('', '*Pending Lots:*');
                          pendingLotsList.slice(0, 15).forEach((l) => {
                            lines.push(`• #${l.lot_no} ${l.code}: ${getPending(l)} pcs pending (G:${getGiven(l)}, R:${getReceived(l)})`);
                          });
                        }
                      }
                      const msg = lines.filter((x) => x !== null && x !== undefined && x !== '__SKIP__').join('\n');
                      window.open(
                        waPhone
                          ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
                          : `https://wa.me/?text=${encodeURIComponent(msg)}`,
                        '_blank',
                        'noopener,noreferrer'
                      );
                    }}
                    className="w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Hisab on WhatsApp
                  </button>
                </div>

                {/* Lot-Wise Ledger */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Lot-Wise Ledger ({passbookLots.length} lots)
                  </div>
                  <div className="rounded-xl overflow-hidden border max-h-56 overflow-y-auto" style={{ borderColor: '#e5e7eb' }}>
                    {passbookLots.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">No lots recorded yet.</div>
                    ) : (
                      passbookLots.map((lot, i) => {
                        const given = getGiven(lot);
                        const p = getPending(lot);
                        const cutRate = Number(lot.cutting_rate) || 0;
                        const cutAmount = given * cutRate;
                        return (
                          <div key={i} className="flex items-center px-3 py-2.5 border-b text-xs gap-2" style={{ borderColor: '#f3f4f6' }}>
                            <span className="font-mono font-black text-[11px] px-2 py-0.5 rounded-lg bg-slate-900 text-white">#{lot.lot_no}</span>
                            <div className="min-w-0 mr-auto">
                              <div className="font-mono font-bold text-slate-700 truncate">
                                {lot.code} <span className="text-[10px] font-normal text-slate-400">· {lot.date}</span>
                              </div>
                              {isMaster ? (
                                <div className="text-[11px] text-slate-500">
                                  Cut: <b className="text-slate-800">{given} pcs</b> × ₹{cutRate}/pc
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-500">
                                  G: {given} · R: {getReceived(lot)} · P: <b className="text-amber-600">{p}</b>
                                </div>
                              )}
                            </div>
                            <span className="font-black text-emerald-600 whitespace-nowrap">
                              ₹{(isMaster ? cutAmount : Number(lot.wage_earned) || 0).toLocaleString('en-IN')}
                            </span>
                            {!isMaster && !isContractor && canEdit && p > 0 && (
                              <button
                                onClick={() => { setShowPassbookModal(false); openReceiveModal(lot); }}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold text-white"
                                style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}
                              >
                                + Receive
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Payments & Deductions History */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Payments &amp; Deductions ({passbookPayments.length})
                  </div>
                  <div className="rounded-xl overflow-hidden border max-h-40 overflow-y-auto" style={{ borderColor: '#e5e7eb' }}>
                    {passbookPayments.length === 0 ? (
                      <div className="p-3 text-center text-xs text-slate-400">No payments recorded yet.</div>
                    ) : (
                      passbookPayments.map((pay, i) => {
                        const isDed = pay.entry_type === 'deduction' || String(pay.mode || '').toLowerCase() === 'deduction';
                        return (
                          <div key={pay.id || i} className="flex items-center px-3 py-2 border-b text-xs gap-2" style={{ borderColor: '#f3f4f6' }}>
                            <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${isDed ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                              {pay.id}
                            </span>
                            <div className="min-w-0 mr-auto">
                              <div className="text-[11px] font-semibold text-slate-700 truncate">{pay.notes || pay.mode}</div>
                              <div className="text-[10px] text-slate-400">{pay.date} · {pay.mode}</div>
                            </div>
                            <span className={`font-black whitespace-nowrap ${isDed ? 'text-rose-600' : 'text-emerald-600'}`}>
                              -₹{Number(pay.amount).toLocaleString('en-IN')}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          );
        })()}

        {/* Issue New Manual Lot Modal */}
        {showAddLotModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-lg rounded-2xl border overflow-hidden bg-white shadow-2xl max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between flex-shrink-0" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Issue New Job-Work Lot</div>
                  <div className="text-[11px] text-indigo-300">Fast manual entry — auto-tracks Given vs Received</div>
                </div>
                <button onClick={() => setShowAddLotModal(false)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form onSubmit={handleAddManualLot} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Lot #</label>
                    <input
                      type="number"
                      required
                      value={newLotNo}
                      onChange={(e) => setNewLotNo(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Issue Date</label>
                    <input
                      type="date"
                      required
                      value={newLotDate}
                      onChange={(e) => setNewLotDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Job-Work Contractor</label>
                    <select
                      value={newLotContractorId}
                      onChange={(e) => setNewLotContractorId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <option value="__CUT_ONLY__">— Cut Only (Not Assigned to Job-Worker Yet) —</option>
                      {contractors.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.hindi_name})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Quick Design Presets */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Design / Style</label>
                  {DESIGN_PRESETS.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {DESIGN_PRESETS.map((p) => (
                        <button
                          type="button"
                          key={p.code}
                          onClick={() => {
                            setNewLotCode(p.code);
                            setNewLotRate(String(p.rate));
                            setNewLotSize(p.size);
                            if (p.default_fabric_id) setNewLotFabricId(p.default_fabric_id);
                          }}
                          className="text-[10px] font-bold px-2.5 py-1 rounded-lg border transition"
                          style={{
                            background: newLotCode === p.code ? '#eef2ff' : '#f8fafc',
                            borderColor: newLotCode === p.code ? '#6366f1' : '#e5e7eb',
                            color: newLotCode === p.code ? '#4f46e5' : '#475569',
                          }}
                        >
                          {p.code} (₹{p.rate})
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    required
                    value={newLotCode}
                    onChange={(e) => setNewLotCode(e.target.value)}
                    placeholder="Enter design code / style name"
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Given Pcs</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newLotGiven}
                      onChange={(e) => setNewLotGiven(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-black rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={newLotRate}
                      onChange={(e) => setNewLotRate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-bold rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Size</label>
                    <input value={newLotSize} onChange={(e) => setNewLotSize(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Colour</label>
                    <input value={newLotColour} onChange={(e) => setNewLotColour(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Unit</label>
                    <select value={newLotFactory} onChange={(e) => setNewLotFactory(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                      <option value="UNIT-A">UNIT-A</option>
                      <option value="UNIT-B">UNIT-B</option>
                      <option value="UNIT-C">UNIT-C</option>
                    </select>
                  </div>
                </div>

                {/* Fabric Selection & Meters Used (Required for Cutting) */}
                {(() => {
                  const availableFabrics = fabrics.filter((f) => (Number(f.remaining_mtr) || 0) > 0);
                  const chosenFab = availableFabrics.find((f) => f.id === newLotFabricId);
                  const reqMtr = Number(newLotFabricMtr) || 0;
                  const isLackOfStock =
                    availableFabrics.length === 0 ||
                    !chosenFab ||
                    chosenFab.remaining_mtr <= 0 ||
                    reqMtr > chosenFab.remaining_mtr;

                  return (
                    <div className="space-y-2.5">
                      {availableFabrics.length === 0 ? (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2 text-xs text-rose-700">
                          <span className="font-bold">Lack of Fabric: No fabric in stock to cut!</span>
                          <button
                            type="button"
                            onClick={() => { setShowAddLotModal(false); setShowFabricModal(true); }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px] whitespace-nowrap"
                          >
                            + Purchase Fabric
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-3 gap-3 p-3 rounded-xl border" style={{ background: isLackOfStock && reqMtr > 0 ? '#fef2f2' : '#f0fdf4', borderColor: isLackOfStock && reqMtr > 0 ? '#fecaca' : '#a7f3d0' }}>
                            <div className="col-span-2">
                              <label className="text-[11px] font-bold text-slate-800 mb-1 block">Fabric 1 (Primary)</label>
                              <select
                                value={newLotFabricId}
                                onChange={(e) => setNewLotFabricId(e.target.value)}
                                className="w-full px-3 py-2 text-xs rounded-xl border bg-white font-semibold"
                                style={{ borderColor: '#cbd5e1' }}
                              >
                                <option value="">-- Select Fabric Roll --</option>
                                {availableFabrics.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.fabric_name} ({f.remaining_mtr.toLocaleString('en-IN')} {f.unit || 'mtr'} · ₹{f.rate_per_mtr}/{f.unit || 'mtr'})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-slate-800 mb-1 block">Qty 1 ({chosenFab?.unit || 'mtr'})</label>
                              <input
                                type="number"
                                min={1}
                                required
                                value={newLotFabricMtr}
                                onChange={(e) => setNewLotFabricMtr(e.target.value)}
                                placeholder="e.g. 150"
                                className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white"
                                style={{ borderColor: '#cbd5e1' }}
                              />
                            </div>
                            {chosenFab && chosenFab.remaining_mtr <= 0 && (
                              <div className="col-span-3 text-[11px] font-bold text-rose-600">
                                Lack of fabric stock: &ldquo;{chosenFab.fabric_name}&rdquo; has 0 {chosenFab.unit || 'mtr'} left!
                              </div>
                            )}
                            {chosenFab && chosenFab.remaining_mtr > 0 && reqMtr > chosenFab.remaining_mtr && (
                              <div className="col-span-3 text-[11px] font-bold text-rose-600">
                                Lack of fabric stock: Only {chosenFab.remaining_mtr.toLocaleString('en-IN')} {chosenFab.unit || 'mtr'} left, cannot cut {reqMtr.toLocaleString('en-IN')} {chosenFab.unit || 'mtr'}!
                              </div>
                            )}
                          </div>

                          {/* Optional Fabric 2 */}
                          {(() => {
                            const chosenFab2 = fabrics.find((f) => f.id === newLotFabric2Id);
                            const reqMtr2 = Number(newLotFabric2Mtr) || 0;
                            return (
                              <div className="grid grid-cols-3 gap-3 p-3 rounded-xl border bg-sky-50/60" style={{ borderColor: '#bae6fd' }}>
                                <div className="col-span-2">
                                  <label className="text-[11px] font-bold text-slate-800 mb-1 block">Fabric 2 (Optional — Second Fabric)</label>
                                  <select
                                    value={newLotFabric2Id}
                                    onChange={(e) => setNewLotFabric2Id(e.target.value)}
                                    className="w-full px-3 py-2 text-xs rounded-xl border bg-white font-semibold"
                                    style={{ borderColor: '#cbd5e1' }}
                                  >
                                    <option value="">-- None (Only 1 Fabric) --</option>
                                    {availableFabrics.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.fabric_name} ({f.remaining_mtr.toLocaleString('en-IN')} {f.unit || 'mtr'} · ₹{f.rate_per_mtr}/{f.unit || 'mtr'})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate-800 mb-1 block">Qty 2 ({chosenFab2?.unit || 'mtr'})</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    disabled={!newLotFabric2Id}
                                    value={newLotFabric2Mtr}
                                    onChange={(e) => setNewLotFabric2Mtr(e.target.value)}
                                    placeholder="e.g. 50"
                                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white disabled:opacity-50"
                                    style={{ borderColor: '#cbd5e1' }}
                                  />
                                </div>
                                {chosenFab2 && reqMtr2 > chosenFab2.remaining_mtr && (
                                  <div className="col-span-3 text-[11px] font-bold text-rose-600">
                                    Fabric 2 exceeds stock ({chosenFab2.remaining_mtr} {chosenFab2.unit || 'mtr'} left)!
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          {extraLotFabrics.map((ef, idx) => {
                            const chosenEf = fabrics.find((f) => f.id === ef.fabric_id);
                            const reqEf = Number(ef.mtr) || 0;
                            return (
                              <div key={idx} className="grid grid-cols-3 gap-2 pt-2 border-t border-indigo-200/70">
                                <div className="col-span-2">
                                  <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-bold text-indigo-800">Fabric / Set {idx + 3}</label>
                                    <button
                                      type="button"
                                      onClick={() => setExtraLotFabrics((prev) => prev.filter((_, i) => i !== idx))}
                                      className="text-[10px] font-bold text-rose-600 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                  <select
                                    value={ef.fabric_id}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setExtraLotFabrics((prev) => prev.map((row, i) => (i === idx ? { ...row, fabric_id: val } : row)));
                                    }}
                                    className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                                    style={{ borderColor: '#c7d2fe' }}
                                  >
                                    <option value="">— Select Fabric / Set —</option>
                                    {fabrics.filter((f) => f.remaining_mtr > 0).map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.fabric_name} ({f.remaining_mtr} {f.unit || 'mtr'} left · ₹{f.rate_per_mtr}/{f.unit || 'mtr'})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-indigo-800 mb-1 block">Consume ({chosenEf?.unit || 'mtr'})</label>
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={ef.mtr}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setExtraLotFabrics((prev) => prev.map((row, i) => (i === idx ? { ...row, mtr: val } : row)));
                                    }}
                                    placeholder="e.g. 50"
                                    className="w-full px-2.5 py-2 text-xs font-black rounded-xl border bg-white"
                                    style={{ borderColor: chosenEf && reqEf > chosenEf.remaining_mtr ? '#ef4444' : '#c7d2fe' }}
                                  />
                                </div>
                                {chosenEf && reqEf > chosenEf.remaining_mtr && (
                                  <div className="col-span-3 text-[11px] font-bold text-rose-600">
                                    Fabric {idx + 3} exceeds stock ({chosenEf.remaining_mtr} {chosenEf.unit || 'mtr'} left)!
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setExtraLotFabrics((prev) => [...prev, { fabric_id: '', mtr: '' }])}
                            className="w-full py-1.5 px-3 rounded-xl border border-dashed border-indigo-300 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100/60 transition"
                          >
                            + Add Another Fabric / Set (3rd, 4th…)
                          </button>
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* Cutting Master, Cutting Rate & Retail Price */}
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl border bg-amber-50/50" style={{ borderColor: '#fde68a' }}>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">Cutting Master</label>
                      <button
                        type="button"
                        onClick={() => setUseCustomMaster((v) => !v)}
                        className="text-[10px] font-bold text-indigo-600 hover:underline"
                      >
                        {useCustomMaster ? 'List' : '+ Custom'}
                      </button>
                    </div>
                    {useCustomMaster ? (
                      <input
                        value={newLotMaster}
                        onChange={(e) => setNewLotMaster(e.target.value)}
                        placeholder="Master name"
                        className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                        style={{ borderColor: '#cbd5e1' }}
                      />
                    ) : (
                      <select
                        value={newLotMaster}
                        onChange={(e) => setNewLotMaster(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                        style={{ borderColor: '#cbd5e1' }}
                      >
                        <option value="MAIN">MAIN</option>
                        {contractors.filter((c) => (c.role || '').toLowerCase().includes('cutting')).length > 0 && (
                          <optgroup label="Cutting Masters">
                            {contractors
                              .filter((c) => (c.role || '').toLowerCase().includes('cutting'))
                              .map((c) => (
                                <option key={c.id} value={c.name}>{c.name}</option>
                              ))}
                          </optgroup>
                        )}
                        {contractors.filter((c) => !(c.role || '').toLowerCase().includes('cutting')).length > 0 && (
                          <optgroup label="All Contractors / Staff">
                            {contractors
                              .filter((c) => !(c.role || '').toLowerCase().includes('cutting'))
                              .map((c) => (
                                <option key={c.id} value={c.name}>{c.name} ({c.role || 'Contractor'})</option>
                              ))}
                          </optgroup>
                        )}
                      </select>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 mb-1 block">Master Rate (₹/pc)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={newLotCuttingRate}
                      onChange={(e) => setNewLotCuttingRate(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                      style={{ borderColor: '#cbd5e1' }}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 mb-1 block">Retail Price / MRP (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={newLotRetailPrice}
                      onChange={(e) => setNewLotRetailPrice(e.target.value)}
                      placeholder="e.g. 499"
                      className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                      style={{ borderColor: '#cbd5e1' }}
                    />
                  </div>
                </div>

                {/* Via Printer / Embroidery (Optional, e.g. Munna) */}
                <div className="p-3 rounded-xl border bg-purple-50/50 space-y-2" style={{ borderColor: '#e9d5ff' }}>
                  <div className="text-xs font-bold text-purple-900">Via Printer / Embroidery (Optional — e.g. Munna)</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Printer / Process</label>
                      <input
                        list="process-vendor-list"
                        value={newLotPrinterName}
                        onChange={(e) => setNewLotPrinterName(e.target.value)}
                        placeholder="e.g. Munna"
                        className="w-full px-2.5 py-2 text-xs rounded-xl border bg-white"
                        style={{ borderColor: '#cbd5e1' }}
                      />
                      <datalist id="process-vendor-list">
                        {contractors
                          .filter((c) => !['stitching', 'job-work contractor'].includes((c.role || '').toLowerCase()))
                          .map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name} ({c.role})
                            </option>
                          ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Print/Emb. (₹/pc)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={newLotProcessRate}
                        onChange={(e) => setNewLotProcessRate(e.target.value)}
                        placeholder="0"
                        className="w-full px-2.5 py-2 text-xs font-bold rounded-xl border bg-white"
                        style={{ borderColor: '#cbd5e1' }}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 mb-1 block">Stage</label>
                      <select
                        value={newLotPrinterStatus}
                        onChange={(e) => setNewLotPrinterStatus(e.target.value as 'at_printer' | 'sent_to_contractor')}
                        disabled={!newLotPrinterName.trim()}
                        className="w-full px-2 py-2 text-xs font-semibold rounded-xl border bg-white disabled:opacity-50"
                        style={{ borderColor: '#cbd5e1' }}
                      >
                        <option value="at_printer">At Printer</option>
                        <option value="sent_to_contractor">With Contractor</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Live Per-Pc Cost Price & Auto Barcode Summary */}
                {(() => {
                  const pcs = Math.max(1, Number(newLotGiven) || 0);
                  const fab1 = fabrics.find((f) => f.id === newLotFabricId);
                  const fab2 = fabrics.find((f) => f.id === newLotFabric2Id);
                  const extraFabCost = extraLotFabrics.reduce((sum, ef) => {
                    const f = fabrics.find((x) => x.id === ef.fabric_id);
                    return sum + (Number(ef.mtr) || 0) * (Number(f?.rate_per_mtr) || 0);
                  }, 0);
                  const fabCostTotal =
                    (Number(newLotFabricMtr) || 0) * (Number(fab1?.rate_per_mtr) || 0) +
                    (Number(newLotFabric2Mtr) || 0) * (Number(fab2?.rate_per_mtr) || 0) +
                    extraFabCost;
                  const fabPerPc = Number(newLotGiven) > 0 ? fabCostTotal / pcs : 0;
                  const cutPerPc = Number(newLotCuttingRate) || 0;
                  const procPerPc = Number(newLotProcessRate) || 0;
                  const stitchPerPc = Number(newLotRate) || 0;
                  const totalCostPerPc = fabPerPc + cutPerPc + procPerPc + stitchPerPc;
                  const cleanCode = (newLotCode.trim() || 'LOT').replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase() || 'LOT';
                  return (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>Fabric: <b className="text-emerald-700">₹{fabPerPc.toFixed(2)}</b></span>
                        <span>Master: <b className="text-amber-700">₹{cutPerPc.toFixed(2)}</b></span>
                        <span>Print/Emb: <b className="text-purple-700">₹{procPerPc.toFixed(2)}</b></span>
                        <span>Contractor: <b className="text-indigo-700">₹{stitchPerPc.toFixed(2)}</b></span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-200">
                        <span>Total Cost Price / Pc: <b className="text-slate-900">₹{totalCostPerPc.toFixed(2)}</b></span>
                        <span>Auto Barcode: <b className="font-mono text-indigo-800">LS-{newLotNo || '101'}-{cleanCode}</b></span>
                      </div>
                    </div>
                  );
                })()}

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs cursor-pointer">
                  <span className="font-semibold text-emerald-900">Auto-send Lot Issue Slip on WhatsApp</span>
                  <input
                    type="checkbox"
                    checked={autoSendIssueWhatsApp}
                    onChange={(e) => setAutoSendIssueWhatsApp(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
                {newLotPrinterName.trim() && (
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs cursor-pointer">
                    <span className="font-semibold text-purple-900">
                      Also send Process Slip to Printer / Embroidery ({newLotPrinterName.trim()})
                    </span>
                    <input
                      type="checkbox"
                      checked={autoSendPrinterWhatsApp}
                      onChange={(e) => setAutoSendPrinterWhatsApp(e.target.checked)}
                      className="w-4 h-4 accent-purple-600"
                    />
                  </label>
                )}

                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowAddLotModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>
                    Cancel
                  </button>
                  <button type="button" onClick={handleAddManualLot} disabled={isSavingLot} className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    {isSavingLot ? 'Issuing…' : 'Issue Job-Work Lot'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Printable Garment Hang-Tag / MRP Label Modal */}
        {(tagData || barcodeModalLot) && tagData && (
          <div className="fixed inset-0 z-[240] flex items-center justify-center p-3 sm:p-4" style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}>
            <style jsx global>{`
              @media print {
                body * { visibility: hidden !important; }
                #garment-hangtag-sheet, #garment-hangtag-sheet * { visibility: visible !important; }
                #garment-hangtag-sheet {
                  position: fixed !important;
                  left: 50% !important;
                  top: 12px !important;
                  transform: translateX(-50%) !important;
                  width: 300px !important;
                  background: #ffffff !important;
                  box-shadow: none !important;
                }
              }
            `}</style>
            <div className="w-full max-w-2xl rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-3.5 border-b flex items-center justify-between print:hidden" style={{ background: '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">Garment Hang-Tag &amp; MRP Label</div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Printer className="w-3.5 h-3.5 inline mr-1" /> Print Tag
                  </button>
                  <button onClick={() => { setTagData(null); setBarcodeModalLot(null); }}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
                </div>
              </div>

              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[82vh] overflow-y-auto items-start">
                {/* Left: Editable Tag Fields */}
                <div className="space-y-2.5 text-xs print:hidden">
                  <div className="font-bold text-slate-800 text-xs uppercase tracking-wider">Customize Tag Details</div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">MRP (₹ incl. taxes)</label>
                    <input value={tagData.mrp} onChange={(e) => setTagData({ ...tagData, mrp: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border font-black text-emerald-700" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Desc</label>
                      <input value={tagData.desc} onChange={(e) => setTagData({ ...tagData, desc: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Net Qty</label>
                      <input value={tagData.netQty} onChange={(e) => setTagData({ ...tagData, netQty: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Size</label>
                      <input value={tagData.sizeDetail} onChange={(e) => setTagData({ ...tagData, sizeDetail: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Mfd. Date</label>
                      <input value={tagData.mfdDate} onChange={(e) => setTagData({ ...tagData, mfdDate: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Colour</label>
                      <input value={tagData.colour} onChange={(e) => setTagData({ ...tagData, colour: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Style</label>
                      <input value={tagData.style} onChange={(e) => setTagData({ ...tagData, style: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border font-mono" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Fabric / Material</label>
                      <input value={tagData.material} onChange={(e) => setTagData({ ...tagData, material: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Barcode Number</label>
                    <input value={tagData.barcode} onChange={(e) => setTagData({ ...tagData, barcode: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border font-mono font-bold" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Marketed By</label>
                    <input value={tagData.marketedBy} onChange={(e) => setTagData({ ...tagData, marketedBy: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Country of Origin</label>
                      <input value={tagData.origin} onChange={(e) => setTagData({ ...tagData, origin: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">Complaints Email</label>
                      <input value={tagData.complaintEmail} onChange={(e) => setTagData({ ...tagData, complaintEmail: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border" />
                    </div>
                  </div>
                </div>

                {/* Right: Live Printable Hang-Tag Preview */}
                <div className="flex justify-center">
                  <div id="garment-hangtag-sheet" className="w-[270px] rounded-2xl border-2 border-slate-800 overflow-hidden bg-white text-slate-900 shadow-lg">
                    {/* Top Blue Band with Punch Hole */}
                    <div className="bg-sky-400 px-4 py-3 flex items-center justify-center">
                      <div className="w-4 h-4 rounded-full bg-white border border-slate-400" />
                    </div>

                    <div className="p-2.5 space-y-2 text-[10px]">
                      {/* Desc / Net Qty / Size Table */}
                      <table className="w-full border-collapse border border-slate-700 text-center">
                        <thead>
                          <tr className="bg-slate-50 font-bold">
                            <th className="border border-slate-700 py-1 px-1">Desc</th>
                            <th className="border border-slate-700 py-1 px-1">Net Qty</th>
                            <th className="border border-slate-700 py-1 px-1">Size</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="font-semibold">
                            <td className="border border-slate-700 py-1 px-1">{tagData.desc}</td>
                            <td className="border border-slate-700 py-1 px-1">{tagData.netQty}</td>
                            <td className="border border-slate-700 py-1 px-1">{tagData.sizeDetail}</td>
                          </tr>
                        </tbody>
                      </table>

                      {/* Mfd / Style / Material */}
                      <table className="w-full border-collapse border border-slate-700 text-[10px]">
                        <tbody>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold w-1/3">Mfd. Date</td>
                            <td className="border border-slate-700 px-1.5 py-1 font-semibold">{tagData.mfdDate}</td>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold text-center">{tagData.colour}</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">Style</td>
                            <td colSpan={2} className="border border-slate-700 px-1.5 py-1 font-mono font-bold">{tagData.style}</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">Material</td>
                            <td colSpan={2} className="border border-slate-700 px-1.5 py-1 font-semibold">{tagData.material}</td>
                          </tr>
                        </tbody>
                      </table>

                      {/* Barcode */}
                      <div className="text-center py-1">
                        <svg width="210" height="44" viewBox="0 0 210 44" className="mx-auto">
                          {Array.from(tagData.barcode.padEnd(14, '0').slice(0, 14)).map((ch, idx) => {
                            const code = ch.charCodeAt(0);
                            const w1 = (code % 3) + 1.5;
                            const w2 = ((code >> 2) % 2) + 1;
                            const x = 8 + idx * 14;
                            return (
                              <g key={idx}>
                                <rect x={x} y={2} width={w1} height={38} fill="#0f172a" />
                                <rect x={x + w1 + 2} y={2} width={w2} height={38} fill="#0f172a" />
                              </g>
                            );
                          })}
                        </svg>
                        <div className="font-mono text-[11px] font-black tracking-widest">{tagData.barcode}</div>
                      </div>

                      {/* Marketed By / Origin / Complaints */}
                      <table className="w-full border-collapse border border-slate-700 text-[9.5px]">
                        <tbody>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold w-1/3">Imported &amp; Marketed By</td>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">{tagData.marketedBy}</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">Country of Origin</td>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">{tagData.origin}</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 px-1.5 py-1 font-bold">Consumer Complaints</td>
                            <td className="border border-slate-700 px-1.5 py-1 font-semibold break-all">{tagData.complaintEmail}</td>
                          </tr>
                        </tbody>
                      </table>

                      {/* MRP + Retain for Return */}
                      <div className="text-center pt-1 space-y-1">
                        <div className="text-[10px] font-bold">MRP (incl. of all taxes)</div>
                        <div className="text-2xl font-black tracking-tight">₹{tagData.mrp}</div>
                        <div className="bg-slate-900 text-white text-[9px] font-black tracking-widest py-1 rounded">
                          RETAIN FOR RETURN
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Receiving Receipt Proof Modal */}
        {printReceiveReceipt && (
          <div className="fixed inset-0 z-[225] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <style jsx global>{`
              @media print {
                body * { visibility: hidden !important; }
                #print-receive-sheet, #print-receive-sheet * { visibility: visible !important; }
                #print-receive-sheet {
                  position: fixed !important;
                  left: 50% !important;
                  top: 24px !important;
                  transform: translateX(-50%) !important;
                  width: 420px !important;
                  max-width: 94vw !important;
                  background: #ffffff !important;
                  box-shadow: none !important;
                  border: 1px solid #cbd5e1 !important;
                }
              }
            `}</style>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 print:hidden" style={{ background: '#0a0e1a' }}>
                <div className="text-xs sm:text-sm font-bold text-white">Receiving Receipt — {printReceiveReceipt.id}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => sendReceiveWhatsApp(printReceiveReceipt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Send className="w-3 h-3" /> WhatsApp
                  </button>
                  <button
                    onClick={() => downloadReceivePdf(printReceiveReceipt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                  >
                    <Download className="w-3 h-3" /> PDF
                  </button>
                  <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-900 bg-white hover:bg-slate-100">
                    <Printer className="w-3 h-3" /> Print
                  </button>
                  <button onClick={() => setPrintReceiveReceipt(null)} className="text-slate-400 hover:text-white ml-1"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <div id="print-receive-sheet" className="p-6 space-y-5 text-slate-900 bg-white">
                <div className="text-center border-b pb-3" style={{ borderColor: '#e5e7eb' }}>
                  <div className="text-xs font-bold uppercase tracking-widest text-emerald-600">Job-Work Goods Receipt</div>
                  <div className="text-lg font-black mt-0.5">RECEIVING SLIP</div>
                  <div className="text-[11px] text-slate-500">Receipt No: <b className="font-mono">{printReceiveReceipt.id}</b> · Date: <b>{printReceiveReceipt.date}</b></div>
                </div>
                <div className="rounded-xl p-4 bg-slate-50 border space-y-2 text-xs" style={{ borderColor: '#e5e7eb' }}>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fabricator / Contractor:</span>
                    <span className="font-black text-slate-900">{printReceiveReceipt.worker_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Lot # / Design:</span>
                    <span className="font-bold text-indigo-600">#{printReceiveReceipt.lot_no} ({printReceiveReceipt.code})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Good Received:</span>
                    <span className="font-black text-emerald-600">{printReceiveReceipt.good_recd} pcs</span>
                  </div>
                  {(printReceiveReceipt.rejection > 0 || printReceiveReceipt.shortage > 0) && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Rejection / Shortage:</span>
                      <span className="font-bold text-rose-600">{printReceiveReceipt.rejection} Rej / {printReceiveReceipt.shortage} Short</span>
                    </div>
                  )}
                  {printReceiveReceipt.notes && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Notes:</span>
                      <span className="font-semibold text-slate-700">{printReceiveReceipt.notes}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t" style={{ borderColor: '#e2e8f0' }}>
                    <span className="font-bold text-slate-700">Remaining Pending:</span>
                    <span className="text-base font-black text-amber-600">{printReceiveReceipt.remaining_pending} pcs</span>
                  </div>
                </div>
                <div className="flex justify-between pt-8 text-[11px] text-slate-500">
                  <div className="border-t pt-1 px-4" style={{ borderColor: '#cbd5e1' }}>Fabricator Signature</div>
                  <div className="border-t pt-1 px-4" style={{ borderColor: '#cbd5e1' }}>Warehouse Receiver</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Payment Parchi Print Modal */}
        {printParchi && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <style jsx global>{`
              @media print {
                body * { visibility: hidden !important; }
                #print-parchi-sheet, #print-parchi-sheet * { visibility: visible !important; }
                #print-parchi-sheet {
                  position: fixed !important;
                  left: 50% !important;
                  top: 24px !important;
                  transform: translateX(-50%) !important;
                  width: 420px !important;
                  max-width: 94vw !important;
                  background: #ffffff !important;
                  box-shadow: none !important;
                  border: 1px solid #cbd5e1 !important;
                }
              }
            `}</style>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 print:hidden" style={{ background: '#0a0e1a' }}>
                <div className="text-xs sm:text-sm font-bold text-white">Parchi — {printParchi.id}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => sendParchiWhatsApp(printParchi)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Send className="w-3 h-3" /> WhatsApp
                  </button>
                  <button
                    onClick={() => downloadParchiPdf(printParchi)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                  >
                    <Download className="w-3 h-3" /> PDF
                  </button>
                  <button onClick={() => window.print()} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-900 bg-white hover:bg-slate-100">
                    <Printer className="w-3 h-3" /> Print
                  </button>
                  <button onClick={() => setPrintParchi(null)} className="text-slate-400 hover:text-white ml-1"><X className="w-4 h-4" /></button>
                </div>
              </div>
              <div id="print-parchi-sheet" className="p-6 space-y-5 text-slate-900 bg-white">
                {(() => {
                  const isDed = printParchi.entry_type === 'deduction' || String(printParchi.mode || '').toLowerCase() === 'deduction';
                  const di = printParchi.deduction_items;
                  return (
                    <>
                      <div className="text-center border-b pb-3" style={{ borderColor: '#e5e7eb' }}>
                        <div className={`text-xs font-bold uppercase tracking-widest ${isDed ? 'text-rose-600' : 'text-indigo-600'}`}>
                          {isDed ? 'Job-Work Deduction Voucher' : 'Job-Work Payment Voucher'}
                        </div>
                        <div className="text-lg font-black mt-0.5">{isDed ? 'DEDUCTION / KATAUTI SLIP' : 'PAYMENT PARCHI'}</div>
                        <div className="text-[11px] text-slate-500">Parchi No: <b className="font-mono">{printParchi.id}</b> · Date: <b>{printParchi.date}</b></div>
                      </div>
                      <div className="rounded-xl p-4 bg-slate-50 border space-y-2 text-xs" style={{ borderColor: '#e5e7eb' }}>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{isDed ? 'Deducted From:' : 'Paid To (Contractor):'}</span>
                          <span className="font-black text-slate-900">{printParchi.worker_name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Type / Mode:</span>
                          <span className={`font-bold ${isDed ? 'text-rose-600' : 'text-indigo-600'}`}>{printParchi.mode}</span>
                        </div>
                        {isDed && di && (
                          <div className="pt-1.5 pb-1 border-y space-y-1 text-[11px]" style={{ borderColor: '#e2e8f0' }}>
                            {di.panni > 0 && <div className="flex justify-between"><span className="text-slate-500">Panni:</span><span className="font-bold">₹{di.panni.toLocaleString('en-IN')}</span></div>}
                            {di.tag > 0 && <div className="flex justify-between"><span className="text-slate-500">Tag:</span><span className="font-bold">₹{di.tag.toLocaleString('en-IN')}</span></div>}
                            {di.label > 0 && <div className="flex justify-between"><span className="text-slate-500">Label:</span><span className="font-bold">₹{di.label.toLocaleString('en-IN')}</span></div>}
                            {di.other > 0 && <div className="flex justify-between"><span className="text-slate-500">Other:</span><span className="font-bold">₹{di.other.toLocaleString('en-IN')}</span></div>}
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-slate-500">Particulars / Notes:</span>
                          <span className="font-semibold text-slate-700 text-right max-w-[60%]">{printParchi.notes || (isDed ? 'Panni / Tag / Label Deduction' : 'Job-Work Payment')}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t" style={{ borderColor: '#e2e8f0' }}>
                          <span className="font-bold text-slate-700">{isDed ? 'Total Deduction:' : 'Amount Paid:'}</span>
                          <span className={`text-xl font-black ${isDed ? 'text-rose-600' : 'text-emerald-600'}`}>₹{Number(printParchi.amount).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </>
                  );
                })()}
                <div className="flex justify-between pt-8 text-[11px] text-slate-500">
                  <div className="border-t pt-1 px-4" style={{ borderColor: '#cbd5e1' }}>Contractor Signature</div>
                  <div className="border-t pt-1 px-4" style={{ borderColor: '#cbd5e1' }}>Authorized Signatory</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit Product Master Modal */}
        {showProductModal && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-lg rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">{editingProduct ? `Edit ${editingProduct.code}` : 'Add New Product'}</div>
                  <div className="text-[11px] text-indigo-300">Auto-syncs rates & styles to Issue New Lot</div>
                </div>
                <button onClick={() => setShowProductModal(false)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <div className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl bg-slate-100 border overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ borderColor: '#e5e7eb' }}>
                    {prodImage ? (
                      <img src={prodImage} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <Shirt className="w-8 h-8 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input type="file" ref={prodImageInputRef} onChange={handleProdImageUpload} accept="image/*" className="hidden" />
                    <button type="button" onClick={() => prodImageInputRef.current?.click()} className="text-xs font-bold px-3 py-1.5 rounded-xl border text-indigo-600 hover:bg-indigo-50" style={{ borderColor: '#c7d2fe' }}>
                      <Upload className="w-3 h-3 inline mr-1" /> Upload Photo
                    </button>
                    <input value={prodImage} onChange={(e) => setProdImage(e.target.value)} placeholder="Or paste image URL…" className="w-full px-3 py-1.5 text-[11px] rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Design Code</label>
                    <input value={prodCode} onChange={(e) => setProdCode(e.target.value)} placeholder="e.g. 34 AOBF HOODIE" className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Product Name</label>
                    <input value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="Gents Heavy Hoodie" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Category</label>
                    <select value={prodCategory} onChange={(e) => setProdCategory(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                      <option value="Gents">Gents</option>
                      <option value="Ladies">Ladies</option>
                      <option value="Kids">Kids</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Fabric / GSM</label>
                    <input value={prodGsm} onChange={(e) => setProdGsm(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Sizes</label>
                    <input value={prodSizes} onChange={(e) => setProdSizes(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Job-Work Rate (₹/pc)</label>
                    <input type="number" value={prodJobRate} onChange={(e) => setProdJobRate(e.target.value)} className="w-full px-3 py-2 text-sm font-bold rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Wholesale Rate (₹/pc)</label>
                    <input type="number" value={prodWholesaleRate} onChange={(e) => setProdWholesaleRate(e.target.value)} className="w-full px-3 py-2 text-sm font-bold rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Default Fabric (Optional)</label>
                    <button type="button" onClick={() => setShowFabricModal(true)} className="text-[11px] font-bold text-emerald-600 hover:underline">
                      + Create New Fabric
                    </button>
                  </div>
                  <select value={prodDefaultFabricId} onChange={(e) => setProdDefaultFabricId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                    <option value="">-- Select Fabric --</option>
                    {fabrics.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.fabric_name} ({f.remaining_mtr.toLocaleString('en-IN')} mtr left)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes / Description</label>
                  <input value={prodNotes} onChange={(e) => setProdNotes(e.target.value)} placeholder="Fabric details, packing notes…" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>

                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowProductModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button type="button" onClick={handleSaveProduct} disabled={isSavingProduct} className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold active:scale-95 transition disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    {isSavingProduct ? 'Saving…' : editingProduct ? 'Save Changes' : 'Add Product'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add Contractor Modal */}
        {showAddContractorModal && (
          <div className="fixed inset-0 z-[210] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">Add Contractor / Process Vendor</div>
                <button onClick={() => setShowAddContractorModal(false)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <div className="p-5 space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Department / Work Type</label>
                  <select
                    value={newContractorRole}
                    onChange={(e) => setNewContractorRole(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <option value="Stitching">Stitching Contractor</option>
                    <option value="Cutting Master">Cutting Master</option>
                    <option value="Printer">Printer (e.g. Munna)</option>
                    <option value="Embroidery">Embroidery</option>
                    <option value="Smocking">Smocking</option>
                    <option value="Button">Button / Kaj</option>
                    <option value="Washing">Washing</option>
                    <option value="Press">Press / Ironing</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Person / Unit Name</label>
                  <input value={newContractorName} onChange={(e) => setNewContractorName(e.target.value)} placeholder="e.g. Munna / Verma Job Works" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Tailors Count</label>
                    <input type="number" value={newContractorTailors} onChange={(e) => setNewContractorTailors(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Location / Area</label>
                    <input value={newContractorLocation} onChange={(e) => setNewContractorLocation(e.target.value)} placeholder="Madhopuri" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Phone Number</label>
                  <input value={newContractorPhone} onChange={(e) => setNewContractorPhone(e.target.value)} placeholder="98141-XXXXX" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowAddContractorModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button
                    type="button"
                    disabled={isSavingContractor}
                    onClick={async () => {
                      if (!newContractorName.trim()) {
                        showToast('Please enter Contractor Name');
                        return;
                      }
                      setIsSavingContractor(true);
                      try {
                        const res = await fetch('/api/production/workers', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'add_contractor',
                            name: newContractorName,
                            role: newContractorRole,
                            tailor_count: Number(newContractorTailors) || 8,
                            location: newContractorLocation || 'Ludhiana',
                            phone: newContractorPhone,
                          }),
                        });
                        const json = await res.json();
                        if (json.success) {
                          setShowAddContractorModal(false);
                          setNewContractorName('');
                          setNewContractorLocation('');
                          setNewContractorPhone('');
                          showToast(`Added contractor ${json.contractor.name}`);
                          await fetchData();
                        } else {
                          showToast(`Error: ${json.error || 'Failed to save contractor'}`);
                        }
                      } catch (err) {
                        console.error('Add contractor error:', err);
                        showToast('Failed to save contractor. Check connection.');
                      } finally {
                        setIsSavingContractor(false);
                      }
                    }}
                    className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold active:scale-95 transition disabled:opacity-60"
                    style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    {isSavingContractor ? 'Saving…' : 'Save Contractor'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add / Edit User Modal (Owner Only) */}
        {showUserModal && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-lg rounded-2xl border overflow-hidden bg-white shadow-2xl max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between shrink-0" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">{editingUser ? `Edit User — ${editingUser.name}` : 'Add Staff / Manager User'}</div>
                  <div className="text-[11px] text-indigo-300">Set Email + Password, PIN login &amp; Section Access</div>
                </div>
                <button onClick={() => setShowUserModal(false)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">User Name</label>
                    <input value={usrName} onChange={(e) => setUsrName(e.target.value)} placeholder="e.g. Amit Manager" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      {editingUser?.hasPin ? 'New PIN (blank = keep)' : 'Quick PIN (4–8 digits)'}
                    </label>
                    <input value={usrPin} onChange={(e) => setUsrPin(e.target.value)} maxLength={8} placeholder={editingUser?.hasPin ? '•••• (keep current)' : 'e.g. 2004 (or leave blank)'} className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Email Login (Optional)</label>
                    <input type="email" value={usrEmail} onChange={(e) => setUsrEmail(e.target.value)} placeholder="amit@factory.com" className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">
                      {editingUser?.hasPassword ? 'New Password (blank = keep)' : 'Password (min 4 chars)'}
                    </label>
                    <input type="password" value={usrPassword} onChange={(e) => setUsrPassword(e.target.value)} placeholder={editingUser?.hasPassword ? '••••••' : 'Set password'} className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Role</label>
                  <select
                    value={usrRole}
                    onChange={(e) => {
                      const next = e.target.value as 'owner' | 'manager' | 'staff' | 'cutting_master' | 'warehouse';
                      setUsrRole(next);
                      if (next === 'owner') {
                        setUsrCanEdit(true);
                        setUsrCanDelete(true);
                        setUsrCanPay(true);
                      } else if (next === 'manager') {
                        setUsrCanEdit(true);
                        setUsrCanDelete(false);
                        setUsrCanPay(true);
                      } else {
                        setUsrCanEdit(false);
                        setUsrCanDelete(false);
                        setUsrCanPay(false);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    <option value="owner">Owner (Full Access + User Management)</option>
                    <option value="manager">Manager (Operations + Configurable Permissions)</option>
                    <option value="staff">Staff / Floor (Issue &amp; Receive Lots Only)</option>
                    <option value="cutting_master">Cutting Master (Cut Entry + Own Ledger Only)</option>
                    <option value="warehouse">Warehouse Receiver (Receive → Approval Queue)</option>
                  </select>
                </div>

                {usrRole === 'cutting_master' && (() => {
                  const cuttingMasters = Array.from(
                    new Set([
                      ...contractors
                        .filter((c) => String(c.role || '').toLowerCase().includes('cutting'))
                        .map((c) => c.name.trim()),
                      ...lots
                        .map((l) => String(l.master || '').trim())
                        .filter((m) => m && m.toUpperCase() !== 'MAIN' && m.toUpperCase() !== 'UNASSIGNED'),
                    ].filter(Boolean))
                  );
                  return (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1.5">
                      <label className="text-[11px] font-bold text-indigo-900 block">
                        Select Existing Cutting Master (auto-links their ledger)
                      </label>
                      <select
                        value={cuttingMasters.includes(usrName.trim()) ? usrName.trim() : ''}
                        onChange={(e) => {
                          if (e.target.value) setUsrName(e.target.value);
                        }}
                        className="w-full px-3 py-2 text-xs font-bold rounded-xl border bg-white"
                        style={{ borderColor: '#c7d2fe' }}
                      >
                        <option value="">
                          {cuttingMasters.length > 0 ? '— Pick a Cutting Master —' : '— No existing Cutting Masters found —'}
                        </option>
                        {cuttingMasters.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <p className="text-[10px] text-indigo-700">
                        Selecting a master automatically sets the User Name above so their past &amp; future cut lots link cleanly.
                      </p>
                    </div>
                  );
                })()}

                {usrRole !== 'owner' && usrRole !== 'cutting_master' && usrRole !== 'warehouse' && (
                  <>
                    <div className="p-3.5 rounded-xl bg-slate-50 border space-y-2.5" style={{ borderColor: '#e5e7eb' }}>
                      <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Action Permissions</div>
                      {[
                        { label: 'Can Edit (Products & Masters)', val: usrCanEdit, set: setUsrCanEdit },
                        { label: 'Can Delete (Lots, Products, Payments)', val: usrCanDelete, set: setUsrCanDelete },
                        { label: 'Can Pay Contractors (Record Payments)', val: usrCanPay, set: setUsrCanPay },
                      ].map((perm, idx) => (
                        <label key={idx} className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer">
                          <span>{perm.label}</span>
                          <input type="checkbox" checked={perm.val} onChange={(e) => perm.set(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                        </label>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border space-y-2" style={{ borderColor: '#e5e7eb' }}>
                      <div className="flex items-center justify-between">
                        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Allowed Dashboard Tabs</div>
                        <button
                          type="button"
                          onClick={() => setUsrSections(usrSections.length === ALL_SECTION_IDS.length ? ['overview', 'list'] : ALL_SECTION_IDS)}
                          className="text-[10px] font-bold text-indigo-600 hover:underline"
                        >
                          {usrSections.length === ALL_SECTION_IDS.length ? 'Select Minimal' : 'Select All'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {NAV_ITEMS.filter((n) => !(n as any).ownerOnly).map((n) => {
                          const checked = usrSections.includes(n.id);
                          return (
                            <label key={n.id} className="flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer py-0.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setUsrSections((prev) => Array.from(new Set([...prev, n.id])));
                                  } else {
                                    setUsrSections((prev) => prev.filter((id) => id !== n.id));
                                  }
                                }}
                                className="w-3.5 h-3.5 accent-indigo-600"
                              />
                              <span className="truncate">{n.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowUserModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button type="button" onClick={handleSaveUser} disabled={isSavingUser} className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold active:scale-95 transition disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    {isSavingUser ? 'Saving…' : editingUser ? 'Save Changes' : 'Create User'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Purchase Fabric Modal */}
        {showFabricModal && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-xl rounded-2xl border overflow-hidden bg-white shadow-2xl max-h-[90vh] flex flex-col" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between shrink-0" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Purchase Fabric Stock (Multi-Item / Set-Wise Bill)</div>
                  <div className="text-[11px] text-emerald-300">Add 1 or 4–5 fabric sets from a single bill (e.g. 500×76, 460×76)</div>
                </div>
                <button onClick={() => setShowFabricModal(false)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <div className="p-5 space-y-3.5 overflow-y-auto">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">Bill Items / Fabric Sets ({fabBillItems.length})</label>
                    <button
                      type="button"
                      onClick={() => setFabBillItems((prev) => [...prev, { fabric_name: '', unit: prev[0]?.unit || 'mtr', purchased_mtr: '', rate_per_mtr: '' }])}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold hover:bg-emerald-100 transition"
                    >
                      + Add Item / Set
                    </button>
                  </div>
                  {fabBillItems.map((item, idx) => {
                    const rowAmt = (Number(item.purchased_mtr) || 0) * (Number(item.rate_per_mtr) || 0);
                    return (
                      <div key={idx} className="p-3 rounded-xl border bg-slate-50/70 space-y-2" style={{ borderColor: '#e5e7eb' }}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-slate-500 uppercase">Item #{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            {rowAmt > 0 && (
                              <span className="text-[11px] font-black text-emerald-700">₹{rowAmt.toLocaleString('en-IN')}</span>
                            )}
                            {fabBillItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setFabBillItems((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-[11px] font-bold text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                        <div>
                          <input
                            value={item.fabric_name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFabBillItems((prev) => prev.map((r, i) => (i === idx ? { ...r, fabric_name: val } : r)));
                            }}
                            placeholder={`Fabric Name / Set #${idx + 1} (e.g. 270 GSM Cotton Fleece Set ${idx + 1})`}
                            className="w-full px-3 py-2 text-xs rounded-xl border bg-white"
                            style={{ borderColor: '#e5e7eb' }}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[10px] font-semibold text-slate-600 mb-0.5 block">Unit</label>
                            <select
                              value={item.unit}
                              onChange={(e) => {
                                const val = e.target.value as 'mtr' | 'kg' | 'yards';
                                setFabBillItems((prev) => prev.map((r, i) => (i === idx ? { ...r, unit: val } : r)));
                              }}
                              className="w-full px-2 py-1.5 text-xs font-bold rounded-xl border bg-white"
                              style={{ borderColor: '#e5e7eb' }}
                            >
                              <option value="mtr">Meters (mtr)</option>
                              <option value="kg">Kilograms (kg)</option>
                              <option value="yards">Yards (yd)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold text-slate-600 mb-0.5 block">Qty ({item.unit})</label>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={item.purchased_mtr}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFabBillItems((prev) => prev.map((r, i) => (i === idx ? { ...r, purchased_mtr: val } : r)));
                              }}
                              placeholder="e.g. 500"
                              className="w-full px-2.5 py-1.5 text-xs font-black rounded-xl border bg-white"
                              style={{ borderColor: '#e5e7eb' }}
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold text-slate-600 mb-0.5 block">Rate (₹/{item.unit})</label>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={item.rate_per_mtr}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFabBillItems((prev) => prev.map((r, i) => (i === idx ? { ...r, rate_per_mtr: val } : r)));
                              }}
                              placeholder="e.g. 76"
                              className="w-full px-2.5 py-1.5 text-xs font-bold rounded-xl border bg-white"
                              style={{ borderColor: '#e5e7eb' }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {(() => {
                    const validCount = fabBillItems.filter((i) => i.fabric_name.trim() && Number(i.purchased_mtr) > 0).length;
                    const subtotal = fabBillItems.reduce((s, r) => s + (Number(r.purchased_mtr) || 0) * (Number(r.rate_per_mtr) || 0), 0);
                    const gstPct = fabBillType === 'gst' ? Math.max(0, Number(fabGstPercent) || 0) : 0;
                    const gstAmt = Math.round(subtotal * gstPct) / 100;
                    const grandTotal = subtotal + gstAmt;
                    return (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setFabBillType('kacha')}
                            className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold transition ${
                              fabBillType === 'kacha'
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            Kacha Bill (No GST)
                          </button>
                          <button
                            type="button"
                            onClick={() => setFabBillType('gst')}
                            className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold transition ${
                              fabBillType === 'gst'
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            GST Bill (+ Tax)
                          </button>
                        </div>
                        {fabBillType === 'gst' && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-700 mr-1">GST %:</span>
                            {['5', '12', '18'].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setFabGstPercent(pct)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                                  fabGstPercent === pct
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {pct}%
                              </button>
                            ))}
                            <input
                              type="number"
                              step="any"
                              min={0}
                              max={28}
                              value={fabGstPercent}
                              onChange={(e) => setFabGstPercent(e.target.value)}
                              className="w-16 px-2 py-1 text-[11px] font-bold rounded-lg border bg-white text-center"
                              style={{ borderColor: '#cbd5e1' }}
                              placeholder="%"
                            />
                          </div>
                        )}
                        <div className="space-y-1 pt-1 border-t border-emerald-200/70">
                          <div className="flex items-center justify-between text-[11px] text-emerald-900">
                            <span>Subtotal ({validCount} valid items)</span>
                            <span className="font-bold">₹{subtotal.toLocaleString('en-IN')}</span>
                          </div>
                          {fabBillType === 'gst' && (
                            <div className="flex items-center justify-between text-[11px] text-indigo-700">
                              <span>GST ({gstPct}%)</span>
                              <span className="font-bold">+ ₹{gstAmt.toLocaleString('en-IN')}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-0.5">
                            <span className="font-bold text-emerald-950">Grand Bill Total</span>
                            <span className="font-black text-emerald-700 text-sm">₹{grandTotal.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Saved Fabric Vendor / Mill</label>
                    <button
                      type="button"
                      onClick={() => setInlineNewVendor((v) => !v)}
                      className="text-[11px] font-bold text-indigo-600 hover:underline"
                    >
                      {inlineNewVendor ? 'Select Saved Vendor' : '+ New Vendor'}
                    </button>
                  </div>
                  {inlineNewVendor || fabricVendors.length === 0 ? (
                    <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <input
                        value={newFabVendorName}
                        onChange={(e) => {
                          setNewFabVendorName(e.target.value);
                          setFabSupplier(e.target.value);
                        }}
                        placeholder="New Vendor / Mill Name (will be saved)…"
                        className="w-full px-3 py-2 text-xs rounded-xl border bg-white"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={newFabVendorPhone}
                          onChange={(e) => setNewFabVendorPhone(e.target.value)}
                          placeholder="Phone (optional)"
                          className="px-3 py-1.5 text-xs rounded-xl border bg-white"
                          style={{ borderColor: '#e5e7eb' }}
                        />
                        <input
                          value={newFabVendorLocation}
                          onChange={(e) => setNewFabVendorLocation(e.target.value)}
                          placeholder="Market / City (optional)"
                          className="px-3 py-1.5 text-xs rounded-xl border bg-white"
                          style={{ borderColor: '#e5e7eb' }}
                        />
                      </div>
                    </div>
                  ) : (
                    <select
                      value={fabSupplier}
                      onChange={(e) => setFabSupplier(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold rounded-xl border bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      <option value="">— Select Saved Vendor —</option>
                      {fabricVendors.map((v) => (
                        <option key={v.id} value={v.name}>
                          {v.name}{v.location ? ` (${v.location})` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Purchase Date</label>
                    <input type="date" value={fabDate} onChange={(e) => setFabDate(e.target.value)} className="w-full min-w-0 px-2.5 py-2 text-xs rounded-xl border bg-white" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                  <div className="min-w-0">
                    <label className="text-xs font-semibold text-slate-700 mb-1 block">Credit Period (Days)</label>
                    <input type="number" min={0} value={fabCreditDays} onChange={(e) => setFabCreditDays(e.target.value)} placeholder="30" className="w-full min-w-0 px-2.5 py-2 text-xs font-bold rounded-xl border bg-white" style={{ borderColor: '#e5e7eb' }} />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 block">Delivery / Stock Status</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFabStockStatus('received')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                        fabStockStatus === 'received'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      style={fabStockStatus !== 'received' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      ✓ Received in Godown
                    </button>
                    <button
                      type="button"
                      onClick={() => setFabStockStatus('in_transit')}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                        fabStockStatus === 'in_transit'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                      style={fabStockStatus !== 'in_transit' ? { borderColor: '#e5e7eb' } : undefined}
                    >
                      🚚 Upcoming
                    </button>
                  </div>
                </div>

                {/* Optional Immediate / Advance Payment (works for both Received & Upcoming) */}
                {canPay && (() => {
                  const subtotal = fabBillItems.reduce((s, r) => s + (Number(r.purchased_mtr) || 0) * (Number(r.rate_per_mtr) || 0), 0);
                  const gstPct = fabBillType === 'gst' ? Math.max(0, Number(fabGstPercent) || 0) : 0;
                  const grandTotal = subtotal + Math.round(subtotal * gstPct) / 100;
                  const paidNow = fabInitPayType === 'full' ? grandTotal : fabInitPayType === 'advance' ? Math.max(0, Number(fabInitPayAmount) || 0) : 0;
                  const balanceLeft = Math.max(0, grandTotal - paidNow);
                  return (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
                      <label className="text-xs font-bold text-amber-950 block">Payment Status (Optional)</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { id: 'none', label: 'Due (No Pay)' },
                          { id: 'advance', label: 'Advance / Part' },
                          { id: 'full', label: 'Full Paid' },
                        ] as const).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setFabInitPayType(opt.id);
                              if (opt.id === 'full') setFabInitPayAmount(String(grandTotal));
                              if (opt.id === 'none') setFabInitPayAmount('');
                            }}
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold transition ${
                              fabInitPayType === opt.id
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {fabInitPayType !== 'none' && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="min-w-0">
                              <label className="text-[10px] font-semibold text-amber-900 mb-0.5 block">Amount Paid (₹)</label>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={fabInitPayType === 'full' ? grandTotal : fabInitPayAmount}
                                disabled={fabInitPayType === 'full'}
                                onChange={(e) => setFabInitPayAmount(e.target.value)}
                                placeholder="e.g. 10000"
                                className="w-full min-w-0 px-2.5 py-1.5 text-xs font-black rounded-lg border bg-white disabled:bg-amber-100/60"
                                style={{ borderColor: '#fcd34d' }}
                              />
                            </div>
                            <div className="min-w-0">
                              <label className="text-[10px] font-semibold text-amber-900 mb-0.5 block">Payment Mode</label>
                              <select
                                value={fabInitPayMode}
                                onChange={(e) => setFabInitPayMode(e.target.value)}
                                className="w-full min-w-0 px-2 py-1.5 text-xs font-bold rounded-lg border bg-white"
                                style={{ borderColor: '#fcd34d' }}
                              >
                                <option value="Cash">Cash</option>
                                <option value="UPI">UPI / GPay</option>
                                <option value="Bank Transfer">Bank / NEFT</option>
                                <option value="Cheque">Cheque</option>
                              </select>
                            </div>
                          </div>
                          <input
                            value={fabInitPayNotes}
                            onChange={(e) => setFabInitPayNotes(e.target.value)}
                            placeholder="Payment note (optional, e.g. Advance before dispatch)"
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white"
                            style={{ borderColor: '#fcd34d' }}
                          />
                          <div className="flex items-center justify-between text-[11px] font-bold pt-0.5">
                            <span className="text-emerald-700">Paid Now: ₹{paidNow.toLocaleString('en-IN')}</span>
                            <span className="text-rose-700">Balance Due: ₹{balanceLeft.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input value={fabNotes} onChange={(e) => setFabNotes(e.target.value)} placeholder="Bill #, roll count, etc." className="w-full px-3 py-2 text-xs rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowFabricModal(false)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button type="button" onClick={handleSaveFabric} disabled={isSavingFabric} className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold active:scale-95 transition disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }}>
                    {isSavingFabric ? 'Saving…' : 'Add to Stock'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Receive Upcoming Fabric Modal (Edit Qty & Rate before saving to Stock) */}
        {receiveUpcomingTarget && (
          <div className="fixed inset-0 z-[225] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-md rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Receive Upcoming Fabric</div>
                  <div className="text-[11px] text-sky-300">{receiveUpcomingTarget.fabric_name} · {receiveUpcomingTarget.supplier || 'Vendor'}</div>
                </div>
                <button onClick={() => setReceiveUpcomingTarget(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form onSubmit={handleConfirmReceiveUpcoming} className="p-5 space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Actual Qty ({receiveUpcomingTarget.unit || 'mtr'})</label>
                    <input
                      type="number"
                      step="any"
                      min={0.01}
                      required
                      value={recUpQty}
                      onChange={(e) => setRecUpQty(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-black rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Actual Rate (₹/{receiveUpcomingTarget.unit || 'mtr'})</label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      required
                      value={recUpRate}
                      onChange={(e) => setRecUpRate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-bold rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-sky-50 border border-sky-200">
                  <span className="font-bold text-sky-900">Confirmed Bill Total</span>
                  <span className="font-black text-sky-700 text-sm">
                    ₹{((Number(recUpQty) || 0) * (Number(recUpRate) || 0)).toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Received Date</label>
                  <input
                    type="date"
                    required
                    value={recUpDate}
                    onChange={(e) => setRecUpDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Notes</label>
                  <input
                    value={recUpNotes}
                    onChange={(e) => setRecUpNotes(e.target.value)}
                    placeholder="Bill #, weight slip, etc."
                    className="w-full px-3 py-2 rounded-xl border"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setReceiveUpcomingTarget(null)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button type="submit" disabled={isSavingRecUp} className="flex-1 py-2.5 rounded-xl text-white font-bold active:scale-95 transition disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#0284c7,#0369a1)' }}>
                    {isSavingRecUp ? 'Saving…' : '✓ Confirm & Move to Stock'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Edit Contractor Modal (Phone / Name / Role) */}
        {editContractorTarget && (
          <div className="fixed inset-0 z-[230] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Edit Contractor</div>
                  <div className="text-[11px] text-indigo-300">Update phone number &amp; details for WhatsApp slips</div>
                </div>
                <button onClick={() => setEditContractorTarget(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!editContractorName.trim()) {
                    showToast('Contractor name is required');
                    return;
                  }
                  setIsSavingEditContractor(true);
                  try {
                    const res = await fetch('/api/production/workers', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'update_contractor',
                        id: editContractorTarget.id,
                        name: editContractorName.trim(),
                        phone: editContractorPhone.trim(),
                        role: editContractorRole,
                        hindi_name: editContractorHindi.trim(),
                      }),
                    });
                    const json = await res.json();
                    if (json.success) {
                      setEditContractorTarget(null);
                      showToast(`Updated ${editContractorName.trim()}!`);
                      await fetchData();
                    } else {
                      showToast(json.error || 'Could not update contractor');
                    }
                  } finally {
                    setIsSavingEditContractor(false);
                  }
                }}
                className="p-5 space-y-3 text-xs"
              >
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Contractor Name</label>
                  <input
                    required
                    value={editContractorName}
                    onChange={(e) => setEditContractorName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border font-semibold"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Phone Number (WhatsApp)</label>
                  <input
                    type="tel"
                    value={editContractorPhone}
                    onChange={(e) => setEditContractorPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3 py-2 rounded-xl border font-mono font-bold"
                    style={{ borderColor: '#e5e7eb' }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Department / Role</label>
                    <select
                      value={editContractorRole}
                      onChange={(e) => setEditContractorRole(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border font-semibold bg-white"
                      style={{ borderColor: '#e5e7eb' }}
                    >
                      {['Cutting Master', 'Stitching', 'Printer', 'Embroidery', 'Smocking', 'Button', 'Washing', 'Press'].map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Note / Location</label>
                    <input
                      value={editContractorHindi}
                      onChange={(e) => setEditContractorHindi(e.target.value)}
                      placeholder="e.g. 10 Tailors · Ludhiana"
                      className="w-full px-2.5 py-2 rounded-xl border"
                      style={{ borderColor: '#e5e7eb' }}
                    />
                  </div>
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setEditContractorTarget(null)} className="flex-1 py-2.5 rounded-xl border font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                  <button type="submit" disabled={isSavingEditContractor} className="flex-1 py-2.5 rounded-xl text-white font-bold disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}>
                    {isSavingEditContractor ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Assign Job-Worker to Cut-Only Lot Modal */}
        {assignModalLot && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">Assign Job-Worker — Lot #{assignModalLot.lot_no}</div>
                  <div className="text-[11px] text-amber-300">{assignModalLot.code} · {getGiven(assignModalLot)} pcs</div>
                </div>
                <button onClick={() => setAssignModalLot(null)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <form onSubmit={handleAssignJobWorker} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Select Job-Work Contractor</label>
                  {contractors.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => { setAssignModalLot(null); setShowAddContractorModal(true); }}
                      className="w-full px-3 py-2 font-bold rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-left"
                    >
                      No contractors yet — click to + Add Contractor
                    </button>
                  ) : (
                    <select
                      required
                      value={assignContractorId}
                      onChange={(e) => setAssignContractorId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold"
                    >
                      {contractors.map((c) => (
                        <option key={c.id} value={c.id}>{c.name} ({c.hindi_name})</option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Issue Date</label>
                    <input type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold" />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 mb-1 block">Rate (₹/pc)</label>
                    <input type="number" step="0.5" value={assignRate} onChange={(e) => setAssignRate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold" />
                  </div>
                </div>
                <label className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <span className="font-semibold text-emerald-900">Send Lot Issue Slip on WhatsApp</span>
                  <input
                    type="checkbox"
                    checked={autoSendAssignWhatsApp}
                    onChange={(e) => setAutoSendAssignWhatsApp(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setAssignModalLot(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Cancel</button>
                  <button type="submit" disabled={isSavingAssign || contractors.length === 0} className="flex-1 py-2.5 rounded-xl text-white font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-60">
                    {isSavingAssign ? 'Assigning…' : 'Assign & Issue Lot'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Pay Fabric Supplier & GR (Goods Return) Modal */}
        {payFabricTarget && (
          <div className="fixed inset-0 z-[230] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">Vendor Payment / GR (Return)</div>
                <button onClick={() => setPayFabricTarget(null)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <div className="p-5 space-y-3.5">
                <div className="p-3 rounded-xl bg-sky-50 text-xs">
                  <div className="font-bold text-slate-900">{payFabricTarget.fabric_name}</div>
                  <div className="text-sky-700 font-semibold mt-0.5">
                    Vendor: {payFabricTarget.supplier || 'N/A'} · Purchased: {payFabricTarget.purchased_mtr} {payFabricTarget.unit || 'mtr'}
                    {(payFabricTarget.gr_qty || 0) > 0 ? ` · GR: ${payFabricTarget.gr_qty}` : ''}
                  </div>
                  <div className="text-indigo-700 font-bold mt-0.5">
                    Net Bill: ₹{(Number(payFabricTarget.total_cost) || 0).toLocaleString('en-IN')} · Due: ₹{Math.max(0, Number(payFabricTarget.balance_due) || 0).toLocaleString('en-IN')}
                  </div>
                </div>

                {/* Tab Toggle: Payment vs GR */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setFabPayModalTab('pay')}
                    className={`py-1.5 rounded-lg transition ${fabPayModalTab === 'pay' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}
                  >
                    Record Payment (₹)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFabPayModalTab('gr')}
                    className={`py-1.5 rounded-lg transition ${fabPayModalTab === 'gr' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500'}`}
                  >
                    GR (Goods Return)
                  </button>
                </div>

                {fabPayModalTab === 'pay' ? (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">Amount (₹)</label>
                      <input
                        type="number"
                        min="1"
                        value={payFabricAmount}
                        onChange={(e) => setPayFabricAmount(e.target.value)}
                        placeholder="Enter payment amount"
                        className="w-full px-3 py-2.5 text-sm font-bold rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">Payment Date</label>
                        <input
                          type="date"
                          value={payFabricDate}
                          onChange={(e) => setPayFabricDate(e.target.value)}
                          className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border"
                          style={{ borderColor: '#e5e7eb' }}
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 mb-1 block">Payment Mode</label>
                        <select value={payFabricMode} onChange={(e) => setPayFabricMode(e.target.value)} className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border" style={{ borderColor: '#e5e7eb' }}>
                          <option value="Cash">Cash</option>
                          <option value="Account">Account</option>
                          <option value="Transfer">Transfer</option>
                          <option value="Pakke Se (JGW)">Pakke Se (JGW)</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">Notes</label>
                      <input value={payFabricNotes} onChange={(e) => setPayFabricNotes(e.target.value)} placeholder="Bill / UTR ref…" className="w-full px-3 py-2.5 text-sm rounded-xl border" style={{ borderColor: '#e5e7eb' }} />
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button onClick={() => setPayFabricTarget(null)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                      <button
                        type="button"
                        disabled={isSavingFabricPay}
                        onClick={async () => {
                          if (!payFabricAmount || Number(payFabricAmount) <= 0) {
                            showToast('Enter payment amount');
                            return;
                          }
                          setIsSavingFabricPay(true);
                          try {
                            const res = await fetch('/api/production/fabric', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'pay_fabric',
                                fabric_id: payFabricTarget.id,
                                fabric_name: payFabricTarget.fabric_name,
                                supplier: payFabricTarget.supplier || 'Supplier',
                                date: payFabricDate,
                                amount: Number(payFabricAmount),
                                mode: payFabricMode,
                                notes: payFabricNotes,
                              }),
                            });
                            const json = await res.json();
                            if (json.success) {
                              setPayFabricTarget(null);
                              showToast(`Paid ₹${Number(payFabricAmount).toLocaleString('en-IN')} for ${payFabricTarget.fabric_name}`);
                              await fetchData();
                            } else {
                              showToast(json.error || 'Payment failed');
                            }
                          } finally {
                            setIsSavingFabricPay(false);
                          }
                        }}
                        className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-60"
                        style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                      >
                        {isSavingFabricPay ? 'Saving…' : 'Save Payment'}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">
                        GR / Returned Qty ({payFabricTarget.unit || 'mtr'}) — Max {payFabricTarget.remaining_mtr}
                      </label>
                      <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        max={payFabricTarget.remaining_mtr}
                        value={grQtyInput}
                        onChange={(e) => setGrQtyInput(e.target.value)}
                        placeholder={`e.g. 18`}
                        className="w-full px-3 py-2.5 text-sm font-bold rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                      {(Number(grQtyInput) || 0) > 0 && (
                        <div className="mt-1.5 text-[11px] font-bold text-rose-600">
                          GR Credit: ₹{((Number(grQtyInput) || 0) * (Number(payFabricTarget.rate_per_mtr) || 0)).toLocaleString('en-IN')} · Remaining after GR: {Math.max(0, payFabricTarget.remaining_mtr - (Number(grQtyInput) || 0))} {payFabricTarget.unit || 'mtr'}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">GR Date</label>
                      <input
                        type="date"
                        value={grDateInput}
                        onChange={(e) => setGrDateInput(e.target.value)}
                        className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-700 mb-1 block">GR Reason / Challan</label>
                      <input
                        value={grNotesInput}
                        onChange={(e) => setGrNotesInput(e.target.value)}
                        placeholder="e.g. 18 rolls returned to mill"
                        className="w-full px-3 py-2.5 text-xs rounded-xl border"
                        style={{ borderColor: '#e5e7eb' }}
                      />
                    </div>
                    <div className="flex gap-3 pt-1">
                      <button onClick={() => setPayFabricTarget(null)} className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600" style={{ borderColor: '#e5e7eb' }}>Cancel</button>
                      <button
                        type="button"
                        disabled={isSavingGr}
                        onClick={handleSaveGr}
                        className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-60"
                      >
                        {isSavingGr ? 'Saving…' : 'Save GR Return'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Add Fabric Vendor Modal */}
        {showAddFabVendorModal && (
          <div className="fixed inset-0 z-[230] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: '#0a0e1a' }}>
                <div className="text-sm font-bold text-white">Add Regular Fabric Vendor</div>
                <button onClick={() => setShowAddFabVendorModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <form onSubmit={handleAddFabVendor} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Vendor / Mill Name</label>
                  <input required value={newFabVendorName} onChange={(e) => setNewFabVendorName(e.target.value)} placeholder="e.g. Oswal Textiles" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Phone (Optional)</label>
                  <input value={newFabVendorPhone} onChange={(e) => setNewFabVendorPhone(e.target.value)} placeholder="e.g. 9876543210" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 mb-1 block">Market / City (Optional)</label>
                  <input value={newFabVendorLocation} onChange={(e) => setNewFabVendorLocation(e.target.value)} placeholder="e.g. Ludhiana" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div className="flex gap-3 pt-1">
                  <button type="button" onClick={() => setShowAddFabVendorModal(false)} className="flex-1 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-600">Cancel</button>
                  <button type="submit" disabled={isSavingFabVendor} className="flex-1 py-2.5 rounded-xl text-white font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60">
                    {isSavingFabVendor ? 'Saving…' : 'Save Vendor'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit / Delete Password Confirmation Modal */}
        {actionAuthModal && (() => {
          const isDeleteAction = actionAuthModal.title.toLowerCase().includes('delete');
          return (
          <div className="fixed inset-0 z-[260] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-xs rounded-2xl border overflow-hidden bg-white shadow-2xl" style={{ borderColor: '#e5e7eb' }}>
              <div className="px-5 py-4 border-b flex items-center justify-between" style={{ background: isDeleteAction ? '#7f1d1d' : '#0a0e1a' }}>
                <div>
                  <div className="text-sm font-bold text-white">{isDeleteAction ? 'Confirm Delete' : 'Password Required'}</div>
                  <div className="text-[11px] text-amber-300 truncate max-w-[200px]">{actionAuthModal.title}</div>
                </div>
                <button onClick={() => setActionAuthModal(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const entered = actionAuthPin.trim();
                  if (!entered) {
                    setActionAuthError('Please enter the Owner PIN.');
                    return;
                  }
                  setIsVerifyingAction(true);
                  setActionAuthError('');
                  try {
                    const verifyRes = await fetch('/api/production/auth', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'same-origin',
                      body: JSON.stringify({ action: 'verify_owner_pin', pin: entered }),
                    });
                    const verifyJson = await verifyRes.json();
                    if (!verifyRes.ok || !verifyJson.success) {
                      setActionAuthError(verifyJson.error || 'Incorrect Owner PIN! Please contact the Owner.');
                      return;
                    }
                    const fn = actionAuthModal.onSuccess;
                    setActionAuthModal(null);
                    await fn();
                  } catch {
                    setActionAuthError('Could not verify PIN. Please try again.');
                  } finally {
                    setIsVerifyingAction(false);
                  }
                }}
                className="p-5 space-y-3.5"
              >
                {isDeleteAction && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-1">
                    <div className="font-black flex items-center gap-1.5 text-rose-700">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>Do you want to delete this account?</span>
                    </div>
                    <div className="text-[11px] text-rose-600">
                      This will move <b>{actionAuthModal.title.replace(/^Delete\s*/i, '')}</b> to Trash. The Owner can restore it anytime from Audit &amp; Trash.
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1 block">Enter Edit / Delete Password</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    value={actionAuthPin}
                    onChange={(e) => {
                      setActionAuthPin(e.target.value);
                      setActionAuthError('');
                    }}
                    placeholder="••••"
                    className="w-full px-3 py-2.5 text-center text-lg font-black tracking-widest rounded-xl border outline-none focus:ring-2 focus:ring-indigo-200"
                    style={{ borderColor: actionAuthError ? '#f43f5e' : '#e5e7eb' }}
                  />
                  {actionAuthError && (
                    <div className="mt-1.5 text-[11px] font-bold text-rose-600">{actionAuthError}</div>
                  )}
                </div>
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActionAuthModal(null)}
                    className="flex-1 py-2.5 rounded-xl border text-xs font-semibold text-slate-600"
                    style={{ borderColor: '#e5e7eb' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifyingAction || !actionAuthPin.trim()}
                    className="flex-1 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50"
                    style={{ background: isDeleteAction ? 'linear-gradient(135deg,#e11d48,#be123c)' : 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
                  >
                    {isVerifyingAction ? 'Checking…' : isDeleteAction ? 'Yes, Delete' : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
          );
        })()}
      </div>
    </ErpGate>
  );
}
