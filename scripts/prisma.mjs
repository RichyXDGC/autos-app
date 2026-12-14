#!/usr/bin/env node
/**
 * Ejecuta Prisma cargando primero `.env` y después `.env.local`.
 *
 * Neon escribe las variables de conexión en `.env` (o `.env.local` si no
 * existe `.env`). Node 22 permite varios `--env-file`; el último archivo
 * sobrescribe al anterior, por lo que `.env.local` tiene prioridad.
 *
 * Uso: node scripts/prisma.mjs <comando> [args...]
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFiles = [resolve(root, '.env')];
const localEnv = resolve(root, '.env.local');
if (existsSync(localEnv)) {
  envFiles.push(localEnv);
}

const prismaCli = resolve(root, 'node_modules', 'prisma', 'build', 'index.js');
if (!existsSync(prismaCli)) {
  console.error('No se encontró el CLI de Prisma en node_modules/prisma.');
  process.exit(1);
}

const nodeArgs = envFiles
  .filter((file) => existsSync(file))
  .map((file) => `--env-file=${file}`);
nodeArgs.push(prismaCli, ...process.argv.slice(2));

const result = spawnSync(process.execPath, nodeArgs, {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

process.exit(result.status ?? 1);
