import fs from 'fs';
import path from 'path';

const prodDir = path.join(process.cwd(), 'src/data/production');

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

function readLocalFile<T>(fileName: string, defaultVal: T): T {
  const filePath = path.join(prodDir, fileName);
  if (!fs.existsSync(filePath)) return defaultVal;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
  } catch {
    return defaultVal;
  }
}

function writeLocalFile<T>(fileName: string, data: T): void {
  const filePath = path.join(prodDir, fileName);
  if (!fs.existsSync(prodDir)) {
    fs.mkdirSync(prodDir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

export async function readStore<T>(key: string, fileName: string, defaultVal: T): Promise<T> {
  const redis = getRedisConfig();
  if (!redis) {
    return readLocalFile(fileName, defaultVal);
  }

  try {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (json.result !== null && json.result !== undefined) {
        return typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
      }
    }
  } catch (err) {
    console.error(`Redis readStore error for ${key}:`, err);
  }

  // Seed Redis from local JSON on first access
  const seed = readLocalFile(fileName, defaultVal);
  await writeStore(key, fileName, seed);
  return seed;
}

export async function writeStore<T>(key: string, fileName: string, data: T): Promise<void> {
  const redis = getRedisConfig();
  if (!redis) {
    writeLocalFile(fileName, data);
    return;
  }

  try {
    await fetch(`${redis.url}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(data)),
    });
  } catch (err) {
    console.error(`Redis writeStore error for ${key}:`, err);
    throw err;
  }
}
