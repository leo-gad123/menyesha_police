#!/usr/bin/env node
/**
 * Deploy every Edge Function to the Supabase project configured in admin/.env.
 *
 * `supabase/.temp` in this repository points at an unrelated project, so the
 * project ref is always passed explicitly and never taken from the link.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const envPath = path.join(root, 'admin', '.env');

function readEnvValue(file, key) {
  if (!existsSync(file)) return '';
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || match[1] !== key) continue;
    return match[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return '';
}

const supabaseUrl =
  process.env.VITE_SUPABASE_URL?.trim() || readEnvValue(envPath, 'VITE_SUPABASE_URL');
if (!supabaseUrl) {
  console.error('Missing VITE_SUPABASE_URL. Set it in admin/.env or in the shell.');
  process.exit(1);
}

let projectRef;
try {
  projectRef = new URL(supabaseUrl).hostname.split('.')[0];
} catch {
  console.error(`Invalid VITE_SUPABASE_URL: ${supabaseUrl}`);
  process.exit(1);
}

const supabaseCli = path.join(root, 'node_modules', 'supabase', 'dist', 'supabase.js');
if (!existsSync(supabaseCli)) {
  console.error('The Supabase CLI is not installed. Run "npm install" first.');
  process.exit(1);
}

console.log(`Deploying all Edge Functions to ${projectRef} (${supabaseUrl})\n`);

// --use-api bundles the functions in Supabase's runtime, so Docker is optional.
const result = spawnSync(
  process.execPath,
  [supabaseCli, 'functions', 'deploy', `--remote=${projectRef}`, '--use-api', '--yes'],
  { cwd: root, stdio: 'inherit' },
);
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log('\nDeployment finished. If browsers still cannot reach the functions, set');
console.log('the dashboard origin secret (comma-separate staging origins as needed):\n');
console.log(`  npx supabase secrets set --remote=${projectRef} \\`);
console.log('    ADMIN_DASHBOARD_ORIGIN=https://<admin-dashboard> \\');
console.log('    ADMIN_DASHBOARD_ORIGINS=https://<admin-dashboard>,http://localhost:5173\n');
