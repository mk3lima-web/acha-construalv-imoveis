import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
// Sites reads production migration SQL from the source-level drizzle directory.
// Keep it at archive root alongside the built Worker and assets.
const archive = resolve(process.argv[2] || 'outputs/site-deploy.tar.gz');
if (!existsSync('dist/server/index.js')) throw new Error('Run npm run build before packaging.');
if (!existsSync('.openai/hosting.json') || !existsSync('dist/.openai/hosting.json')) {
  throw new Error('Sites packaging requires .openai/hosting.json from the linked project. Restore it and run npm run build again.');
}
const { mkdirSync } = await import('node:fs');
const { dirname } = await import('node:path');
mkdirSync(dirname(archive), { recursive: true });
const result = spawnSync('tar', ['-czf', archive, '.openai/hosting.json', 'dist', 'drizzle'], { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status || 1);
console.log(archive);
