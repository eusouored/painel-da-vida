import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Um único script local para o renderer isolado do Electron, sem CDN ou Node no navegador.
const { outputFiles, metafile } = await build({
  entryPoints: ['scripts/motion.mjs'], outfile: 'app/motion.js',
  platform: 'browser', target: 'chrome120', format: 'iife', bundle: true,
  minify: true, legalComments: 'inline', write: false, metafile: true
});
const deps = new Set();
for (const [path, {bytesInOutput}] of Object.entries(metafile.outputs['app/motion.js'].inputs)) {
  if (bytesInOutput && path.startsWith('node_modules/')) deps.add(path.split('/')[1]);
}
const notices = ['Gerado por npm run build:motion. Fonte em scripts/motion.mjs.'];
for (const dep of [...deps].sort()) {
  const dir = join('node_modules', dep);
  const {version} = JSON.parse(await readFile(join(dir, 'package.json')));
  const license = dep === 'tslib' ? 'LICENSE.txt' : dep === 'esm-env' ? 'LICENSE' : 'LICENSE.md';
  notices.push(dep + ' ' + version + '\n' + (await readFile(join(dir, license), 'utf8')).trim());
}
const bundle = '/*!\n' + notices.join('\n\n').replaceAll('\r\n','\n') + '\n*/\n' + outputFiles[0].text;
await writeFile('app/motion.js', bundle);
console.log('app/motion.js', Buffer.byteLength(bundle), 'bytes', [...deps].join(', '));
