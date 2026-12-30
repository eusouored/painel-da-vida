// Usa os mesmos binários legados de NSIS que o electron-builder baixa e valida.
const { getMakeNsisPath, getNsisPluginsPath } = require('app-builder-lib/out/toolsets/windows');
(async () => {
  const [compiler, plugins] = await Promise.all([getMakeNsisPath(), getNsisPluginsPath()]);
  process.stdout.write(`NSIS_DIR=${compiler.env.NSISDIR}\nNSIS_MAKENSIS=${compiler.path}\nNSIS_PLUGINS=${plugins}\n`);
})().catch(e => { console.error(e); process.exitCode = 1; });
