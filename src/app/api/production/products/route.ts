import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const filePath = path.join(process.cwd(), 'src/data/production/custom_products.json');

function getProducts() {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function saveProducts(products: any[]) {
  fs.writeFileSync(filePath, JSON.stringify(products, null, 2));
}

export async function GET() {
  try {
    return NextResponse.json({ success: true, products: getProducts() });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const products = getProducts();
    const newProduct = {
      id: `PRD-${Date.now().toString().slice(-4)}`,
      code: (body.code || '').trim().toUpperCase(),
      name: (body.name || body.code || 'New Product').trim(),
      category: body.category || 'Gents',
      gsm: body.gsm || '270 GSM',
      sizes: body.sizes || 'M / L / XL',
      job_work_rate: Number(body.job_work_rate) || 0,
      wholesale_rate: Number(body.wholesale_rate) || 0,
      image: body.image || '/products/gents_foma_heavy/page_2_main.jpeg',
      notes: body.notes || '',
    };
    products.unshift(newProduct);
    saveProducts(products);
    return NextResponse.json({ success: true, product: newProduct });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const products = getProducts();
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
    saveProducts(products);
    return NextResponse.json({ success: true, product: products[idx] });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const products = getProducts().filter((p: any) => p.id !== id);
    saveProducts(products);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
