import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const KEY = 'jobwork:rejections';
const FILE = 'rejections.json';
const LOTS_KEY = 'jobwork:lots';
const LOTS_FILE = 'lots.json';

export async function GET(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'] });
  if (auth.error) return auth.error;
  try {
    const [batches, lots] = await Promise.all([
      readStore<any[]>(KEY, FILE, []),
      readStore<any[]>(LOTS_KEY, LOTS_FILE, []),
    ]);

    const sourceLots = lots
      .filter((l: any) => (Number(l.rejection_qty) || 0) > 0)
      .map((l: any) => ({
        lot_no: l.lot_no,
        date: l.date || '',
        code: l.code || '',
        size: l.size || '',
        worker_name: l.worker_name || 'Unknown',
        rejection_qty: Number(l.rejection_qty) || 0,
      }))
      .sort((a: any, b: any) => Number(b.lot_no) - Number(a.lot_no));

    const totalRejectionIn = sourceLots.reduce((s: number, l: any) => s + l.rejection_qty, 0);
    const totalIssuedToMaster = batches.reduce((s: number, b: any) => s + (Number(b.issued_qty) || 0), 0);
    const totalFixed = batches.reduce((s: number, b: any) => s + (Number(b.fixed_qty) || 0), 0);
    const totalScrap = batches.reduce((s: number, b: any) => s + (Number(b.scrap_qty) || 0), 0);
    const pendingToSend = Math.max(0, totalRejectionIn - totalIssuedToMaster);
    const withMaster = Math.max(0, totalIssuedToMaster - totalFixed - totalScrap);

    return NextResponse.json({
      success: true,
      batches,
      sourceLots,
      summary: {
        totalRejectionIn,
        totalIssuedToMaster,
        totalFixed,
        totalScrap,
        pendingToSend,
        withMaster,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireEdit: true });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const batches = await readStore<any[]>(KEY, FILE, []);

    if (body.action === 'issue_to_master') {
      const issuedQty = Math.max(0, Number(body.issued_qty) || 0);
      const masterName = String(body.master_name || '').trim();
      if (!masterName || issuedQty <= 0) {
        return NextResponse.json(
          { success: false, error: 'Master name and quantity > 0 are required' },
          { status: 400 }
        );
      }
      const nextSerial =
        batches.reduce((max: number, b: any) => Math.max(max, Number(b.serial_no) || 0), 0) + 1;
      const batch = {
        id: `REJ-${String(nextSerial).padStart(3, '0')}`,
        serial_no: nextSerial,
        date: body.date || new Date().toISOString().slice(0, 10),
        master_name: masterName,
        issued_qty: issuedQty,
        fixed_qty: 0,
        scrap_qty: 0,
        part_swap_note: String(body.part_swap_note || '').trim(),
        received_date: '',
        status: 'with_master',
      };
      batches.unshift(batch);
      await writeStore(KEY, FILE, batches);
      await logAudit(req, {
        action: 'CREATE',
        entity_type: 'rejection_batch',
        entity_id: batch.id,
        label: `${batch.id} → ${batch.master_name} (${batch.issued_qty} pcs)`,
        details: batch.part_swap_note || 'Issued alteration/rejection pieces to master',
      });
      return NextResponse.json({ success: true, batch });
    }

    if (body.action === 'receive_repaired') {
      const id = String(body.id || '');
      const idx = batches.findIndex((b: any) => b.id === id);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: 'Rejection batch not found' }, { status: 404 });
      }
      const addFixed = Math.max(0, Number(body.add_fixed_qty) || 0);
      const addScrap = Math.max(0, Number(body.add_scrap_qty) || 0);
      if (addFixed === 0 && addScrap === 0) {
        return NextResponse.json({ success: false, error: 'Enter fixed or scrap qty > 0' }, { status: 400 });
      }
      const curr = batches[idx];
      const nextFixed = (Number(curr.fixed_qty) || 0) + addFixed;
      const nextScrap = (Number(curr.scrap_qty) || 0) + addScrap;
      const issued = Number(curr.issued_qty) || 0;
      batches[idx] = {
        ...curr,
        fixed_qty: nextFixed,
        scrap_qty: nextScrap,
        received_date: body.received_date || new Date().toISOString().slice(0, 10),
        status: nextFixed + nextScrap >= issued ? 'completed' : 'with_master',
      };
      await writeStore(KEY, FILE, batches);
      await logAudit(req, {
        action: 'RECEIVE',
        entity_type: 'rejection_batch',
        entity_id: id,
        label: `${id} (${curr.master_name})`,
        details: `Received fixed: ${addFixed}, scrap: ${addScrap}`,
      });
      return NextResponse.json({ success: true, batch: batches[idx] });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireDelete: true });
  if (auth.error) return auth.error;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const batches = await readStore<any[]>(KEY, FILE, []);
    const target = batches.find((b: any) => b.id === id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Rejection batch not found' }, { status: 404 });
    }
    const next = batches.filter((b: any) => b.id !== id);
    await writeStore(KEY, FILE, next);
    await logAudit(req, {
      action: 'DELETE',
      entity_type: 'rejection_batch',
      entity_id: target.id,
      label: `${target.id} (${target.master_name})`,
      details: `Deleted rejection repair batch (${target.issued_qty} pcs)`,
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
