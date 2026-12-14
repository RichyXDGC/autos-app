import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

for (const file of ['.env.local', '.env']) {
  let raw;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED']) {
  const value = process.env[key];
  if (!value) {
    console.log(`${key}: no definida`);
    continue;
  }
  const url = new URL(value);
  url.searchParams.set('connect_timeout', '20');
  const client = new PrismaClient({ datasources: { db: { url: url.toString() } } });
  const start = Date.now();
  try {
    await client.$queryRaw`SELECT 1`;
    console.log(`${key} OK host=${url.hostname} ${Date.now() - start}ms`);
  } catch (error) {
    console.log(`${key} FAIL host=${url.hostname} ${Date.now() - start}ms :: ${String(error.message).split('\n')[0]}`);
  } finally {
    await client.$disconnect();
  }
}
