import { NextResponse } from 'next/server';
import { readStore, writeStore, listSupabaseBackupKeys } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';

const CORE_STORES: Array<{ field: string; key: string; file: string; defaultVal: any }> = [
  { field: 'lots', key: 'jobwork:lots', file: 'lots.json', defaultVal: [] },
  { field: 'receive_receipts', key: 'jobwork:receive_receipts', file: 'receive_receipts.json', defaultVal: [] },
  { field: 'sales', key: 'jobwork:sales', file: 'sales_dispatch.json', defaultVal: { orders: [], parties: [], challans: [], accounting_ledger: [], direct_purchases: [], stock_transfers: [], direct_suppliers: [], customer_grs: [] } },
  { field: 'fabrics', key: 'jobwork:fabric', file: 'fabric.json', defaultVal: [] },
  { field: 'fabric_vendors', key: 'jobwork:fabric_vendors', file: 'fabric_vendors.json', defaultVal: [] },
  { field: 'fabric_payments', key: 'jobwork:fabric_payments', file: 'fabric_payments.json', defaultVal: [] },
  { field: 'fabric_grs', key: 'jobwork:fabric_grs', file: 'fabric_grs.json', defaultVal: [] },
  { field: 'contractors', key: 'jobwork:workers', file: 'workers.json', defaultVal: [] },
  { field: 'payments', key: 'jobwork:payments', file: 'payments.json', defaultVal: [] },
  { field: 'products', key: 'jobwork:products', file: 'custom_products.json', defaultVal: [] },
  { field: 'users', key: 'jobwork:users', file: 'users.json', defaultVal: [] },
];

export async function GET(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner'] });
  if (auth.error) return auth.error;
  try {
    const rows = await listSupabaseBackupKeys();
    const snapshots = rows.map((r) => {
      const isFull = r.key.startsWith('backup:manual:');
      let summary = '';
      if (isFull && r.data && typeof r.data === 'object') {
        const lotsCount = Array.isArray(r.data.lots) ? r.data.lots.length : 0;
        const fabCount = Array.isArray(r.data.fabrics) ? r.data.fabrics.length : 0;
        const workCount = Array.isArray(r.data.contractors) ? r.data.contractors.length : 0;
        summary = `${lotsCount} lots · ${fabCount} fabrics · ${workCount} contractors`;
      } else if (Array.isArray(r.data)) {
        summary = `${r.data.length} records`;
      } else if (r.data && typeof r.data === 'object') {
        summary = 'Object snapshot';
      }
      return {
        key: r.key,
        updated_at: r.updated_at,
        type: isFull ? 'Full Manual Backup' : 'Daily Auto Snapshot',
        summary,
      };
    });
    return NextResponse.json({ success: true, snapshots });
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

    if (action === 'create_backup') {
      const snapshot: Record<string, any> = {
        exported_at: new Date().toISOString(),
      };
      for (const s of CORE_STORES) {
        snapshot[s.field] = await readStore(s.key, s.file, s.defaultVal).catch(() => s.defaultVal);
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const backupKey = `backup:manual:${stamp}`;
      await writeStore(backupKey, `backup_${stamp}.json`, snapshot);
      return NextResponse.json({ success: true, backupKey, snapshot });
    }

    if (action === 'restore_snapshot') {
      const targetKey = String(body.key || '');
      if (!targetKey.startsWith('backup:')) {
        return NextResponse.json({ success: false, error: 'Invalid backup key' }, { status: 400 });
      }
      const rows = await listSupabaseBackupKeys();
      const match = rows.find((r) => r.key === targetKey);
      if (!match || !match.data) {
        return NextResponse.json({ success: false, error: 'Backup snapshot not found' }, { status: 404 });
      }

      if (targetKey.startsWith('backup:manual:')) {
        const snap = match.data;
        let restored = 0;
        for (const s of CORE_STORES) {
          if (snap[s.field] !== undefined) {
            await writeStore(s.key, s.file, snap[s.field]);
            restored += 1;
          }
        }
        return NextResponse.json({ success: true, restored });
      }

      // Single-key daily snapshot: backup:YYYY-MM-DD:<storeKey>
      const parts = targetKey.split(':');
      const originalKey = parts.slice(2).join(':');
      const storeDef = CORE_STORES.find((s) => s.key === originalKey);
      if (!storeDef) {
        return NextResponse.json({ success: false, error: `Unknown store key: ${originalKey}` }, { status: 400 });
      }
      await writeStore(storeDef.key, storeDef.file, match.data);
      return NextResponse.json({ success: true, restoredKey: storeDef.key });
    }

    if (action === 'restore_json') {
      const payload = body.payload;
      if (!payload || typeof payload !== 'object') {
        return NextResponse.json({ success: false, error: 'Invalid JSON backup payload' }, { status: 400 });
      }
      let restored = 0;
      for (const s of CORE_STORES) {
        const val = payload[s.field];
        if (val !== undefined) {
          await writeStore(s.key, s.file, val);
          restored += 1;
        }
      }
      return NextResponse.json({ success: true, restored });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
