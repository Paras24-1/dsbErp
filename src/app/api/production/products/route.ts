import { NextResponse } from 'next/server';
import { readStore, writeStore } from '@/lib/storage';
import { requireAuth } from '@/lib/auth';
import { logAudit, moveToTrash } from '@/lib/audit';

const KEY = 'jobwork:products';
const FILE = 'custom_products.json';

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;
  try {
    const products = await readStore<any[]>(KEY, FILE, []);
    return NextResponse.json({ success: true, products });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireEdit: true });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const products = await readStore<any[]>(KEY, FILE, []);
    const newProduct = {
      id: `PRD-${Date.now().toString().slice(-4)}`,
      code: (body.code || '').trim().toUpperCase(),
      name: (body.name || body.code || 'New Product').trim(),
      category: body.category || 'Gents',
      gsm: body.gsm || '270 GSM',
      sizes: body.sizes || 'M / L / XL',
      job_work_rate: Number(body.job_work_rate) || 0,
      wholesale_rate: Number(body.wholesale_rate) || 0,
      image: body.image || '',
      notes: body.notes || '',
    };
    products.unshift(newProduct);
    await writeStore(KEY, FILE, products);
    await logAudit(req, {
      action: 'CREATE',
      entity_type: 'product',
      entity_id: newProduct.id,
      label: `${newProduct.code} — ${newProduct.name}`,
      details: `Mfg ₹${newProduct.job_work_rate} · Wholesale ₹${newProduct.wholesale_rate}`,
    });
    return NextResponse.json({ success: true, product: newProduct });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireEdit: true });
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const products = await readStore<any[]>(KEY, FILE, []);
    const idx = products.findIndex((p: any) => p.id === body.id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: 'Product not found' }, { status: 404 });
    }
    products[idx] = {
      ...products[idx],
      ...body,
      job_work_rate: body.job_work_rate !== undefined ? Number(body.job_work_rate) : products[idx].job_work_rate,
      wholesale_rate: body.wholesale_rate !== undefined ? Number(body.wholesale_rate) : products[idx].wholesale_rate,
    };
    await writeStore(KEY, FILE, products);
    await logAudit(req, {
      action: 'EDIT',
      entity_type: 'product',
      entity_id: products[idx].id,
      label: `${products[idx].code} — ${products[idx].name}`,
      details: `Mfg ₹${products[idx].job_work_rate} · Wholesale ₹${products[idx].wholesale_rate}`,
    });
    return NextResponse.json({ success: true, product: products[idx] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAuth(req, { roles: ['owner', 'manager', 'staff'], requireDelete: true });
  if (auth.error) return auth.error;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const all = await readStore<any[]>(KEY, FILE, []);
    const target = all.find((p: any) => p.id === id);
    if (target) {
      await moveToTrash(req, {
        entity_type: 'product',
        entity_id: target.id,
        label: `Product: ${target.code} — ${target.name}`,
        store_key: KEY,
        store_file: FILE,
        data: target,
      });
    }
    const products = all.filter((p: any) => p.id !== id);
    await writeStore(KEY, FILE, products);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
