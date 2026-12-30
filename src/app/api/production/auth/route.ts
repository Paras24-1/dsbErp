import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readStore, writeStore } from '@/lib/storage';
import { getSession, setSessionCookie, clearSessionCookie, SessionUser } from '@/lib/auth';

const KEY = 'jobwork:users';
const FILE = 'users.json';

function hashPassword(pw: string) {
  return crypto.createHash('sha256').update(`jobwork-erp:${pw}`).digest('hex');
}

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

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ success: true, authenticated: false, user: null });
  }
  return NextResponse.json({ success: true, authenticated: true, user: session });
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  clearSessionCookie(res);
  return res;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { pin, email, password, action } = body;
    const cleanPin = String(pin || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '').trim();

    let users = await readStore<any[]>(KEY, FILE, DEFAULT_OWNER);
    if (!Array.isArray(users) || users.length === 0) {
      users = DEFAULT_OWNER;
      await writeStore(KEY, FILE, DEFAULT_OWNER);
    }

    // Server-side Owner PIN verification for sensitive UI actions (Edit/Delete confirm modal)
    if (action === 'verify_owner_pin') {
      if (!cleanPin) {
        return NextResponse.json({ success: false, error: 'Please enter the Owner PIN.' }, { status: 400 });
      }
      const ownerMatch = users.find(
        (u: any) =>
          u.role === 'owner' &&
          u.active !== false &&
          u.pin &&
          String(u.pin) === cleanPin
      );
      if (!ownerMatch) {
        return NextResponse.json({ success: false, error: 'Incorrect Owner PIN.' }, { status: 403 });
      }
      return NextResponse.json({ success: true });
    }

    let matched: any = null;
    if (cleanEmail) {
      if (!cleanPassword) {
        return NextResponse.json({ success: false, error: 'Please enter your password.' }, { status: 400 });
      }
      const candidate = users.find((u: any) => u.email && String(u.email).toLowerCase() === cleanEmail);
      if (!candidate) {
        return NextResponse.json({ success: false, error: 'Invalid email or password.' }, { status: 401 });
      }
      const pwOk =
        (candidate.passwordHash && candidate.passwordHash === hashPassword(cleanPassword)) ||
        (candidate.password && String(candidate.password) === cleanPassword);
      if (!pwOk) {
        return NextResponse.json({ success: false, error: 'Invalid email or password.' }, { status: 401 });
      }
      matched = candidate;
    } else {
      matched = cleanPin ? users.find((u: any) => u.pin && String(u.pin) === cleanPin) : null;
    }

    if (matched) {
      if (matched.active === false) {
        return NextResponse.json({ success: false, error: 'This user account has been disabled by the Owner.' }, { status: 403 });
      }

      const roleLabel =
        matched.role === 'owner'
          ? 'Owner & Admin'
          : matched.role === 'cutting_master'
          ? 'Cutting Master'
          : matched.role === 'warehouse'
          ? 'Warehouse Receiver'
          : matched.role === 'staff'
          ? 'Floor Supervisor'
          : 'Production Manager';

      const sessionUser: SessionUser = {
        id: matched.id,
        name: matched.name,
        email: matched.email || undefined,
        role: matched.role,
        title: roleLabel,
        canEdit: matched.role === 'owner' ? true : Boolean(matched.canEdit),
        canDelete: matched.role === 'owner' ? true : Boolean(matched.canDelete),
        canPay: matched.role === 'owner' ? true : Boolean(matched.canPay),
        allowedSections: matched.role === 'owner' ? undefined : Array.isArray(matched.allowedSections) ? matched.allowedSections : undefined,
        loginTime: new Date().toISOString(),
      };
      const res = NextResponse.json({
        success: true,
        user: sessionUser,
      });
      setSessionCookie(res, sessionUser);
      return res;
    }

    if (cleanEmail) {
      return NextResponse.json({ success: false, error: 'Invalid email or password.' }, { status: 401 });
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
      const contractorUser: SessionUser = {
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
      };
      const res = NextResponse.json({
        success: true,
        user: contractorUser,
      });
      setSessionCookie(res, contractorUser);
      return res;
    }

    return NextResponse.json({ success: false, error: 'Invalid PIN. Please check with the Owner.' }, { status: 401 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
