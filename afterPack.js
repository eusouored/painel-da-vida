// Coloca o ícone e os dados de versão no .exe sem precisar do Wine.
const fs = require('fs');
const path = require('path');
exports.default = async function (ctx) {
  const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses');
  const fuses = {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]: false
  };
  if (ctx.electronPlatformName !== 'win32') {
    // Usado só no teste em Linux: mesmas travas do Windows.
    await flipFuses(path.join(ctx.appOutDir, ctx.packager.executableName || ctx.packager.appInfo.productFilename), fuses);
    return;
  }
  const ResEdit = require('resedit');
  const exe = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
  const data = fs.readFileSync(exe);
  const pe = ResEdit.NtExecutable.from(data, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(pe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const id = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map(i => i.data));
  const vers = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const v = ctx.packager.appInfo.version.split('.').map(Number);
  for (const vi of vers) {
    vi.setFileVersion(v[0], v[1], v[2], 0);
    vi.setProductVersion(v[0], v[1], v[2], 0);
    for (const l of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(l, { FileDescription: 'Painel da Vida', ProductName: 'Painel da Vida', CompanyName: 'Painel da Vida', OriginalFilename: 'Painel da Vida.exe', InternalName: 'Painel da Vida', LegalCopyright: 'Painel da Vida' });
    }
    vi.outputToResourceEntries(res.entries);
  }
  // Verificação de integridade: o Windows procura "resources\app.asar" com barra invertida.
  // Gerado no Linux, o electron-builder grava "resources/app.asar" e o app fecharia ao abrir.
  const { readAsarHeader } = require('app-builder-lib/out/asar/asar');
  const { header } = await readAsarHeader(path.join(ctx.appOutDir, 'resources', 'app.asar'));
  const hash = require('crypto').createHash('sha256').update(header).digest('hex');
  const integ = res.entries.filter(e => String(e.type).toUpperCase() === 'INTEGRITY');
  if (integ.length !== 1) throw new Error('recurso de integridade não encontrado no executável');
  integ[0].bin = Buffer.from(JSON.stringify([{ file: 'resources\\app.asar', alg: 'SHA256', value: hash }]));
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log('  • ícone, versão e integridade aplicados ao executável');
  // Travas de segurança do Electron: o executável não pode ser usado como Node nem receber depuração por linha de comando,
  // e só abre se o pacote do app não tiver sido alterado.
  await flipFuses(exe, { ...fuses, [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true });
  console.log('  • travas de segurança aplicadas');
};
