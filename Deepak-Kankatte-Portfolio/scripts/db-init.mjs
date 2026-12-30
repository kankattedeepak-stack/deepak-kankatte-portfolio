// Use Wrangler's local emulator and the same D1 binding as vite.config.ts.
// The database is private to this folder. Previously applied migrations are skipped.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { projectRoot } from './sites-env.mjs';

const wrangler = join(projectRoot, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const result = spawnSync(process.execPath, [
  wrangler, 'd1', 'migrations', 'apply', 'DB', '--local',
  '--config', 'wrangler.local.json', '--persist-to', '.wrangler/state',
], {
  cwd: projectRoot,
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, CI: 'true' },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
