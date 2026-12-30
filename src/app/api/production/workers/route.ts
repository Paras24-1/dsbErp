import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit, moveToTrash } from '@/lib/audit';

const WORKERS_KEY = 'jobwork:workers';
const LOTS_KEY = 'jobwork:lots';
const PAYMENTS_KEY = 'jobwork:payments';

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  try {
    const [workers, lots, payments] = await Promise.all([
      readStore<any[]>(WORKERS_KEY, 'workers.json', []),
      readStore<any[]>(LOTS_KEY, 'lots.json', []),
      readStore<any[]>(PAYMENTS_KEY, 'payments.json', []),
    ]);

    // Ensure every contractor has a 4-digit View-Only Login PIN (3001, 3002, ...)
    let pinUpdated = false;
    const usedPins = new Set(workers.map((w: any) => String(w.pin || '')).filter(Boolean));
    let nextPinNum = 3001;
    for (const w of workers) {
      if (!w.pin) {
        while (usedPins.has(String(nextPinNum))) nextPinNum += 1;
        w.pin = String(nextPinNum);
        usedPins.add(w.pin);
        pinUpdated = true;
      }
    }
    if (pinUpdated) {
      await writeStore(WORKERS_KEY, 'workers.json', workers);
    }

    const workerStats = workers.map((w: any) => {
      const isCuttingMaster = String(w.role || '').toLowerCase().includes('cutting');
      const wNameNorm = String(w.name || '').trim().toUpperCase();
      const workerLots = lots.filter((l: any) => {
        if (l.approval_status === 'pending_approval' || l.approval_status === 'rejected') return false;
        return isCuttingMaster
          ? String(l.master || '').trim().toUpperCase() === wNameNorm
          : l.worker_id === w.id || String(l.worker_name || '').trim().toUpperCase() === wNameNorm;
      });

      const totalGiven = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.given_qty ?? l.pieces) || 0),
        0
      );
      const totalReceived = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.received_qty ?? l.pieces) || 0),
        0
      );
      const totalRejection = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.rejection_qty) || 0),
        0
      );
      const totalShortage = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.shortage_qty) || 0),
        0
      );
      const totalPendingPcs = isCuttingMaster
        ? 0
        : Math.max(0, totalGiven - (totalReceived + totalRejection + totalShortage));
      const grossEarned = isCuttingMaster
        ? workerLots.reduce(
            (acc: number, l: any) =>
              acc + (Number(l.given_qty ?? l.pieces) || 0) * (Number(l.cutting_rate) || 0),
            0
          )
        : workerLots.reduce(
            (acc: number, l: any) => acc + (Number(l.wage_earned) || 0),
            0
          );

      const workerPayments = payments.filter(
        (p: any) => p.worker_id === w.id || p.worker_name === w.name
      );
      const isDeduction = (p: any) => p.entry_type === 'deduction' || String(p.mode || '').toLowerCase() === 'deduction';
      const totalDeductions = workerPayments
        .filter(isDeduction)
        .reduce((acc: number, p: any) => acc + (Number(p.amount) || 0), 0);
      const totalCashBankPaid = workerPayments
        .filter((p: any) => !isDeduction(p))
        .reduce((acc: number, p: any) => acc + (Number(p.amount) || 0), 0);
      const totalPaid = totalCashBankPaid + totalDeductions;
      const pendingBalance = grossEarned - totalPaid;

      const { pin, ...safeWorker } = w;
      return {
        ...safeWorker,
        ...(auth.session.role === 'owner' ? { pin } : {}),
        total_pieces: totalGiven,
        total_given: totalGiven,
        total_received: totalReceived,
        total_pending_pcs: totalPendingPcs,
        gross_earned: grossEarned,
        total_paid: totalPaid,
        total_cash_bank_paid: totalCashBankPaid,
        total_deductions: totalDeductions,
        pending_balance: pendingBalance,
        lots_count: workerLots.length,
      };
    });

    // Security: Cutting Master only receives their own balance & payment history
    if (auth.session.role === 'cutting_master') {
      const mNorm = String(auth.session.name || '').trim().toUpperCase();
      const myStat = workerStats.filter((w: any) => String(w.name || '').trim().toUpperCase() === mNorm);
      const myPayments = payments.filter((p: any) => String(p.worker_name || '').trim().toUpperCase() === mNorm);
      return NextResponse.json({ success: true, workers: myStat, payments: myPayments });
    }

    return NextResponse.json({ success: true, workers: workerStats, payments });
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
    if (body.action === 'add_contractor' || body.action === 'update_contractor') {
      if (!isOwner && !auth.session.canEdit) {
        return NextResponse.json({ success: false, error: 'Edit permission required.' }, { status: 403 });
      }
    } else if (!isOwner && !auth.session.canPay) {
      return NextResponse.json({ success: false, error: 'Payment permission required.' }, { status: 403 });
    }

    if (body.action === 'update_contractor') {
      const workers = await readStore<any[]>(WORKERS_KEY, 'workers.json', []);
      const idx = workers.findIndex((w: any) => w.id === body.id);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: 'Contractor not found' }, { status: 404 });
      }
      const nextName = body.name !== undefined ? String(body.name).trim() : workers[idx].name;
      const nextPhone = body.phone !== undefined ? String(body.phone).trim() : workers[idx].phone;
      const nextRole = body.role !== undefined ? String(body.role).trim() : workers[idx].role;
      const nextHindi = body.hindi_name !== undefined ? String(body.hindi_name).trim() : workers[idx].hindi_name;
      workers[idx] = {
        ...workers[idx],
        name: nextName || workers[idx].name,
        phone: nextPhone,
        role: nextRole || workers[idx].role,
        hindi_name: nextHindi,
      };
      await writeStore(WORKERS_KEY, 'workers.json', workers);
      await logAudit(req, {
        action: 'EDIT',
        entity_type: 'contractor',
        entity_id: workers[idx].id,
        label: workers[idx].name,
        details: `Updated contractor (phone: ${nextPhone || '—'})`,
      });
      return NextResponse.json({ success: true, contractor: workers[idx] });
    }

    if (body.action === 'add_contractor') {
      const workers = await readStore<any[]>(WORKERS_KEY, 'workers.json', []);
      const usedPins = new Set(workers.map((w: any) => String(w.pin || '')).filter(Boolean));
      let autoPin = String(body.pin || '').trim();
      if (!autoPin) {
        let p = 3001 + workers.length;
        while (usedPins.has(String(p))) p += 1;
        autoPin = String(p);
      }
      const roleType = String(body.role || 'Stitching').trim();
      const loc = (body.location || 'Ludhiana').trim();
      const isStitching = roleType.toLowerCase().includes('stitch') || roleType.toLowerCase().includes('job-work');
      const newContractor = {
        id: `C${String(workers.length + 1).padStart(2, '0')}-${Date.now().toString().slice(-3)}`,
        name: (body.name || 'New Contractor').trim(),
        hindi_name: isStitching ? `${body.tailor_count || 8} Tailors · ${loc}` : `${roleType} · ${loc}`,
        role: roleType,
        tailor_count: isStitching ? (Number(body.tailor_count) || 8) : (Number(body.tailor_count) || 1),
        phone: body.phone || '',
        pin: autoPin,
      };
      workers.push(newContractor);
      await writeStore(WORKERS_KEY, 'workers.json', workers);
      await logAudit(req, {
        action: 'CREATE',
        entity_type: 'contractor',
        entity_id: newContractor.id,
        label: newContractor.name,
        details: `${newContractor.role || 'Contractor'} · ${newContractor.hindi_name || ''}`,
      });
      return NextResponse.json({ success: true, contractor: newContractor });
    }

    const payments = await readStore<any[]>(PAYMENTS_KEY, 'payments.json', []);
    const isDeductionEntry = body.entry_type === 'deduction' || String(body.mode || '').toLowerCase() === 'deduction';
    const nextSerial = payments.reduce((max, p) => Math.max(max, Number(p.serial_no) || 0), 0) + 1;

    let deductionItems: { panni: number; tag: number; label: number; other: number } | undefined;
    let computedAmount = Number(body.amount) || 0;
    let finalNotes = String(body.notes || '').trim();

    if (isDeductionEntry) {
      const di = body.deduction_items || {};
      const panni = Math.max(0, Number(di.panni) || 0);
      const tag = Math.max(0, Number(di.tag) || 0);
      const label = Math.max(0, Number(di.label) || 0);
      const other = Math.max(0, Number(di.other) || 0);
      const sumItems = panni + tag + label + other;
      if (sumItems > 0) {
        computedAmount = sumItems;
        deductionItems = { panni, tag, label, other };
        const parts: string[] = [];
        if (panni > 0) parts.push(`Panni ₹${panni.toLocaleString('en-IN')}`);
        if (tag > 0) parts.push(`Tag ₹${tag.toLocaleString('en-IN')}`);
        if (label > 0) parts.push(`Label ₹${label.toLocaleString('en-IN')}`);
        if (other > 0) parts.push(`Other ₹${other.toLocaleString('en-IN')}`);
        finalNotes = finalNotes ? `Deduction: ${parts.join(', ')} · ${finalNotes}` : `Deduction: ${parts.join(', ')}`;
      } else if (!finalNotes) {
        finalNotes = 'Panni / Tag / Label Deduction';
      }
    } else if (!finalNotes) {
      finalNotes = 'Contractor job-work payment';
    }

    if (computedAmount <= 0) {
      return NextResponse.json({ success: false, error: 'Enter amount greater than 0' }, { status: 400 });
    }

    const newPayment = {
      id: `${isDeductionEntry ? 'DED' : 'PAY'}-${String(nextSerial).padStart(3, '0')}`,
      serial_no: nextSerial,
      entry_type: isDeductionEntry ? 'deduction' : 'payment',
      date: body.date || new Date().toISOString().slice(0, 10),
      worker_id: body.worker_id,
      worker_name: body.worker_name,
      amount: computedAmount,
      mode: isDeductionEntry ? 'Deduction' : (body.mode || 'Cash'),
      ...(deductionItems ? { deduction_items: deductionItems } : {}),
      notes: finalNotes,
    };

    payments.unshift(newPayment);
    await writeStore(PAYMENTS_KEY, 'payments.json', payments);
    await logAudit(req, {
      action: 'PAYMENT',
      entity_type: 'payment',
      entity_id: newPayment.id,
      label: `${newPayment.id} → ${newPayment.worker_name}`,
      details: `${isDeductionEntry ? 'Deduction' : 'Paid'} ₹${newPayment.amount} (${newPayment.mode}) · ${newPayment.notes}`,
    });

    return NextResponse.json({ success: true, payment: newPayment });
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
    const contractorId = searchParams.get('contractor_id');

    if (paymentId) {
      const allPayments = await readStore<any[]>(PAYMENTS_KEY, 'payments.json', []);
      const target = allPayments.find((p: any) => p.id === paymentId);
      if (target) {
        await moveToTrash(req, {
          entity_type: 'payment',
          entity_id: target.id,
          label: `Payment ${target.id} · ₹${target.amount} → ${target.worker_name}`,
          store_key: PAYMENTS_KEY,
          store_file: 'payments.json',
          data: target,
        });
      }
      const payments = allPayments.filter((p: any) => p.id !== paymentId);
      await writeStore(PAYMENTS_KEY, 'payments.json', payments);
      return NextResponse.json({ success: true });
    }

    if (contractorId) {
      const allWorkers = await readStore<any[]>(WORKERS_KEY, 'workers.json', []);
      const target = allWorkers.find((w: any) => w.id === contractorId);
      if (target) {
        await moveToTrash(req, {
          entity_type: 'contractor',
          entity_id: target.id,
          label: `Contractor: ${target.name} (${target.role || 'Stitching'})`,
          store_key: WORKERS_KEY,
          store_file: 'workers.json',
          data: target,
        });
      }
      const workers = allWorkers.filter((w: any) => w.id !== contractorId);
      await writeStore(WORKERS_KEY, 'workers.json', workers);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
