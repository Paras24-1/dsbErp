import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';

const FABRIC_KEY = 'jobwork:fabric';
const FABRIC_FILE = 'fabric.json';
const LOTS_KEY = 'jobwork:lots';
const LOTS_FILE = 'lots.json';

export async function GET() {
  try {
    const [fabrics, lots] = await Promise.all([
      readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []),
      readStore<any[]>(LOTS_KEY, LOTS_FILE, []),
    ]);

    const enriched = fabrics.map((f: any) => {
      const linkedLots = lots.filter(
        (l: any) => l.fabric_id === f.id && Number(l.fabric_consumed_mtr) > 0
      );
      const consumedMtr = linkedLots.reduce(
        (sum: number, l: any) => sum + (Number(l.fabric_consumed_mtr) || 0),
        0
      );
      const purchasedMtr = Number(f.purchased_mtr) || 0;
      const remainingMtr = Math.max(0, purchasedMtr - consumedMtr);

      return {
        ...f,
        purchased_mtr: purchasedMtr,
        consumed_mtr: consumedMtr,
        remaining_mtr: remainingMtr,
        lots_used: linkedLots.map((l: any) => ({
          lot_no: l.lot_no,
          contractor: l.worker_name,
          mtr: Number(l.fabric_consumed_mtr) || 0,
          date: l.date,
        })),
      };
    });

    return NextResponse.json({ success: true, fabrics: enriched });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const fabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
    const purchased = Number(body.purchased_mtr) || 0;
    const rate = Number(body.rate_per_mtr) || 0;

    const newFabric = {
      id: `FAB-${Date.now().toString().slice(-5)}`,
      date: body.date || new Date().toISOString().slice(0, 10),
      fabric_name: (body.fabric_name || 'Fabric Roll').trim(),
      supplier: (body.supplier || '').trim(),
      purchased_mtr: purchased,
      rate_per_mtr: rate,
      total_cost: purchased * rate,
      notes: (body.notes || '').trim(),
    };

    fabrics.unshift(newFabric);
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    return NextResponse.json({ success: true, fabric: newFabric });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const fabrics = await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, []);
    const idx = fabrics.findIndex((f: any) => f.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Fabric entry not found' }, { status: 404 });
    }
    const purchased = body.purchased_mtr !== undefined ? Number(body.purchased_mtr) : fabrics[idx].purchased_mtr;
    const rate = body.rate_per_mtr !== undefined ? Number(body.rate_per_mtr) : fabrics[idx].rate_per_mtr;
    fabrics[idx] = {
      ...fabrics[idx],
      ...body,
      purchased_mtr: purchased,
      rate_per_mtr: rate,
      total_cost: purchased * rate,
    };
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    return NextResponse.json({ success: true, fabric: fabrics[idx] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const fabrics = (await readStore<any[]>(FABRIC_KEY, FABRIC_FILE, [])).filter((f: any) => f.id !== id);
    await writeStore(FABRIC_KEY, FABRIC_FILE, fabrics);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
