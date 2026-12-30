import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit, moveToTrash } from '@/lib/audit';

const KEY = 'jobwork:users';
const FILE = 'users.json';

function hashPassword(pw: string) {
  return crypto.createHash('sha256').update(`jobwork-erp:${pw}`).digest('hex');
}

function sanitizeUser(u: any) {
  const { passwordHash, password, pin, ...rest } = u;
  return {
    ...rest,
    email: u.email || '',
    hasPin: Boolean(pin),
    hasPassword: Boolean(passwordHash || password),
    allowedSections: Array.isArray(u.allowedSections) ? u.allowedSections : undefined,
  };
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

async function getUsers() {
  const users = await readStore<any[]>(KEY, FILE, DEFAULT_OWNER);
  if (!Array.isArray(users) || users.length === 0) {
    await writeStore(KEY, FILE, DEFAULT_OWNER);
    return DEFAULT_OWNER;
  }
  return users;
}

export async function GET(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const users = await getUsers();
    return NextResponse.json({ success: true, users: users.map(sanitizeUser) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const users = await getUsers();
    const cleanPin = String(body.pin || '').trim();
    const cleanEmail = String(body.email || '').trim().toLowerCase();
    const cleanPassword = String(body.password || '').trim();

    if (!cleanPin && (!cleanEmail || !cleanPassword)) {
      return NextResponse.json(
        { success: false, error: 'Provide either a 4+ digit PIN or Email + Password' },
        { status: 400 }
      );
    }
    if (cleanPin && cleanPin.length < 4) {
      return NextResponse.json({ success: false, error: 'PIN must be at least 4 digits' }, { status: 400 });
    }
    if (cleanPin && users.some((u: any) => u.pin && String(u.pin) === cleanPin)) {
      return NextResponse.json({ success: false, error: 'This PIN is already assigned to another user' }, { status: 400 });
    }
    if (cleanEmail && !cleanPassword) {
      return NextResponse.json({ success: false, error: 'Password is required when Email is set' }, { status: 400 });
    }
    if (cleanPassword && cleanPassword.length < 4) {
      return NextResponse.json({ success: false, error: 'Password must be at least 4 characters' }, { status: 400 });
    }
    if (cleanEmail && users.some((u: any) => u.email && String(u.email).toLowerCase() === cleanEmail)) {
      return NextResponse.json({ success: false, error: 'This Email is already assigned to another user' }, { status: 400 });
    }

    const role =
      body.role === 'owner'
        ? 'owner'
        : body.role === 'cutting_master'
        ? 'cutting_master'
        : body.role === 'warehouse'
        ? 'warehouse'
        : body.role === 'staff'
        ? 'staff'
        : 'manager';
    const newUser: any = {
      id: `USR-${Date.now().toString().slice(-5)}`,
      name: (body.name || 'Staff User').trim(),
      email: cleanEmail || undefined,
      passwordHash: cleanPassword ? hashPassword(cleanPassword) : undefined,
      role,
      pin: cleanPin || undefined,
      canEdit: role === 'owner' ? true : Boolean(body.canEdit),
      canDelete: role === 'owner' ? true : Boolean(body.canDelete),
      canPay: role === 'owner' ? true : Boolean(body.canPay),
      allowedSections: role === 'owner' ? undefined : Array.isArray(body.allowedSections) ? body.allowedSections : undefined,
      active: true,
    };

    users.push(newUser);
    await writeStore(KEY, FILE, users);
    await logAudit(req, {
      action: 'CREATE',
      entity_type: 'user',
      entity_id: newUser.id,
      label: `User: ${newUser.name} (${newUser.role})`,
      details: `Created user with role=${newUser.role}, edit=${newUser.canEdit}, delete=${newUser.canDelete}, pay=${newUser.canPay}`,
    });
    return NextResponse.json({ success: true, user: sanitizeUser(newUser) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const users = await getUsers();
    const idx = users.findIndex((u: any) => u.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    if (body.pin !== undefined) {
      const cleanPin = String(body.pin).trim();
      if (cleanPin && cleanPin.length < 4) {
        return NextResponse.json({ success: false, error: 'PIN must be at least 4 digits' }, { status: 400 });
      }
      if (cleanPin && users.some((u: any) => u.id !== body.id && u.pin && String(u.pin) === cleanPin)) {
        return NextResponse.json({ success: false, error: 'PIN already used by another user' }, { status: 400 });
      }
    }

    if (body.email !== undefined) {
      const cleanEmail = String(body.email).trim().toLowerCase();
      if (cleanEmail && users.some((u: any) => u.id !== body.id && u.email && String(u.email).toLowerCase() === cleanEmail)) {
        return NextResponse.json({ success: false, error: 'Email already used by another user' }, { status: 400 });
      }
    }

    const nextRole = body.role ?? users[idx].role;
    const nextActive = body.active !== undefined ? Boolean(body.active) : users[idx].active;

    // Prevent disabling the last active owner
    if (users[idx].role === 'owner' && (!nextActive || nextRole !== 'owner')) {
      const otherActiveOwners = users.filter((u: any) => u.id !== body.id && u.role === 'owner' && u.active !== false);
      if (otherActiveOwners.length === 0) {
        return NextResponse.json({ success: false, error: 'Cannot disable or demote the last active Owner' }, { status: 400 });
      }
    }

    const nextPin =
      body.clearPin === true
        ? undefined
        : body.pin !== undefined && String(body.pin).trim() !== ''
        ? String(body.pin).trim()
        : users[idx].pin;
    const nextEmail = body.email !== undefined ? String(body.email).trim().toLowerCase() || undefined : users[idx].email;
    const nextPassword = body.password && String(body.password).trim() ? String(body.password).trim() : '';
    if (nextPassword && nextPassword.length < 4) {
      return NextResponse.json({ success: false, error: 'Password must be at least 4 characters' }, { status: 400 });
    }
    const nextPasswordHash = nextPassword ? hashPassword(nextPassword) : users[idx].passwordHash;
    const hasEffectivePassword = Boolean(nextPasswordHash || (!nextPassword && users[idx].password));

    if (body.email !== undefined && nextEmail && !hasEffectivePassword) {
      return NextResponse.json(
        { success: false, error: 'Password is required when Email is set' },
        { status: 400 }
      );
    }

    if (!nextPin && (!nextEmail || !hasEffectivePassword)) {
      return NextResponse.json(
        { success: false, error: 'User must keep either a PIN or Email + Password' },
        { status: 400 }
      );
    }

    const updatedUser: any = {
      ...users[idx],
      name: body.name !== undefined ? String(body.name).trim() : users[idx].name,
      email: nextEmail,
      passwordHash: nextPasswordHash,
      role: nextRole,
      pin: nextPin,
      canEdit: nextRole === 'owner' ? true : body.canEdit !== undefined ? Boolean(body.canEdit) : users[idx].canEdit,
      canDelete: nextRole === 'owner' ? true : body.canDelete !== undefined ? Boolean(body.canDelete) : users[idx].canDelete,
      canPay: nextRole === 'owner' ? true : body.canPay !== undefined ? Boolean(body.canPay) : users[idx].canPay,
      allowedSections:
        nextRole === 'owner'
          ? undefined
          : body.allowedSections !== undefined
          ? (Array.isArray(body.allowedSections) ? body.allowedSections : undefined)
          : users[idx].allowedSections,
      active: nextActive,
    };
    if (nextPassword) {
      delete updatedUser.password;
    }
    users[idx] = updatedUser;

    await writeStore(KEY, FILE, users);
    await logAudit(req, {
      action: 'EDIT',
      entity_type: 'user',
      entity_id: updatedUser.id,
      label: `User: ${updatedUser.name} (${updatedUser.role})`,
      details: `Updated user (active=${updatedUser.active !== false}, edit=${updatedUser.canEdit}, delete=${updatedUser.canDelete}, pay=${updatedUser.canPay})`,
    });
    return NextResponse.json({ success: true, user: sanitizeUser(users[idx]) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const users = await getUsers();
    const target = users.find((u: any) => u.id === id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }
    if (target.role === 'owner') {
      const otherOwners = users.filter((u: any) => u.id !== id && u.role === 'owner' && u.active !== false);
      if (otherOwners.length === 0) {
        return NextResponse.json({ success: false, error: 'Cannot delete the last active Owner' }, { status: 400 });
      }
    }
    const filtered = users.filter((u: any) => u.id !== id);
    await moveToTrash(req, {
      entity_type: 'user',
      entity_id: target.id,
      label: `User: ${target.name} (${target.role})`,
      store_key: KEY,
      store_file: FILE,
      data: target,
    });
    await writeStore(KEY, FILE, filtered);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
