import { build } from 'esbuild';
import path from 'node:path';
const here = path.resolve('.');
await build({
  entryPoints: ['client_flow.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: '/tmp/client_flow.cjs', logLevel: 'warning',
  nodePaths: [path.resolve('../../frontend/node_modules')],
  plugins: [{ name: 'swap-supabase', setup(b) {
    b.onResolve({ filter: /^\.\/supabase$/ }, () => ({ path: path.join(here, 'supabase_for_tests.ts') }));
  } }],
});
console.log('bundled');
