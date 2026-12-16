import { build } from 'esbuild';
import { copyFileSync } from 'fs';
await build({
  entryPoints: { app: 'src/main.js' }, bundle: true, format: 'esm', minify: true,
  outdir: 'public', target: ['safari15', 'chrome100'], sourcemap: false, logLevel: 'info',
});
copyFileSync('src/style.css', 'public/app.css');
