import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const LOTS_KEY = 'jobwork:lots';
const LOTS_FILE = 'lots.json';
const RECEIPTS_KEY = 'jobwork:receive_receipts';
const RECEIPTS_FILE = 'receive_receipts.json';

export async function GET(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const [lots, receipts] = await Promise.all([
      readStore<any[]>(LOTS_KEY, LOTS_FILE, []),
      readStore<any[]>(RECEIPTS_KEY, RECEIPTS_FILE, []),
    ]);

    const pendingLots = lots
      .filter((l: any) => l.approval_status === 'pending_approval')
      .sort((a: any, b: any) => Number(b.lot_no) - Number(a.lot_no));

    const pendingReceipts = receipts.filter((r: any) => r.approval_status === 'pending_approval');

    return NextResponse.json({
      success: true,
      pendingLots,
      pendingReceipts,
      totalPending: pendingLots.length + pendingReceipts.length,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const action = body.action;

    if (action === 'approve_lot' || action === 'reject_lot') {
      const lotNo = Number(body.lot_no);
      const lots = await readStore<any[]>(LOTS_KEY, LOTS_FILE, []);
      const idx = lots.findIndex((l: any) => Number(l.lot_no) === lotNo);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: `Lot #${lotNo} not found` }, { status: 404 });
      }
      const nextStatus = action === 'approve_lot' ? 'approved' : 'rejected';
      lots[idx] = {
        ...lots[idx],
        approval_status: nextStatus,
        approved_at: new Date().toISOString(),
        approved_by: auth.session.name,
        ...(body.cutting_rate !== undefined ? { cutting_rate: Number(body.cutting_rate) || 0 } : {}),
      };
      await writeStore(LOTS_KEY, LOTS_FILE, lots);
      await logAudit(req, {
        action: action === 'approve_lot' ? 'EDIT' : 'DELETE',
        entity_type: 'lot',
        entity_id: lotNo,
        label: `Lot #${lotNo} (${lots[idx].code || ''})`,
        details: `Owner ${nextStatus} cutting entry by ${lots[idx].master || 'Master'}`,
      });
      return NextResponse.json({ success: true, lot: lots[idx] });
    }

    if (action === 'approve_receipt' || action === 'reject_receipt') {
      const receiptId = String(body.receipt_id || '');
      const receipts = await readStore<any[]>(RECEIPTS_KEY, RECEIPTS_FILE, []);
      const rIdx = receipts.findIndex((r: any) => r.id === receiptId);
      if (rIdx === -1) {
        return NextResponse.json({ success: false, error: `Receipt ${receiptId} not found` }, { status: 404 });
      }
      const rec = receipts[rIdx];
      if (rec.approval_status !== 'pending_approval') {
        return NextResponse.json({ success: false, error: 'Receipt already processed' }, { status: 400 });
      }

      if (action === 'reject_receipt') {
        receipts[rIdx] = {
          ...rec,
          approval_status: 'rejected',
          approved_at: new Date().toISOString(),
          approved_by: auth.session.name,
        };
        await writeStore(RECEIPTS_KEY, RECEIPTS_FILE, receipts);
        await logAudit(req, {
          action: 'DELETE',
          entity_type: 'receive_receipt',
          entity_id: rec.id,
          label: `${rec.id} (Lot #${rec.lot_no})`,
          details: `Owner rejected warehouse receive entry`,
        });
        return NextResponse.json({ success: true, receipt: receipts[rIdx] });
      }

      // Apply the warehouse receive entry to the lot
      const lots = await readStore<any[]>(LOTS_KEY, LOTS_FILE, []);
      const lIdx = lots.findIndex((l: any) => Number(l.lot_no) === Number(rec.lot_no));
      if (lIdx === -1) {
        return NextResponse.json({ success: false, error: `Lot #${rec.lot_no} not found` }, { status: 404 });
      }
      const lot = lots[lIdx];
      const given = Number(lot.given_qty ?? lot.pieces) || 0;
      const curRec = Number(lot.received_qty ?? 0) || 0;
      const curRej = Number(lot.rejection_qty ?? 0) || 0;
      const curShort = Number(lot.shortage_qty ?? 0) || 0;
      const pending = Math.max(0, given - (curRec + curRej + curShort));

      const addRecd = Math.max(0, Number(rec.good_recd) || 0);
      const addRej = Math.max(0, Number(rec.rejection) || 0);
      const addShort = Math.max(0, Number(rec.shortage) || 0);
      const totalAdd = addRecd + addRej + addShort;
      if (totalAdd > pending) {
        return NextResponse.json(
          { success: false, error: `Total (${totalAdd} pcs) exceeds current pending (${pending} pcs) on Lot #${rec.lot_no}.` },
          { status: 400 }
        );
      }

      const nextReceived = curRec + addRecd;
      const nextRejection = curRej + addRej;
      const nextShortage = curShort + addShort;
      const loc = rec.receive_location === 'Shop' ? 'Shop' : 'Warehouse';
      const prevWh = lot.warehouse_recd_qty !== undefined ? Number(lot.warehouse_recd_qty) || 0 : curRec;
      const prevShop = lot.shop_recd_qty !== undefined ? Number(lot.shop_recd_qty) || 0 : 0;

      lot.given_qty = given;
      lot.received_qty = nextReceived;
      lot.warehouse_recd_qty = prevWh + (loc === 'Warehouse' ? addRecd : 0);
      lot.shop_recd_qty = prevShop + (loc === 'Shop' ? addRecd : 0);
      lot.received_location = loc;
      lot.rejection_qty = nextRejection;
      lot.shortage_qty = nextShortage;
      lot.received_date = rec.date || new Date().toISOString().slice(0, 10);
      lot.wage_earned = nextReceived * (Number(lot.stitching_rate) || 0);
      lot.status =
        nextReceived + nextRejection + nextShortage >= given
          ? 'verified'
          : nextReceived > 0
          ? 'stitching'
          : 'cutting';

      lots[lIdx] = lot;
      receipts[rIdx] = {
        ...rec,
        approval_status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: auth.session.name,
        pending_after: Math.max(0, given - (nextReceived + nextRejection + nextShortage)),
        wage_this_receipt: addRecd * (Number(lot.stitching_rate) || 0),
      };

      await Promise.all([
        writeStore(LOTS_KEY, LOTS_FILE, lots),
        writeStore(RECEIPTS_KEY, RECEIPTS_FILE, receipts),
      ]);
      await logAudit(req, {
        action: 'RECEIVE',
        entity_type: 'receive_receipt',
        entity_id: rec.id,
        label: `${rec.id} (Lot #${rec.lot_no})`,
        details: `Owner approved warehouse receive: +${addRecd} good, +${addRej} rej, +${addShort} short (${loc})`,
      });
      return NextResponse.json({ success: true, lot, receipt: receipts[rIdx] });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
