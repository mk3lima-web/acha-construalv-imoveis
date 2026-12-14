import { build } from 'esbuild';
import { mkdir, copyFile, cp, rm, writeFile } from 'node:fs/promises';
await mkdir('dist/server', { recursive: true });
await build({ entryPoints: ['server/app.ts'], outfile: 'dist/server/index.js', bundle: true, format: 'esm', platform: 'browser', external: ['node:*'], target: 'es2022', minify: true });
await mkdir('dist/.openai', { recursive: true });
// A checkout from GitHub omits the project-specific Sites manifest.
const manifest = 'dist/.openai/hosting.json';
try {
  await copyFile('.openai/hosting.json', manifest);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  await rm(manifest, { force: true });
  console.log('Sites manifest absent. Skipping hosting metadata.');
}
await cp('drizzle', 'dist/drizzle', { recursive: true });
await writeFile('dist/server/wrangler.json', JSON.stringify({ name: 'imobiliaria', main: 'index.js', compatibility_date: '2026-11-12', compatibility_flags: ['nodejs_compat'], assets: { directory: '../client', binding: 'ASSETS', not_found_handling: 'single-page-application', run_worker_first: true }, d1_databases: [{ binding: 'DB', database_name: 'imobiliaria', database_id: 'provisioned-by-sites', migrations_dir: '../drizzle' }] }, null, 2));
console.log('Worker, client and migrations packaged.');
