import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit, moveToTrash } from '@/lib/audit';

const FABRIC_KEY = 'jobwork:fabric';
const FABRIC_FILE = 'fabric.json';
const FABRIC_PAYMENTS_KEY = 'jobwork:fabric_payments';
const FABRIC_PAYMENTS_FILE = 'fabric_payments.json';
const FABRIC_VENDORS_KEY = 'jobwork:fabric_vendors';
const FABRIC_VENDORS_FILE = 'fabric_vendors.json';
const FABRIC_GRS_KEY = 'jobwork:fabric_grs';
const FABRIC_GRS_FILE = 'fabric_grs.json';
const LOTS_KEY = 'jobwork:lots';
const LOTS_FILE = 'lots.json';

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  try {
    const [fabrics, lots, fabricPayments, savedVendors, fabricGrs] = await Promise.all([
      readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []),
      readStore<any[]>(LOTS_KEY, LOTS_FILE, []),
      readStore<any[]>(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, []),
      readStore<any[]>(FABRIC_VENDORS_KEY, FABRIC_VENDORS_FILE, []),
      readStore<any[]>(FABRIC_GRS_KEY, FABRIC_GRS_FILE, []),
    ]);

    // Merge saved vendors with any legacy supplier names already on fabric batches
    const vendorMap = new Map<string, any>();
    for (const v of savedVendors) {
      if (v?.name) vendorMap.set(v.name.trim().toLowerCase(), v);
    }
    for (const f of fabrics) {
      const sup = (f.supplier || '').trim();
      if (sup && !vendorMap.has(sup.toLowerCase())) {
        vendorMap.set(sup.toLowerCase(), {
          id: `FV-${sup.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'SUP'}`,
          name: sup,
          phone: '',
          location: '',
        });
      }
    }
    const fabricVendors = Array.from(vendorMap.values());

    const enriched = fabrics.map((f: any) => {
      const linkedLots = lots.filter(
        (l: any) =>
          (l.fabric_id === f.id && Number(l.fabric_consumed_mtr) > 0) ||
          (l.fabric_2_id === f.id && Number(l.fabric_2_consumed_mtr) > 0) ||
          (Array.isArray(l.extra_fabrics) && l.extra_fabrics.some((ef: any) => ef.fabric_id === f.id && Number(ef.mtr) > 0))
      );
      const consumedMtr = linkedLots.reduce((sum: number, l: any) => {
        let used = 0;
        if (l.fabric_id === f.id) used += Number(l.fabric_consumed_mtr) || 0;
        if (l.fabric_2_id === f.id) used += Number(l.fabric_2_consumed_mtr) || 0;
        if (Array.isArray(l.extra_fabrics)) {
          l.extra_fabrics.forEach((ef: any) => {
            if (ef.fabric_id === f.id) used += Number(ef.mtr) || 0;
          });
        }
        return sum + used;
      }, 0);
      const batchGrs = fabricGrs.filter((g: any) => g.fabric_id === f.id);
      const grQty = batchGrs.reduce((sum: number, g: any) => sum + (Number(g.gr_qty) || 0), 0);
      const grAmount = batchGrs.reduce((sum: number, g: any) => sum + (Number(g.gr_amount) || 0), 0);

      const purchasedMtr = Number(f.purchased_mtr) || 0;
      const netPurchasedMtr = Math.max(0, purchasedMtr - grQty);
      const remainingMtr = Math.max(0, netPurchasedMtr - consumedMtr);
      const grossCost = Number(f.total_cost) || purchasedMtr * (Number(f.rate_per_mtr) || 0);
      const netCost = Math.max(0, grossCost - grAmount);
      const paidAmount = fabricPayments
        .filter((p: any) => p.fabric_id === f.id)
        .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);

      const creditDays = Number(f.credit_days) || 30;
      let dueDate = f.due_date || '';
      if (!dueDate && f.date) {
        const d = new Date(f.date);
        if (!Number.isNaN(d.getTime())) {
          d.setDate(d.getDate() + creditDays);
          dueDate = d.toISOString().slice(0, 10);
        }
      }
      const todayMs = new Date(new Date().toISOString().slice(0, 10)).getTime();
      const dueMs = dueDate ? new Date(dueDate).getTime() : todayMs;
      const daysOverdue = Math.floor((todayMs - dueMs) / (1000 * 60 * 60 * 24));
      const purchaseMs = f.date ? new Date(f.date).getTime() : todayMs;
      const daysSincePurchase = Math.max(0, Math.floor((todayMs - purchaseMs) / (1000 * 60 * 60 * 24)));

      return {
        ...f,
        unit: f.unit || 'mtr',
        stock_status: f.stock_status === 'in_transit' ? 'in_transit' : 'received',
        received_date: f.received_date || '',
        credit_days: creditDays,
        due_date: dueDate,
        days_overdue: daysOverdue,
        days_since_purchase: daysSincePurchase,
        purchased_mtr: purchasedMtr,
        gr_qty: grQty,
        gr_amount: grAmount,
        net_purchased_mtr: netPurchasedMtr,
        consumed_mtr: consumedMtr,
        remaining_mtr: remainingMtr,
        gross_cost: grossCost,
        total_cost: netCost,
        paid_amount: paidAmount,
        balance_due: netCost - paidAmount,
        lots_used: linkedLots.map((l: any) => ({
          lot_no: l.lot_no,
          contractor: l.worker_name,
          mtr: Number(l.fabric_consumed_mtr) || 0,
          date: l.date,
        })),
      };
    });

    // Security: Cutting Master only sees fabric names & available qty — NEVER rates, vendor names, or payments
    if (auth.session.role === 'cutting_master') {
      const safeFabrics = enriched
        .filter((f: any) => f.stock_status !== 'in_transit' && (Number(f.remaining_mtr) || 0) > 0)
        .map((f: any) => ({
          id: f.id,
          fabric_name: f.fabric_name,
          unit: f.unit || 'mtr',
          remaining_mtr: f.remaining_mtr,
          stock_status: f.stock_status,
        }));
      return NextResponse.json({
        success: true,
        fabrics: safeFabrics,
        fabricPayments: [],
        fabricVendors: [],
        fabricGrs: [],
      });
    }

    return NextResponse.json({
      success: true,
      fabrics: enriched,
      fabricPayments,
      fabricVendors,
      fabricGrs,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'] });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const isOwner = auth.session.role === 'owner';
    if (body.action === 'pay_fabric') {
      if (!isOwner && !auth.session.canPay) {
        return NextResponse.json({ success: false, error: 'Payment permission required.' }, { status: 403 });
      }
    } else if (!isOwner && !auth.session.canEdit) {
      return NextResponse.json({ success: false, error: 'Edit permission required.' }, { status: 403 });
    }

    if (body.action === 'add_vendor') {
      const name = String(body.name || '').trim();
      if (!name) {
        return NextResponse.json({ success: false, error: 'Vendor name is required' }, { status: 400 });
      }
      const vendors = await readStore<any[]>(FABRIC_VENDORS_KEY, FABRIC_VENDORS_FILE, []);
      if (vendors.some((v: any) => v.name.trim().toLowerCase() === name.toLowerCase())) {
        return NextResponse.json({ success: false, error: `Vendor "${name}" is already saved.` }, { status: 409 });
      }
      const newVendor = {
        id: `FV-${Date.now().toString().slice(-5)}`,
        name,
        phone: String(body.phone || '').trim(),
        location: String(body.location || '').trim(),
      };
      vendors.unshift(newVendor);
      await writeStore(FABRIC_VENDORS_KEY, FABRIC_VENDORS_FILE, vendors);
      return NextResponse.json({ success: true, vendor: newVendor });
    }

    if (body.action === 'gr_fabric') {
      const grQty = Math.max(0, Number(body.gr_qty) || 0);
      if (grQty <= 0) {
        return NextResponse.json({ success: false, error: 'Enter GR quantity greater than 0' }, { status: 400 });
      }
      const fabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
      const lots = await readStore<any[]>(LOTS_KEY, LOTS_FILE, []);
      const fabricGrs = await readStore<any[]>(FABRIC_GRS_KEY, FABRIC_GRS_FILE, []);
      const fab = fabrics.find((f: any) => f.id === body.fabric_id);
      if (!fab) {
        return NextResponse.json({ success: false, error: 'Fabric batch not found' }, { status: 404 });
      }
      const consumed = lots
        .filter((l: any) => l.fabric_id === fab.id)
        .reduce((s: number, l: any) => s + (Number(l.fabric_consumed_mtr) || 0), 0);
      const prevGr = fabricGrs
        .filter((g: any) => g.fabric_id === fab.id)
        .reduce((s: number, g: any) => s + (Number(g.gr_qty) || 0), 0);
      const availableToReturn = Math.max(0, (Number(fab.purchased_mtr) || 0) - prevGr - consumed);
      if (grQty > availableToReturn) {
        return NextResponse.json(
          { success: false, error: `GR (${grQty}) exceeds remaining stock (${availableToReturn} ${fab.unit || 'mtr'}) on this batch.` },
          { status: 400 }
        );
      }

      const rate = Number(fab.rate_per_mtr) || 0;
      const grAmount = body.gr_amount !== undefined && Number(body.gr_amount) > 0 ? Number(body.gr_amount) : grQty * rate;
      const nextGrSerial = fabricGrs.reduce((max, g) => Math.max(max, Number(g.serial_no) || 0), 0) + 1;
      const newGr = {
        id: `FGR-${String(nextGrSerial).padStart(3, '0')}`,
        serial_no: nextGrSerial,
        date: body.date || new Date().toISOString().slice(0, 10),
        fabric_id: fab.id,
        fabric_name: fab.fabric_name,
        supplier: fab.supplier || body.supplier || 'Supplier',
        gr_qty: grQty,
        unit: fab.unit || 'mtr',
        gr_amount: grAmount,
        notes: (body.notes || 'Goods Return (GR)').trim(),
      };
      fabricGrs.unshift(newGr);
      await writeStore(FABRIC_GRS_KEY, FABRIC_GRS_FILE, fabricGrs);
      return NextResponse.json({ success: true, gr: newGr });
    }

    if (body.action === 'pay_fabric') {
      const fabricPayments = await readStore<any[]>(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, []);
      const nextSerial = fabricPayments.reduce((max, p) => Math.max(max, Number(p.serial_no) || 0), 0) + 1;
      const newPay = {
        id: `FPAY-${String(nextSerial).padStart(3, '0')}`,
        serial_no: nextSerial,
        date: body.date || new Date().toISOString().slice(0, 10),
        fabric_id: body.fabric_id || '',
        fabric_name: body.fabric_name || 'Fabric Purchase',
        supplier: body.supplier || 'Supplier',
        amount: Number(body.amount) || 0,
        mode: body.mode || 'Cash',
        notes: (body.notes || 'Fabric purchase payment').trim(),
      };
      fabricPayments.unshift(newPay);
      await writeStore(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, fabricPayments);
      await logAudit(req, {
        action: 'PAYMENT',
        entity_type: 'fabric_payment',
        entity_id: newPay.id,
        label: `${newPay.id} → ${newPay.supplier}`,
        details: `₹${newPay.amount} (${newPay.mode}) · ${newPay.fabric_name}`,
      });
      return NextResponse.json({ success: true, payment: newPay });
    }

    const fabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
    const purchaseDate = body.date || new Date().toISOString().slice(0, 10);
    const creditDays = Math.max(0, Number(body.credit_days ?? 30) || 0);
    let dueDate = (body.due_date || '').trim();
    if (!dueDate) {
      const d = new Date(purchaseDate);
      if (!Number.isNaN(d.getTime())) {
        d.setDate(d.getDate() + creditDays);
        dueDate = d.toISOString().slice(0, 10);
      }
    }

    const stockStatus = body.stock_status === 'in_transit' ? 'in_transit' : 'received';
    const billType: 'gst' | 'kacha' = body.bill_type === 'gst' ? 'gst' : 'kacha';
    const gstPercent = billType === 'gst' ? Math.max(0, Number(body.gst_percent) || 0) : 0;
    const initPayAmount = Math.max(0, Number(body.initial_payment_amount) || 0);
    const initPayMode = String(body.initial_payment_mode || 'Cash').trim();
    const initPayNotes = String(body.initial_payment_notes || '').trim();

    if (initPayAmount > 0 && !isOwner && !auth.session.canPay) {
      return NextResponse.json({ success: false, error: 'Payment permission required to record advance/payment.' }, { status: 403 });
    }

    // Multi-item / Set-wise bill support
    if (Array.isArray(body.items) && body.items.length > 0) {
      const baseTs = Date.now().toString().slice(-5);
      const created: any[] = [];
      body.items.forEach((it: any, idx: number) => {
        const p = Number(it.purchased_mtr) || 0;
        const r = Number(it.rate_per_mtr) || 0;
        const u = ['mtr', 'kg', 'yards'].includes(it.unit) ? it.unit : 'mtr';
        if (!String(it.fabric_name || '').trim() || p <= 0) return;
        const subtotal = p * r;
        const gstAmt = billType === 'gst' ? Math.round(subtotal * gstPercent) / 100 : 0;
        const item = {
          id: `FAB-${baseTs}-${idx + 1}`,
          date: purchaseDate,
          due_date: dueDate,
          credit_days: creditDays,
          stock_status: stockStatus,
          received_date: stockStatus === 'received' ? purchaseDate : '',
          fabric_name: String(it.fabric_name).trim(),
          supplier: (body.supplier || '').trim(),
          supplier_id: body.supplier_id || '',
          unit: u,
          purchased_mtr: p,
          rate_per_mtr: r,
          subtotal_cost: subtotal,
          bill_type: billType,
          gst_percent: gstPercent,
          gst_amount: gstAmt,
          total_cost: subtotal + gstAmt,
          notes: (it.notes || body.notes || '').trim(),
        };
        created.push(item);
      });
      if (created.length === 0) {
        return NextResponse.json({ success: false, error: 'Add at least 1 valid fabric item with quantity > 0' }, { status: 400 });
      }
      fabrics.unshift(...created.reverse());
      await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);

      // Record optional immediate/advance payment distributed across created items
      const recordedPayments: any[] = [];
      if (initPayAmount > 0) {
        const fabricPayments = await readStore<any[]>(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, []);
        let nextSerial = fabricPayments.reduce((max, p) => Math.max(max, Number(p.serial_no) || 0), 0) + 1;
        let remainingToAllocate = initPayAmount;
        // Allocate in original item order
        const orderedCreated = [...created].reverse();
        for (let i = 0; i < orderedCreated.length && remainingToAllocate > 0; i++) {
          const item = orderedCreated[i];
          const isLast = i === orderedCreated.length - 1;
          const alloc = isLast
            ? Math.round(remainingToAllocate * 100) / 100
            : Math.min(remainingToAllocate, Number(item.total_cost) || remainingToAllocate);
          if (alloc <= 0) continue;
          const newPay = {
            id: `FPAY-${String(nextSerial).padStart(3, '0')}`,
            serial_no: nextSerial,
            date: purchaseDate,
            fabric_id: item.id,
            fabric_name: item.fabric_name,
            supplier: item.supplier || 'Supplier',
            amount: alloc,
            mode: initPayMode,
            notes: initPayNotes || (stockStatus === 'in_transit' ? 'Advance on Upcoming fabric' : 'Payment at fabric purchase'),
          };
          fabricPayments.unshift(newPay);
          recordedPayments.push(newPay);
          nextSerial += 1;
          remainingToAllocate -= alloc;
        }
        await writeStore(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, fabricPayments);
        await logAudit(req, {
          action: 'PAYMENT',
          entity_type: 'fabric_payment',
          entity_id: recordedPayments[0]?.id || created[0].id,
          label: `Fabric Purchase Payment → ${body.supplier || 'Vendor'}`,
          details: `₹${initPayAmount} (${initPayMode}) on ${billType === 'gst' ? `GST ${gstPercent}%` : 'Kacha'} bill`,
        });
      }

      await logAudit(req, {
        action: 'CREATE',
        entity_type: 'fabric',
        entity_id: created[0].id,
        label: `${created.length} Fabric Item(s) · ${body.supplier || 'Vendor'}`,
        details: `${billType === 'gst' ? `GST ${gstPercent}%` : 'Kacha'} · ` + created.map((c) => `${c.fabric_name} (${c.purchased_mtr} ${c.unit} @ ₹${c.rate_per_mtr})`).join(', '),
      });
      return NextResponse.json({ success: true, fabrics: created, count: created.length, payments: recordedPayments });
    }

    const purchased = Number(body.purchased_mtr) || 0;
    const rate = Number(body.rate_per_mtr) || 0;
    const unit = ['mtr', 'kg', 'yards'].includes(body.unit) ? body.unit : 'mtr';
    const singleSubtotal = purchased * rate;
    const singleGstAmt = billType === 'gst' ? Math.round(singleSubtotal * gstPercent) / 100 : 0;
    const newFabric = {
      id: `FAB-${Date.now().toString().slice(-5)}`,
      date: purchaseDate,
      due_date: dueDate,
      credit_days: creditDays,
      stock_status: stockStatus,
      received_date: stockStatus === 'received' ? purchaseDate : '',
      fabric_name: (body.fabric_name || 'Fabric Roll').trim(),
      supplier: (body.supplier || '').trim(),
      supplier_id: body.supplier_id || '',
      unit,
      purchased_mtr: purchased,
      rate_per_mtr: rate,
      subtotal_cost: singleSubtotal,
      bill_type: billType,
      gst_percent: gstPercent,
      gst_amount: singleGstAmt,
      total_cost: singleSubtotal + singleGstAmt,
      notes: (body.notes || '').trim(),
    };

    fabrics.unshift(newFabric);
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    if (initPayAmount > 0) {
      const fabricPayments = await readStore<any[]>(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, []);
      const nextSerial = fabricPayments.reduce((max, p) => Math.max(max, Number(p.serial_no) || 0), 0) + 1;
      fabricPayments.unshift({
        id: `FPAY-${String(nextSerial).padStart(3, '0')}`,
        serial_no: nextSerial,
        date: purchaseDate,
        fabric_id: newFabric.id,
        fabric_name: newFabric.fabric_name,
        supplier: newFabric.supplier || 'Supplier',
        amount: initPayAmount,
        mode: initPayMode,
        notes: initPayNotes || (stockStatus === 'in_transit' ? 'Advance on Upcoming fabric' : 'Payment at fabric purchase'),
      });
      await writeStore(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, fabricPayments);
    }
    await logAudit(req, {
      action: 'CREATE',
      entity_type: 'fabric',
      entity_id: newFabric.id,
      label: `${newFabric.fabric_name} (${newFabric.supplier || 'Vendor'})`,
      details: `${newFabric.purchased_mtr} ${newFabric.unit} @ ₹${newFabric.rate_per_mtr} (${billType === 'gst' ? `GST ${gstPercent}%` : 'Kacha'}, ${newFabric.stock_status})`,
    });
    return NextResponse.json({ success: true, fabric: newFabric });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireEdit: true });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const fabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
    const idx = fabrics.findIndex((f: any) => f.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Fabric entry not found' }, { status: 404 });
    }
    const purchased = body.purchased_mtr !== undefined ? Number(body.purchased_mtr) : fabrics[idx].purchased_mtr;
    const rate = body.rate_per_mtr !== undefined ? Number(body.rate_per_mtr) : fabrics[idx].rate_per_mtr;
    const billType: 'gst' | 'kacha' = (body.bill_type ?? fabrics[idx].bill_type) === 'gst' ? 'gst' : 'kacha';
    const gstPercent = billType === 'gst' ? Math.max(0, Number(body.gst_percent ?? fabrics[idx].gst_percent) || 0) : 0;
    const subtotalCost = purchased * rate;
    const gstAmount = billType === 'gst' ? Math.round(subtotalCost * gstPercent) / 100 : 0;
    const nextStockStatus = body.stock_status ?? fabrics[idx].stock_status;
    let nextDueDate = body.due_date ?? fabrics[idx].due_date;
    if (fabrics[idx].stock_status === 'in_transit' && nextStockStatus === 'received' && !body.due_date) {
      const creditDays = Math.max(0, Number(body.credit_days ?? fabrics[idx].credit_days ?? 30) || 0);
      const baseDate = new Date(body.received_date || new Date().toISOString().slice(0, 10));
      if (!Number.isNaN(baseDate.getTime())) {
        baseDate.setDate(baseDate.getDate() + creditDays);
        nextDueDate = baseDate.toISOString().slice(0, 10);
      }
    }
    fabrics[idx] = {
      ...fabrics[idx],
      ...body,
      purchased_mtr: purchased,
      rate_per_mtr: rate,
      subtotal_cost: subtotalCost,
      bill_type: billType,
      gst_percent: gstPercent,
      gst_amount: gstAmount,
      total_cost: subtotalCost + gstAmount,
      due_date: nextDueDate,
    };
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    return NextResponse.json({ success: true, fabric: fabrics[idx] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireDelete: true });
  if (auth.error) return auth.error;
  try {
    const { searchParams } = new URL(req.url);
    const paymentId = searchParams.get('payment_id');
    const grId = searchParams.get('gr_id');
    const vendorId = searchParams.get('vendor_id');
    const id = searchParams.get('id');

    if (paymentId) {
      const all = await readStore<any[]>(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, []);
      const target = all.find((p: any) => p.id === paymentId);
      if (target) {
        await moveToTrash(req, {
          entity_type: 'fabric_payment',
          entity_id: target.id,
          label: `Fabric Payment ${target.id} · ₹${target.amount} → ${target.supplier}`,
          store_key: FABRIC_PAYMENTS_KEY,
          store_file: FABRIC_PAYMENTS_FILE,
          data: target,
        });
      }
      const fabricPayments = all.filter((p: any) => p.id !== paymentId);
      await writeStore(FABRIC_PAYMENTS_KEY, FABRIC_PAYMENTS_FILE, fabricPayments);
      return NextResponse.json({ success: true });
    }

    if (grId) {
      const all = await readStore<any[]>(FABRIC_GRS_KEY, FABRIC_GRS_FILE, []);
      const target = all.find((g: any) => g.id === grId);
      if (target) {
        await moveToTrash(req, {
          entity_type: 'fabric_gr',
          entity_id: target.id,
          label: `Fabric GR ${target.id} · ${target.fabric_name} (${target.gr_qty} ${target.unit})`,
          store_key: FABRIC_GRS_KEY,
          store_file: FABRIC_GRS_FILE,
          data: target,
        });
      }
      const fabricGrs = all.filter((g: any) => g.id !== grId);
      await writeStore(FABRIC_GRS_KEY, FABRIC_GRS_FILE, fabricGrs);
      return NextResponse.json({ success: true });
    }

    if (vendorId) {
      const all = await readStore<any[]>(FABRIC_VENDORS_KEY, FABRIC_VENDORS_FILE, []);
      const target = all.find((v: any) => v.id === vendorId);
      if (target) {
        await moveToTrash(req, {
          entity_type: 'fabric_vendor',
          entity_id: target.id,
          label: `Vendor: ${target.name}`,
          store_key: FABRIC_VENDORS_KEY,
          store_file: FABRIC_VENDORS_FILE,
          data: target,
        });
      }
      const vendors = all.filter((v: any) => v.id !== vendorId);
      await writeStore(FABRIC_VENDORS_KEY, FABRIC_VENDORS_FILE, vendors);
      return NextResponse.json({ success: true });
    }

    const allFabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
    const targetFab = allFabrics.find((f: any) => f.id === id);
    if (targetFab) {
      await moveToTrash(req, {
        entity_type: 'fabric',
        entity_id: targetFab.id,
        label: `Fabric: ${targetFab.fabric_name} (${targetFab.purchased_mtr} ${targetFab.unit || 'mtr'} · ${targetFab.supplier || ''})`,
        store_key: FABRIC_KEY,
        store_file: FABRIC_FILE,
        data: targetFab,
      });
    }
    const fabrics = allFabrics.filter((f: any) => f.id !== id);
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
