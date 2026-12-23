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
      const workerLots = lots.filter((l: any) =>
        isCuttingMaster
          ? l.master?.toUpperCase() === w.name?.toUpperCase()
          : l.worker_id === w.id || l.worker_name?.toUpperCase() === w.name?.toUpperCase()
      );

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
      const totalPendingPcs = Math.max(0, totalGiven - (totalReceived + totalRejection + totalShortage));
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
      const totalPaid = workerPayments.reduce((acc: number, p: any) => acc + (Number(p.amount) || 0), 0);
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
        pending_balance: pendingBalance,
        lots_count: workerLots.length,
      };
    });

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
    const nextSerial = payments.reduce((max, p) => Math.max(max, Number(p.serial_no) || 0), 0) + 1;
    const newPayment = {
      id: `PAY-${String(nextSerial).padStart(3, '0')}`,
      serial_no: nextSerial,
      date: body.date || new Date().toISOString().slice(0, 10),
      worker_id: body.worker_id,
      worker_name: body.worker_name,
      amount: Number(body.amount) || 0,
      mode: body.mode || 'Cash',
      notes: body.notes || 'Contractor job-work payment',
    };

    payments.unshift(newPayment);
    await writeStore(PAYMENTS_KEY, 'payments.json', payments);
    await logAudit(req, {
      action: 'PAYMENT',
      entity_type: 'payment',
      entity_id: newPayment.id,
      label: `${newPayment.id} → ${newPayment.worker_name}`,
      details: `₹${newPayment.amount} (${newPayment.mode}) · ${newPayment.notes}`,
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
