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
      // Batch commit from OCR review screen
      const newLots = [...body.lots, ...existing];
      saveLots(newLots);
      return NextResponse.json({ success: true, count: body.lots.length });
    } else {
      // Single lot
      const updated = [body, ...existing];
      saveLots(updated);
      return NextResponse.json({ success: true, lot: body });
    }
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
