import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';

const KEY = 'jobwork:users';
const FILE = 'users.json';

const DEFAULT_OWNER = [
  {
    id: 'USR-OWNER',
    name: 'Owner',
    role: 'owner',
    pin: '1984',
    canEdit: true,
    canDelete: true,
    canPay: true,
    active: true,
  },
];

export async function POST(req: Request) {
  try {
    const { pin } = await req.json();
    const cleanPin = String(pin || '').trim();
    let users = await readStore<any[]>(KEY, FILE, DEFAULT_OWNER);
    if (!Array.isArray(users) || users.length === 0) {
      users = DEFAULT_OWNER;
      await writeStore(KEY, FILE, DEFAULT_OWNER);
    }

    const matched = users.find((u: any) => String(u.pin) === cleanPin);
    if (matched) {
      if (matched.active === false) {
        return NextResponse.json({ success: false, error: 'This user account has been disabled by the Owner.' }, { status: 403 });
      }

      const roleLabel =
        matched.role === 'owner'
          ? 'Owner & Admin'
          : matched.role === 'staff'
          ? 'Floor Supervisor'
          : 'Production Manager';

      return NextResponse.json({
        success: true,
        user: {
          id: matched.id,
          name: matched.name,
          role: matched.role,
          title: roleLabel,
          canEdit: matched.role === 'owner' ? true : Boolean(matched.canEdit),
          canDelete: matched.role === 'owner' ? true : Boolean(matched.canDelete),
          canPay: matched.role === 'owner' ? true : Boolean(matched.canPay),
          loginTime: new Date().toISOString(),
        },
      });
    }

    // Check Contractors (View-Only Portal by Contractor PIN)
    const workers = await readStore<any[]>('jobwork:workers', 'workers.json', []);
    let pinAssigned = false;
    const usedPins = new Set(workers.map((w: any) => String(w.pin || '')).filter(Boolean));
    let nextPinNum = 3001;
    for (const w of workers) {
      if (!w.pin) {
        while (usedPins.has(String(nextPinNum))) nextPinNum += 1;
        w.pin = String(nextPinNum);
        usedPins.add(w.pin);
        pinAssigned = true;
      }
    }
    if (pinAssigned) {
      const { writeStore } = await import('@/lib/storage');
      await writeStore('jobwork:workers', 'workers.json', workers);
    }
    const matchedContractor = workers.find((w: any) => w.pin && String(w.pin) === cleanPin) || null;

    if (matchedContractor) {
      return NextResponse.json({
        success: true,
        user: {
          id: matchedContractor.id,
          name: matchedContractor.name,
          role: 'contractor',
          title: 'Job-Work Contractor (View Only)',
          contractorId: matchedContractor.id,
          contractorName: matchedContractor.name,
          canEdit: false,
          canDelete: false,
          canPay: false,
          loginTime: new Date().toISOString(),
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid PIN. Please check with the Owner.' }, { status: 401 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
