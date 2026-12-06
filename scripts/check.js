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
for (const f of ['main.js', 'preload.js', 'covers.js', 'afterPack.js', 'scripts/nsis-paths.js', 'scripts/check.js', 'app/app.js', ...testes]) {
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
const ch = chavesCss(css);
ch.abre === ch.fecha && !ch.negativo ? ok('CSS com chaves equilibradas')
  : falha(`CSS com ${ch.abre} "{" e ${ch.fecha} "}"${ch.negativo ? ', com "}" fechando antes de abrir' : ''} (fora de comentários e textos)`);
/src="app\.js"/.test(html) ? ok('index.html carrega app.js') : falha('index.html não carrega app.js');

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
  arquivos = ['main.js', 'preload.js', 'covers.js', 'afterPack.js', 'app/app.js', 'app/index.html', 'installer.nsi', 'make-installer.sh', 'README.md', ...testes];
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
  // scripts/nsis-paths.js baixa o NSIS com versões e somas fixas: precisam ser as mesmas que o electron-builder usa.
  try {
    const bd = require(require.resolve('app-builder-lib/out/binDownload', { paths: [root] }));
    typeof bd.getBinFromUrl === 'function' ? ok('app-builder-lib/out/binDownload com getBinFromUrl (scripts/nsis-paths.js)')
      : falha('app-builder-lib/out/binDownload não exporta mais getBinFromUrl, usado por scripts/nsis-paths.js');
  } catch (e) { falha('não encontrei app-builder-lib/out/binDownload, usado por scripts/nsis-paths.js: ' + e.message); }
  const np = fs.readFileSync(path.join(root, 'scripts/nsis-paths.js'), 'utf8');
  const pedidos = [...np.matchAll(/getBinFromUrl\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/g)].map(m => ({ nome: m[1], versao: m[2], soma: m[3] }));
  const onde = { nsis: 'nsisUtil.js', 'nsis-resources': 'NsisTarget.js' };
  if (!pedidos.some(p => p.nome === 'nsis')) falha('scripts/nsis-paths.js não pede mais o NSIS com getBinFromUrl(\'nsis\', ...)');
  for (const p of pedidos) {
    const arq = path.join(root, 'node_modules/app-builder-lib/out/targets/nsis', onde[p.nome] || 'nsisUtil.js');
    let src = '';
    try { src = fs.readFileSync(arq, 'utf8'); } catch (e) { falha(`não encontrei ${rel(path.relative(root, arq))}, que define a versão de ${p.nome}`); continue; }
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    new RegExp(`getBinFromUrl\\)?\\(\\s*["']${esc(p.nome)}["']\\s*,\\s*["']${esc(p.versao)}["']\\s*,\\s*["']${esc(p.soma)}["']`).test(src)
      ? ok(`${p.nome} ${p.versao} igual ao do electron-builder (${onde[p.nome] || 'nsisUtil.js'})`)
      : falha(`scripts/nsis-paths.js pede ${p.nome} ${p.versao}, mas ${rel(path.relative(root, arq))} usa outra versão ou soma: atualize os dois juntos`);
  }
}

if (falhas) { console.error(`\n${falhas} verificação(ões) falharam.`); process.exit(1); }
console.log('\nTudo certo.');
