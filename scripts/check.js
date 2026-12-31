// Verificações rápidas que rodam no CI e antes de gerar o instalador.
// Sem dependências: só o Node (e o git, quando existe, para saber quais arquivos estão versionados).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
let falhas = 0;
const ok = msg => console.log('ok   ' + msg);
const falha = msg => { falhas++; console.error('FALHA ' + msg); };
const aviso = msg => console.log('aviso ' + msg);
const rel = f => f.split(path.sep).join('/');

// 1. Sintaxe de todo o JavaScript do projeto.
const testes = fs.existsSync(path.join(root, 'test'))
  ? fs.readdirSync(path.join(root, 'test')).filter(f => /\.test\.js$/.test(f)).sort().map(f => 'test/' + f) : [];
const scripts = ['main.js', 'preload.js', 'covers.js', 'afterPack.js', 'scripts/nsis-paths.js', 'scripts/check.js', 'scripts/uninstall-list.js', 'scripts/release.js', 'app/app.js', 'app/motion.js', 'app/reading.js', 'app/habit-icons.js', 'app/picker.js', 'mobile/server.js', 'mobile/today.js', ...testes];
if (fs.existsSync(path.join(root, 'test'))) scripts.push('test/motion.cjs');
for (const f of scripts) {
  try { new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }); ok('sintaxe ' + f); }
  catch (e) { falha(`sintaxe ${f}: ${e.message}`); }
}

// 2. index.html: chaves do CSS equilibradas (sem contar as que estão em comentários e textos) e o script do app referenciado.
function chavesCss(css) {
  let abre = 0, fecha = 0, nivel = 0, negativo = false;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') { const fim = css.indexOf('*/', i + 2); i = fim < 0 ? css.length : fim + 1; continue; }
    if (c === '"' || c === "'") {
      for (i++; i < css.length && css[i] !== c && css[i] !== '\n'; i++) if (css[i] === '\\') i++;
      continue;
    }
    if (c === '{') { abre++; nivel++; }
    else if (c === '}') { fecha++; if (--nivel < 0) negativo = true; }
  }
  return { abre, fecha, negativo };
}
const html = fs.readFileSync(path.join(root, 'app/index.html'), 'utf8');
const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
const estilos = ['app/palette.css', 'mobile/style.css'];
for (const file of ['app/index.html', ...estilos]) {
  const source = file === 'app/index.html' ? css : fs.readFileSync(path.join(root, file), 'utf8');
  const ch = chavesCss(source);
  if (!source.trim() || ch.abre !== ch.fecha || ch.negativo) falha(`${file}: CSS ausente ou com chaves desequilibradas`);
  else ok(`${file}: CSS com chaves equilibradas`);
}
const pickerScript = html.indexOf('<script src="picker.js"></script>');
const motionScript = html.indexOf('<script src="motion.js"></script>');
const appScript = html.indexOf('<script src="app.js"></script>');
if (motionScript < 0 || motionScript >= appScript) falha('Carregue motion.js antes de app.js');
if (pickerScript < 0) falha('index.html não carrega picker.js');
else if (appScript < 0) falha('index.html não carrega app.js');
else if (pickerScript >= appScript) falha('index.html deve carregar picker.js antes de app.js');
else ok('index.html carrega picker.js antes de app.js');

// 3. Versão: package.json, notas da versão e CHANGELOG andam juntos.
const pkg = require(path.join(root, 'package.json'));
fs.existsSync(path.join(root, 'docs/notas-de-versao', pkg.version + '.md'))
  ? ok('notas da versão ' + pkg.version) : falha('faltam docs/notas-de-versao/' + pkg.version + '.md');
fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes('[' + pkg.version + ']')
  ? ok('CHANGELOG cita ' + pkg.version) : falha('CHANGELOG.md não cita a versão ' + pkg.version);

