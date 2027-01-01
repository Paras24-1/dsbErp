import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth, SessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const NOTICES_KEY = 'jobwork:notices';
const NOTICES_FILE = 'notices.json';
const WORKERS_KEY = 'jobwork:workers';
const WORKERS_FILE = 'workers.json';
const LOTS_KEY = 'jobwork:lots';
const LOTS_FILE = 'lots.json';

export type NoticeAudience =
  | 'all_contractors'
  | 'pending_contractors'
  | 'selected_contractors'
  | 'cutting_masters'
  | 'warehouse'
  | 'all_team';

export interface NoticeSeenEntry {
  key: string;
  name: string;
  role: string;
  seen_at: string;
}

export interface BroadcastNotice {
  id: string;
  title: string;
  message: string;
  audience: NoticeAudience;
  sticky: boolean;
  target_contractors: { id?: string; name: string }[];
  created_at: string;
  created_by: string;
  seen_by: NoticeSeenEntry[];
}

function getUserKey(session: SessionUser): string {
  if (session.id) return `id:${session.id}`;
  if (session.contractorId) return `contractor:${session.contractorId}`;
  return `${session.role}:${String(session.name || '').trim().toLowerCase()}`;
}

function norm(s: unknown): string {
  return String(s || '').trim().toLowerCase();
}

function isNoticeForUser(notice: BroadcastNotice, session: SessionUser): boolean {
  if (session.role === 'owner') return true;
  const aud = notice.audience;
  if (aud === 'all_team') return true;
  if (aud === 'cutting_masters') return session.role === 'cutting_master';
  if (aud === 'warehouse') return session.role === 'warehouse';

  if (session.role !== 'contractor') return false;
  if (aud === 'all_contractors') return true;

  if (aud === 'pending_contractors' || aud === 'selected_contractors') {
    const userName = norm(session.contractorName || session.name);
    const userCid = norm(session.contractorId);
    const targets = Array.isArray(notice.target_contractors) ? notice.target_contractors : [];
    return targets.some((t) => {
      const tName = norm(t.name);
      const tId = norm(t.id);
      if (userCid && tId && userCid === tId) return true;
      if (userName && tName && userName === tName) return true;
      return false;
    });
  }

  return false;
}

