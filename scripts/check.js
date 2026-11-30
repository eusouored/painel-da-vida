// Verificações rápidas que rodam no CI e antes de gerar o instalador.
// Sem dependências: só o Node.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
let falhas = 0;
const ok = msg => console.log('ok   ' + msg);
const falha = msg => { falhas++; console.error('FALHA ' + msg); };

// 1. Sintaxe de todo o JavaScript do projeto.
for (const f of ['main.js', 'preload.js', 'covers.js', 'afterPack.js', 'scripts/nsis-paths.js', 'scripts/check.js', 'app/app.js']) {
  try { new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f }); ok('sintaxe ' + f); }
  catch (e) { falha(`sintaxe ${f}: ${e.message}`); }
}

// 2. index.html: chaves do CSS equilibradas e o script do app referenciado.
const html = fs.readFileSync(path.join(root, 'app/index.html'), 'utf8');
const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1];
const abre = (css.match(/\{/g) || []).length, fecha = (css.match(/\}/g) || []).length;
abre === fecha ? ok('CSS com chaves equilibradas') : falha(`CSS com ${abre} "{" e ${fecha} "}"`);
/src="app\.js"/.test(html) ? ok('index.html carrega app.js') : falha('index.html não carrega app.js');

// 3. Versão: package.json, notas da versão e CHANGELOG andam juntos.
const pkg = require(path.join(root, 'package.json'));
fs.existsSync(path.join(root, 'docs/notas-de-versao', pkg.version + '.md'))
  ? ok('notas da versão ' + pkg.version) : falha('faltam docs/notas-de-versao/' + pkg.version + '.md');
fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes('[' + pkg.version + ']')
  ? ok('CHANGELOG cita ' + pkg.version) : falha('CHANGELOG.md não cita a versão ' + pkg.version);

// 4. Nada de dados pessoais ou caminhos de máquina no código versionado.
const proibidos = [/[A-Z]:\\Users\\/i, /\/home\/[a-z]/, /\/root\//, /onedrive[\\/]/i, /@(gmail|hotmail|outlook|yahoo)\./i];
const textos = ['main.js', 'preload.js', 'covers.js', 'afterPack.js', 'app/app.js', 'app/index.html', 'installer.nsi', 'make-installer.sh', 'README.md'];
for (const f of textos) {
  const t = fs.readFileSync(path.join(root, f), 'utf8');
  const achou = proibidos.find(r => r.test(t));
  achou ? falha(`${f} contém algo que parece pessoal ou de uma máquina específica (${achou})`) : null;
}
ok('sem caminhos pessoais nos arquivos principais');

if (falhas) { console.error(`\n${falhas} verificação(ões) falharam.`); process.exit(1); }
console.log('\nTudo certo.');
