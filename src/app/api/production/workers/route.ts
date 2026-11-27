import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const workersFilePath = path.join(process.cwd(), 'src/data/production/workers.json');
const lotsFilePath = path.join(process.cwd(), 'src/data/production/lots.json');
const paymentsFilePath = path.join(process.cwd(), 'src/data/production/payments.json');

function getData(filePath: string, defaultVal: any = []) {
  if (!fs.existsSync(filePath)) return defaultVal;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function saveData(filePath: string, data: any) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

export async function GET() {
  try {
    const workers = getData(workersFilePath);
    const lots = getData(lotsFilePath);
    const payments = getData(paymentsFilePath);

    // Compute live job-work quantities & payment balances per contractor
    const workerStats = workers.map((w: any) => {
      const workerLots = lots.filter(
        (l: any) =>
          l.worker_id === w.id || l.worker_name?.toUpperCase() === w.name?.toUpperCase()
      );

      const totalGiven = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.given_qty ?? l.pieces) || 0),
        0
      );
      const totalReceived = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.received_qty ?? l.pieces) || 0),
        0
      );
      const totalPendingPcs = Math.max(0, totalGiven - totalReceived);
      const grossEarned = workerLots.reduce(
        (acc: number, l: any) => acc + (Number(l.wage_earned) || 0),
        0
      );

      const workerPayments = payments.filter(
        (p: any) => p.worker_id === w.id || p.worker_name === w.name
      );
      const totalPaid = workerPayments.reduce((acc: number, p: any) => acc + (Number(p.amount) || 0), 0);
      const pendingBalance = grossEarned - totalPaid;

      return {
        ...w,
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
  try {
    const body = await req.json();
    const payments = getData(paymentsFilePath);

    const newPayment = {
      id: `PAY-${Date.now()}`,
      date: body.date || new Date().toISOString().slice(0, 10),
      worker_id: body.worker_id,
      worker_name: body.worker_name,
      amount: Number(body.amount) || 0,
      mode: body.mode || 'Cash',
      notes: body.notes || 'Contractor job-work payment',
    };

    payments.unshift(newPayment);
    saveData(paymentsFilePath, payments);

    return NextResponse.json({ success: true, payment: newPayment });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