function computePendingContractors(workers: any[], lots: any[]) {
  const pendingMap = new Map<string, number>();
  for (const l of lots) {
    if (l.deleted || l.approval_status === 'pending_approval' || l.approval_status === 'rejected') continue;
    const status = norm(l.status);
    if (status === 'unassigned') continue;
    const contractor = String(l.contractor || '').trim();
    if (!contractor || norm(contractor) === 'unassigned') continue;
    const given = Number(l.given_qty ?? l.pieces) || 0;
    const rec = Number(l.received_qty ?? 0) || 0;
    const rej = Number(l.rejection_qty ?? 0) || 0;
    const sh = Number(l.shortage_qty ?? 0) || 0;
    const pending = Math.max(0, given - (rec + rej + sh));
    if (pending > 0) {
      pendingMap.set(norm(contractor), (pendingMap.get(norm(contractor)) || 0) + pending);
    }
  }

  return workers
    .filter((w) => {
      const t = norm(w.type || w.role || 'contractor');
      return t !== 'cutting_master' && t !== 'master' && !w.deleted;
    })
    .map((w) => {
      const name = String(w.name || '').trim();
      const pending = pendingMap.get(norm(name)) || 0;
      return { id: w.id ? String(w.id) : undefined, name, pending };
    })
    .filter((w) => Boolean(w.name));
}

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const notices = await readStore<BroadcastNotice[]>(NOTICES_KEY, NOTICES_FILE, []);
    const sorted = [...(Array.isArray(notices) ? notices : [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    if (auth.session.role === 'owner') {
      return NextResponse.json({
        success: true,
        notices: sorted,
      });
    }

    const userKey = getUserKey(auth.session);
    const mine = sorted
      .filter((n) => isNoticeForUser(n, auth.session))
      .map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        audience: n.audience,
        sticky: Boolean(n.sticky),
        created_at: n.created_at,
        created_by: n.created_by,
        acknowledged: (n.seen_by || []).some((s) => s.key === userKey),
      }));

    return NextResponse.json({
      success: true,
      notices: mine,
      unreadCount: mine.filter((n) => !n.acknowledged).length,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const action = String(body.action || 'create');
    const notices = await readStore<BroadcastNotice[]>(NOTICES_KEY, NOTICES_FILE, []);
    const list = Array.isArray(notices) ? notices : [];

    if (action === 'acknowledge') {
      const noticeId = String(body.id || '').trim();
      const idx = list.findIndex((n) => n.id === noticeId);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: 'Notice not found' }, { status: 404 });
      }
      if (!isNoticeForUser(list[idx], auth.session)) {
        return NextResponse.json({ success: false, error: 'Not allowed for this notice' }, { status: 403 });
      }
      const userKey = getUserKey(auth.session);
      const seen = Array.isArray(list[idx].seen_by) ? [...list[idx].seen_by] : [];
      if (!seen.some((s) => s.key === userKey)) {
        seen.push({
          key: userKey,
          name: auth.session.contractorName || auth.session.name,
          role: auth.session.role,
          seen_at: new Date().toISOString(),
        });
        list[idx] = { ...list[idx], seen_by: seen };
        await writeStore(NOTICES_KEY, NOTICES_FILE, list);
      }
      return NextResponse.json({ success: true, acknowledged: true });
    }

    // Create / delete require owner role
    if (auth.session.role !== 'owner') {
      return NextResponse.json({ success: false, error: 'Only Owner can send or manage notices' }, { status: 403 });
    }

    if (action === 'delete') {
      const noticeId = String(body.id || '').trim();
      const next = list.filter((n) => n.id !== noticeId);
      if (next.length === list.length) {
        return NextResponse.json({ success: false, error: 'Notice not found' }, { status: 404 });
      }
      await writeStore(NOTICES_KEY, NOTICES_FILE, next);
      await logAudit(req, {
        action: 'DELETE',
        entity_type: 'notice',
        entity_id: noticeId,
        label: `Broadcast Notice ${noticeId}`,
        details: 'Owner deleted broadcast notice',
      });
      return NextResponse.json({ success: true });
    }

    const message = String(body.message || '').trim().slice(0, 600);
    const title = String(body.title || 'Owner Notice').trim().slice(0, 120) || 'Owner Notice';
    const sticky = Boolean(body.sticky);
    const validAudiences: NoticeAudience[] = [
      'all_contractors',
      'pending_contractors',
      'selected_contractors',
      'cutting_masters',
      'warehouse',
      'all_team',
    ];
    const audience: NoticeAudience = validAudiences.includes(body.audience) ? body.audience : 'all_contractors';

    if (!message) {
      return NextResponse.json({ success: false, error: 'Message cannot be empty' }, { status: 400 });
    }

    let targetContractors: { id?: string; name: string }[] = [];
    if (audience === 'all_contractors' || audience === 'pending_contractors' || audience === 'selected_contractors') {
      const [workers, lots] = await Promise.all([
        readStore<any[]>(WORKERS_KEY, WORKERS_FILE, []),
        readStore<any[]>(LOTS_KEY, LOTS_FILE, []),
      ]);
      const allContractors = computePendingContractors(
        Array.isArray(workers) ? workers : [],
        Array.isArray(lots) ? lots : []
      );

      if (audience === 'all_contractors') {
        targetContractors = allContractors.map((c) => ({ id: c.id, name: c.name }));
      } else if (audience === 'pending_contractors') {
        targetContractors = allContractors
          .filter((c) => c.pending > 0)
          .map((c) => ({ id: c.id, name: c.name }));
        if (targetContractors.length === 0) {
          return NextResponse.json(
            { success: false, error: 'No contractors currently have pending pcs' },
            { status: 400 }
          );
        }
      } else if (audience === 'selected_contractors') {
        const pickedNames: string[] = Array.isArray(body.selected_contractors)
          ? body.selected_contractors.map((x: unknown) => String(x || '').trim()).filter(Boolean)
          : [];
        if (pickedNames.length === 0) {
          return NextResponse.json(
            { success: false, error: 'Select at least one contractor' },
            { status: 400 }
          );
        }
        const pickedSet = new Set(pickedNames.map(norm));
        targetContractors = allContractors
          .filter((c) => pickedSet.has(norm(c.name)))
          .map((c) => ({ id: c.id, name: c.name }));
        if (targetContractors.length === 0) {
          targetContractors = pickedNames.map((name) => ({ name }));
        }
      }
    }

    const newNotice: BroadcastNotice = {
      id: `NTC-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      message,
      audience,
      sticky,
      target_contractors: targetContractors,
      created_at: new Date().toISOString(),
      created_by: auth.session.name || 'Owner',
      seen_by: [],
    };

    const next = [newNotice, ...list].slice(0, 100);
    await writeStore(NOTICES_KEY, NOTICES_FILE, next);

    await logAudit(req, {
      action: 'CREATE',
      entity_type: 'notice',
      entity_id: newNotice.id,
      label: `Notice: ${title}`,
      details: `Sent to ${audience.replace(/_/g, ' ')}${targetContractors.length ? ` (${targetContractors.length})` : ''} — ${message.slice(0, 80)}`,
    });

    return NextResponse.json({ success: true, notice: newNotice });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;

  try {
    const url = new URL(req.url);
    const id = String(url.searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing notice id' }, { status: 400 });
    }
    const notices = await readStore<BroadcastNotice[]>(NOTICES_KEY, NOTICES_FILE, []);
    const list = Array.isArray(notices) ? notices : [];
    const next = list.filter((n) => n.id !== id);
    if (next.length === list.length) {
      return NextResponse.json({ success: false, error: 'Notice not found' }, { status: 404 });
    }
    await writeStore(NOTICES_KEY, NOTICES_FILE, next);
    await logAudit(req, {
      action: 'DELETE',
      entity_type: 'notice',
      entity_id: id,
      label: `Broadcast Notice ${id}`,
      details: 'Owner deleted broadcast notice',
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
