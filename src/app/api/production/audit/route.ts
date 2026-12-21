import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { AUDIT_KEY, AUDIT_FILE, TRASH_KEY, TRASH_FILE, logAudit } from '@/lib/audit';
import { requireAuth } from '@/lib/auth';

export async function GET(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager'] });
  if (auth.error) return auth.error;
  try {
    const [logs, trash] = await Promise.all([
      readStore<any[]>(AUDIT_KEY, AUDIT_FILE, []),
      readStore<any[]>(TRASH_KEY, TRASH_FILE, []),
    ]);
    return NextResponse.json({ success: true, logs, trash });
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

    if (action === 'restore_trash') {
      const trashId = String(body.trash_id || '');
      const trash = await readStore<any[]>(TRASH_KEY, TRASH_FILE, []);
      const idx = trash.findIndex((t: any) => t.trash_id === trashId);
      if (idx === -1) {
        return NextResponse.json({ success: false, error: 'Trash item not found' }, { status: 404 });
      }
      const item = trash[idx];
      const existing = await readStore<any[]>(item.store_key, item.store_file, []);

      if (item.entity_type === 'lot') {
        const dup = existing.some((l: any) => String(l.lot_no) === String(item.data?.lot_no));
        if (dup) {
          return NextResponse.json(
            { success: false, error: `Lot #${item.data?.lot_no} already exists in active lots` },
            { status: 400 }
          );
        }
        existing.unshift(item.data);
      } else {
        const dup = existing.some((x: any) => x.id && item.data?.id && x.id === item.data.id);
        if (!dup) {
          existing.unshift(item.data);
        }
      }

      await writeStore(item.store_key, item.store_file, existing);
      trash.splice(idx, 1);
      await writeStore(TRASH_KEY, TRASH_FILE, trash);

      await logAudit(req, {
        action: 'RESTORE',
        entity_type: item.entity_type,
        entity_id: item.entity_id,
        label: item.label,
        details: `Restored from Trash (originally deleted by ${item.deleted_by_name})`,
      });

      return NextResponse.json({ success: true, restored: item });
    }

    if (action === 'permanent_delete') {
      const trashId = String(body.trash_id || '');
      const trash = await readStore<any[]>(TRASH_KEY, TRASH_FILE, []);
      const item = trash.find((t: any) => t.trash_id === trashId);
      if (!item) {
        return NextResponse.json({ success: false, error: 'Trash item not found' }, { status: 404 });
      }
      const next = trash.filter((t: any) => t.trash_id !== trashId);
      await writeStore(TRASH_KEY, TRASH_FILE, next);

      await logAudit(req, {
        action: 'PERMANENT_DELETE',
        entity_type: item.entity_type,
        entity_id: item.entity_id,
        label: item.label,
        details: 'Permanently deleted from Trash',
      });

      return NextResponse.json({ success: true });
    }

    if (action === 'empty_trash') {
      const trash = await readStore<any[]>(TRASH_KEY, TRASH_FILE, []);
      await writeStore(TRASH_KEY, TRASH_FILE, []);
      await logAudit(req, {
        action: 'EMPTY_TRASH',
        entity_type: 'trash',
        entity_id: 'ALL',
        label: `${trash.length} items`,
        details: `Emptied Trash (${trash.length} items permanently removed)`,
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