// 4. "npm test" roda todos os arquivos de teste (a lista é explícita, sem padrões, para funcionar igual em qualquer terminal).
const cmdTeste = (pkg.scripts && pkg.scripts.test) || '';
const foraDoTeste = testes.filter(f => !cmdTeste.split(/\s+/).includes(f));
// O Node 22 trata cada nome como padrão de busca: um arquivo listado que não existe é pulado sem erro.
const sumidos = cmdTeste.split(/\s+/).filter(f => /^test\//.test(f) && !fs.existsSync(path.join(root, f)));
foraDoTeste.length ? falha('o script "test" do package.json não roda: ' + foraDoTeste.join(', '))
  : sumidos.length ? falha('o script "test" do package.json cita arquivo que não existe: ' + sumidos.join(', '))
  : ok(`npm test roda os ${testes.length} arquivo(s) de test/`);

// 5. Nada de dados pessoais ou caminhos de máquina em nenhum arquivo de texto versionado.
// A pasta Users do Windows vale com barra invertida simples, dupla (dentro de strings) ou barra normal.
const proibidos = [/[A-Z]:[\\/]+Users[\\/]/i, /\/home\/[a-z]/, /\/root\//, /onedrive[\\/]/i, /@(gmail|hotmail|outlook|yahoo)\./i];
const binarios = /\.(png|jpe?g|gif|webp|ico|icns|bmp|woff2?|ttf|otf|zip|7z|exe|dll|pdf|asar|lock)$/i;
let arquivos = null;
try {
  // Versionados e também os novos ainda não adicionados (menos os ignorados pelo .gitignore).
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  arquivos = [...new Set(out.split('\0').filter(Boolean))];
} catch (e) {
  aviso('git indisponível: a busca por caminhos pessoais olha só os arquivos principais');
  arquivos = [...scripts, ...estilos, 'app/index.html', 'mobile/index.html', 'installer.nsi', 'uninstall-list.nsh', 'make-installer.sh', 'scripts/nsis-close.ps1', 'README.md'];
}
arquivos = arquivos.filter(f => !/(^|\/)node_modules\//.test(f) && !binarios.test(f) && !/(^|\/)package-lock\.json$/.test(f));
let pessoais = 0, lidos = 0;
for (const f of arquivos) {
  let buf;
  try { buf = fs.readFileSync(path.join(root, f)); } catch (e) { continue; } // apagado e ainda não registrado no git
  if (buf.includes(0)) continue; // binário sem extensão conhecida
  lidos++;
  const linhas = buf.toString('utf8').split('\n');
  for (let n = 0; n < linhas.length; n++) {
    const achou = proibidos.find(r => r.test(linhas[n]));
    if (achou) { pessoais++; falha(`${rel(f)}:${n + 1} contém algo que parece pessoal ou de uma máquina específica (${achou})`); break; }
  }
}
if (!pessoais) ok(`sem caminhos pessoais (${lidos} arquivos de texto)`);

// 6. Partes internas do electron-builder das quais o build depende (podem mudar numa atualização sem aviso).
if (!fs.existsSync(path.join(root, 'node_modules'))) {
  aviso('node_modules ausente: pulei a conferência das partes internas do electron-builder (rode npm install)');
} else {
  // O "engines" do package.json não pode pedir menos Node do que o Electron instalado exige para instalar.
  const minimo = s => { const m = /^\s*>=\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*$/.exec(s || ''); return m ? [+m[1], +(m[2] || 0), +(m[3] || 0)] : null; };
  try {
    const eng = minimo(pkg.engines && pkg.engines.node);
    const ele = minimo((JSON.parse(fs.readFileSync(path.join(root, 'node_modules/electron/package.json'), 'utf8')).engines || {}).node);
    const menor = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    !ele ? ok('electron sem exigência de versão do Node em formato ">=x.y.z"')
      : eng && menor(eng, ele) >= 0 ? ok(`engines.node (${pkg.engines.node}) cobre o exigido pelo Electron (>=${ele.join('.')})`)
      : falha(`engines.node do package.json (${(pkg.engines && pkg.engines.node) || 'ausente'}) pede menos que o Electron instalado (>=${ele.join('.')}): atualize o package.json e o README`);
  } catch (e) { falha('não consegui ler node_modules/electron/package.json: ' + e.message); }
  // afterPack.js lê o cabeçalho do app.asar com readAsarHeader.
  try {
    const asar = require(require.resolve('app-builder-lib/out/asar/asar', { paths: [root] }));
    typeof asar.readAsarHeader === 'function' ? ok('app-builder-lib/out/asar/asar com readAsarHeader (afterPack.js)')
      : falha('app-builder-lib/out/asar/asar não exporta mais readAsarHeader, usado pelo afterPack.js');
  } catch (e) { falha('não encontrei app-builder-lib/out/asar/asar, usado pelo afterPack.js: ' + e.message); }
  // O instalador usa os mesmos binários de NSIS que o empacotador.
  try {
    const tools = require(require.resolve('app-builder-lib/out/toolsets/windows', { paths: [root] }));
    for (const name of ['getMakeNsisPath', 'getNsisPluginsPath']) {
      if (typeof tools[name] === 'function') ok(`Toolset Windows com ${name} (scripts/nsis-paths.js)`);
      else falha(`Toolset Windows não exporta ${name}, usado por scripts/nsis-paths.js`);
    }
  } catch (e) { falha('não encontrei o toolset Windows do electron-builder: ' + e.message); }
}

if (falhas) { console.error(`\n${falhas} verificação(ões) falharam.`); process.exit(1); }
console.log('\nTudo certo.');
