/* Verificación rápida del estado RBAC en Neon. No imprime secretos. */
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
    if (!match || process.env[match[1]] !== undefined) {
      continue;
    }
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: (() => {
        const url = new URL(process.env.DATABASE_URL);
        if (!url.searchParams.has('connect_timeout')) {
          url.searchParams.set('connect_timeout', '20');
        }
        return url.toString();
      })(),
    },
  },
});

try {
  const roles = await prisma.role.findMany({
    select: { name: true, isActive: true, _count: { select: { permissions: true, users: true } } },
    orderBy: { name: 'asc' },
  });
  const [users, permissions, rolePermissions, refreshTokens, loginAttempts, auditLogs] =
    await Promise.all([
      prisma.user.count(),
      prisma.permission.count(),
      prisma.rolePermission.count(),
      prisma.refreshToken.count(),
      prisma.loginAttempt.count(),
      prisma.auditLog.count(),
    ]);

  console.log(`users=${users}`);
  console.log(`roles=${JSON.stringify(roles)}`);
  console.log(`permissions=${permissions}`);
  console.log(`rolePermissions=${rolePermissions}`);
  console.log(`refreshTokens=${refreshTokens}`);
  console.log(`loginAttempts=${loginAttempts}`);
  console.log(`auditLogs=${auditLogs}`);

  const logs = await prisma.auditLog.findMany({
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      actorId: true,
      metadata: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });
  console.log(`auditDetail=${JSON.stringify(logs)}`);

  const testAttempts = await prisma.loginAttempt.count({
    where: { emailAttempted: { endsWith: '@autostest.dev' } },
  });
  console.log(`testLoginAttempts=${testAttempts}`);
} finally {
  await prisma.$disconnect();
}
