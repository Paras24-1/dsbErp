import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const lotsFilePath = path.join(process.cwd(), 'src/data/production/lots.json');

function getLots() {
  if (!fs.existsSync(lotsFilePath)) return [];
  const raw = fs.readFileSync(lotsFilePath, 'utf-8');
  return JSON.parse(raw);
}

function saveLots(lots: any[]) {
  fs.writeFileSync(lotsFilePath, JSON.stringify(lots, null, 2));
}

export async function GET() {
  try {
    const lots = getLots();
    return NextResponse.json({ success: true, lots });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const existing = getLots();

    if (Array.isArray(body.lots)) {
      const normalized = body.lots.map((l: any) => ({
        ...l,
        given_qty: Number(l.given_qty ?? l.pieces) || 0,
        received_qty: Number(l.received_qty ?? 0) || 0,
      }));
      const newLots = [...normalized, ...existing];
      saveLots(newLots);
      return NextResponse.json({ success: true, count: normalized.length });
    } else {
      const single = {
        ...body,
        given_qty: Number(body.given_qty ?? body.pieces) || 0,
        received_qty: Number(body.received_qty ?? 0) || 0,
      };
      const updated = [single, ...existing];
      saveLots(updated);
      return NextResponse.json({ success: true, lot: single });
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { lot_no, add_received_qty } = body;
    const lots = getLots();

    const idx = lots.findIndex((l: any) => Number(l.lot_no) === Number(lot_no));
    if (idx === -1) {
      return NextResponse.json({ success: false, error: `Lot #${lot_no} not found` }, { status: 404 });
    }

    const lot = lots[idx];
    const given = Number(lot.given_qty ?? lot.pieces) || 0;
    const currentReceived = Number(lot.received_qty ?? 0) || 0;
    const nextReceived = Math.min(given, currentReceived + (Number(add_received_qty) || 0));

    lot.given_qty = given;
    lot.received_qty = nextReceived;
    lot.wage_earned = nextReceived * (Number(lot.stitching_rate) || 0);
    lot.status = nextReceived >= given ? 'verified' : nextReceived > 0 ? 'stitching' : 'cutting';

    lots[idx] = lot;
    saveLots(lots);

    return NextResponse.json({ success: true, lot });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
