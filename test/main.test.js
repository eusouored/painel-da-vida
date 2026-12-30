// Testes do processo principal sem o Electron: main.js roda no Node com um "electron" falso
// que guarda os canais (ipcMain.handle) e o protocolo arquivo://. Rodar com: node --test test/main.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const MAIN = path.join(ROOT, 'main.js');
const APP_URL = pathToFileURL(path.join(ROOT, 'app', 'index.html')).href;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(24, 1)]);
const HTML = Buffer.from('<html><script>alert(1)</script></html>');
const PDF = Buffer.from('%PDF-1.4\n%fim\n');

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-main-'));
const ud = path.join(tmpBase, 'userData');
const root = path.join(tmpBase, 'Painel da Vida');
const dados = path.join(root, 'dados');
const copias = path.join(dados, 'copias');
const watchers = [];
let M;
let selectedFolder = null;

// Carrega main.js uma vez, com fs.watch registrado para ser fechado no fim (senão o processo não termina).
async function loadMain() {
  fs.mkdirSync(ud, { recursive: true });
  fs.writeFileSync(path.join(ud, 'config.json'), JSON.stringify({ folder: root, reminder: { on: false, time: '21:00' }, autostart: false }));
  const intervals = {}, notes = [], messages = [];
  const handlers = {}, protocols = {}, winEvents = {}, appEvents = {}, js = [], lifecycle = { quits: 0, shows: 0, focuses: 0, flushResult: { ok: true } };
  const noop = () => {};
  const wc = { on: noop, once: noop, send: (...args) => messages.push(args), executeJavaScript: async code => { js.push(code); return lifecycle.flushResult; }, session: { availableSpellCheckerLanguages: [] }, setWindowOpenHandler: noop };
  class BrowserWindow { constructor() { this.webContents = wc; this.hidden = 0; } on(ev, fn) { (winEvents[ev] = winEvents[ev] || []).push(fn); } once() {} removeMenu() {} loadURL() {} isDestroyed() { return false; } isMinimized() { return false; } show() { lifecycle.shows++; } focus() { lifecycle.focuses++; } hide() { this.hidden++; } }
  const electron = {
    app: { getPath: k => (k === 'userData' ? ud : tmpBase), getVersion: () => '0.0.0-teste', isPackaged: false,
      requestSingleInstanceLock: () => true, on: (ev, fn) => { (appEvents[ev] = appEvents[ev] || []).push(fn); }, quit: () => { lifecycle.quits++; }, setAppUserModelId: id => { lifecycle.appId = id; }, setLoginItemSettings: noop,
      setAsDefaultProtocolClient: noop, whenReady: () => Promise.resolve(), commandLine: { appendSwitch: noop } },
    BrowserWindow, Tray: class { setToolTip() {} setContextMenu() {} on() {} },
    Menu: { buildFromTemplate: () => ({ popup: noop }) },
    Notification: Object.assign(class { constructor(options) { this.options = options; } on() {} show() { notes.push(this.options); } }, { isSupported: () => false }),
    nativeImage: { createFromPath: () => ({ isEmpty: () => false, resize: () => ({}) }) },
    nativeTheme: { shouldUseDarkColors: false },
    protocol: { registerSchemesAsPrivileged: noop, handle: (s, fn) => { protocols[s] = fn; } },
    session: { defaultSession: { setPermissionRequestHandler: noop, setPermissionCheckHandler: noop } },
    net: {}, shell: { openPath: noop, openExternal: noop },
    dialog: { showOpenDialog: async () => selectedFolder ? ({ canceled: false, filePaths: [selectedFolder] }) : ({ canceled: true, filePaths: [] }), showSaveDialog: async () => ({ canceled: true }) },
    ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
    screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1366, height: 728 } }), getAllDisplays: () => [] },
    powerMonitor: { on: noop, once: noop }
  };
  const origLoad = Module._load, origInterval = global.setInterval;
  Module._load = function (req) { return req === 'electron' ? electron : origLoad.apply(this, arguments); };
  global.setInterval = fn => { intervals[fn.name] = fn; return 0; }; // lembrete e verificação de mudanças a cada minuto
  try {
    delete require.cache[MAIN];
    require(MAIN);
    await new Promise(r => setImmediate(r)); // whenReady().then(...)
  } finally { Module._load = origLoad; global.setInterval = origInterval; }
  const ev = { senderFrame: { url: APP_URL + '#hoje' } };
  return { intervals, notes, messages, Notification: electron.Notification, handlers, protocols, winEvents, appEvents, js, lifecycle, net: electron.net, call: (ch, ...args) => handlers[ch](ev, ...args) };
}

// Simula outro computador (Google Drive) mudando o arquivo, com mtime claramente diferente.
function external(file, text) {
  fs.writeFileSync(file, text);
  const t = new Date(Date.now() + 5000);
  fs.utimesSync(file, t, t);
}
const noTmp = dir => !fs.readdirSync(dir).some(f => /\.tmp-\d+$/.test(f));

test('Electron de desenvolvimento usa um identificador separado do atalho instalado', () => {
  assert.equal(M.lifecycle.appId, require('../package.json').build.appId + '.dev');
});

test.before(async () => {
  fs.mkdirSync(dados, { recursive: true });
  fs.writeFileSync(path.join(root, 'painel-da-vida.json'), '{}');
  const origWatch = fs.watch;
  fs.watch = function () { const w = origWatch.apply(this, arguments); watchers.push(w); return w; };
  M = await loadMain();
  assert.ok(M.protocols.arquivo, 'protocolo arquivo:// registrado');
});
test.after(() => {
  for (const w of watchers) try { w.close(); } catch (e) { /* já fechado */ }
  fs.rmSync(tmpBase, { recursive: true, force: true });
});

test('primeira gravação: ok e sem temporário sobrando', async () => {
  assert.deepEqual(await M.call('data:readAll'), { docs: {}, bad: [] });
  assert.deepEqual(await M.call('data:write', 'core', { a: 1 }), { ok: true });
  assert.equal(fs.readFileSync(path.join(dados, 'core.json'), 'utf8'), '{"a":1}');
  assert.ok(noTmp(dados));
});

test('mudança externa: {conflict:true} e o arquivo fica intacto; depois de reler, grava', async () => {
  const file = path.join(dados, 'core.json');
  external(file, '{"a":"outro PC"}');
  assert.deepEqual(await M.call('data:write', 'core', { a: 2 }), { conflict: true });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"a":"outro PC"}');
  assert.deepEqual((await M.call('data:read', 'core')).doc, { a: 'outro PC' });
  assert.deepEqual(await M.call('data:write', 'core', { a: 3 }), { ok: true });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"a":3}');
  assert.ok(noTmp(dados));
});

test('mudança externa durante a gravação (entre a cópia e a troca): {conflict:true}, sem temporário', async () => {
  const file = path.join(dados, 'core.json');
  const origOpen = fs.promises.open;
  fs.promises.open = async function (p) {
    if (String(p).startsWith(file + '.tmp-')) external(file, '{"a":"chegou agora"}');
    return origOpen.apply(this, arguments);
  };
  try { assert.deepEqual(await M.call('data:write', 'core', { a: 4 }), { conflict: true }); } finally { fs.promises.open = origOpen; }
  assert.equal(fs.readFileSync(file, 'utf8'), '{"a":"chegou agora"}');
  assert.ok(noTmp(dados));
  await M.call('data:read', 'core');
  assert.deepEqual(await M.call('data:write', 'core', { a: 5 }), { ok: true });
});

test('remoção externa é notificada e uma gravação não recria silenciosamente arquivo conhecido', async () => {
  const file = path.join(dados, 'removed.json');
  fs.writeFileSync(file, '{}');
  await M.call('data:readAll');
  fs.rmSync(file);
  M.intervals.notifyChanges();
  assert.ok(M.messages.some(([channel, keys]) => channel === 'data:changed' && keys.includes('removed')));
  assert.deepEqual(await M.call('data:write', 'removed', { a: 'local' }), { conflict: true });
  assert.ok(!fs.existsSync(file));
  assert.deepEqual(await M.call('data:read', 'removed'), { missing: true });
  assert.deepEqual(await M.call('data:write', 'removed', { a: 'confirmado' }), { ok: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { a: 'confirmado' });
});

test('assinatura detecta substituição com mesmo mtime e tamanho', async () => {
  const file = path.join(dados, 'signature.json');
  await M.call('data:write', 'signature', { v: 'aa' });
  const stamp = new Date('2025-01-01T00:00:00Z');
  fs.utimesSync(file, stamp, stamp);
  await M.call('data:read', 'signature');
  const old = fs.statSync(file);
  fs.writeFileSync(file + '.new', '{"v":"bb"}');
  fs.utimesSync(file + '.new', stamp, stamp);
  fs.renameSync(file + '.new', file);
  assert.equal(fs.statSync(file).mtimeMs, old.mtimeMs);
  assert.equal(fs.statSync(file).size, old.size);
  assert.deepEqual(await M.call('data:write', 'signature', { v: 'cc' }), { conflict: true });
  assert.deepEqual(await M.call('data:delete', 'signature'), { deleted: false, conflict: true });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"v":"bb"}');
});

test('data:read só informa missing para ENOENT e preserva o conhecimento em outro erro de stat', async () => {
  const file = path.join(dados, 'read-error.json');
  await M.call('data:write', 'read-error', { v: 1 });
  await M.call('data:read', 'read-error');
  const origStat = fs.statSync;
  fs.statSync = function (name) {
    if (String(name) === file) throw Object.assign(new Error('bloqueado'), { code: 'EACCES' });
    return origStat.apply(this, arguments);
  };
  try { assert.deepEqual(await M.call('data:read', 'read-error'), { bad: true }); }
  finally { fs.statSync = origStat; }
  assert.deepEqual(await M.call('data:write', 'read-error', { v: 2 }), { ok: true });
});

test('snapshot aborta se um arquivo mudar durante a cópia mesmo com mtime e tamanho preservados', async () => {
  const a = path.join(dados, 'snap-a.json'), b = path.join(dados, 'snap-b.json');
  await M.call('data:write', 'snap-a', { v: 'aa' });
  await M.call('data:write', 'snap-b', { v: 'bb' });
  const stamp = new Date('2025-01-01T00:00:00Z');
  fs.utimesSync(b, stamp, stamp);
  const origCopy = fs.promises.copyFile;
  let changed = false;
  fs.promises.copyFile = async function (src, dest) {
    const result = await origCopy.apply(this, arguments);
    if (!changed && String(src) === a) {
      changed = true;
      fs.writeFileSync(b + '.new', '{"v":"cc"}');
      fs.utimesSync(b + '.new', stamp, stamp);
      fs.renameSync(b + '.new', b);
    }
    return result;
  };
  let result;
  try { result = await M.call('data:snapshot', 'versao-alterada'); }
  finally { fs.promises.copyFile = origCopy; }
  assert.equal(result, false);
  const moments = path.join(copias, 'momentos');
  assert.ok(!fs.existsSync(moments) || !fs.readdirSync(moments).some(n => n.startsWith('versao-alterada ')));
});

test('limites: documento grande demais ou vazio', async () => {
  assert.deepEqual(await M.call('data:write', 'grande', { s: 'x'.repeat(20 * 1024 * 1024) }), { error: 'grande' });
  assert.deepEqual(await M.call('data:write', 'vazio', undefined), { error: 'grande' });
  assert.ok(!fs.existsSync(path.join(dados, 'grande.json')));
});

test('chaves: só texto no padrão (nada de listas ou objetos convertidos)', async () => {
  const bad = [['core'], { toString: () => 'core' }, 42, null, undefined, '../x', 'CORE', 'core.json', 'x'.repeat(41), ''];
  for (const k of bad) {
    assert.deepEqual(await M.call('data:write', k, {}), { error: 'chave' }, String(k));
    assert.deepEqual(await M.call('data:read', k), { error: 'chave' }, String(k));
    assert.deepEqual(await M.call('data:delete', k), { deleted: false, error: 'chave' }, String(k));
    assert.deepEqual(await M.call('data:conflict', k, {}), { error: 'chave' }, String(k));
  }
});

test('apagar com {skipSnapshot:true} não cria momento; sem a opção, cria', async () => {
  await M.call('data:write', 'tx-2025', { t: [] });
  assert.deepEqual(await M.call('data:delete', 'tx-2025', { skipSnapshot: true }), { deleted: true });
  assert.ok(!fs.existsSync(path.join(dados, 'tx-2025.json')));
  assert.ok(!fs.existsSync(path.join(copias, 'momentos')), 'nenhuma pasta de momentos');
  await M.call('data:write', 'log-2026', { days: {} });
  assert.deepEqual(await M.call('data:delete', 'log-2026'), { deleted: true });
  assert.ok(!fs.existsSync(path.join(dados, 'log-2026.json')));
  const mom = fs.readdirSync(path.join(copias, 'momentos'));
  assert.ok(mom.some(d => d.startsWith('antes de apagar log-2026') && fs.existsSync(path.join(copias, 'momentos', d, 'log-2026.json'))));
});

test('data:delete protege arquivo conhecido, falha de snapshot e substituição externa', async () => {
  const file = path.join(dados, 'edu.json');
  await M.call('data:write', 'edu', { v: 1 });
  await M.call('data:read', 'edu');
  const origCopy = fs.promises.copyFile;
  fs.promises.copyFile = async function (src, dest) {
    if (String(src) === file) throw Object.assign(new Error('disco indisponível'), { code: 'EIO' });
    return origCopy.apply(this, arguments);
  };
  try { assert.deepEqual(await M.call('data:delete', 'edu'), { deleted: false, error: 'snapshot' }); }
  finally { fs.promises.copyFile = origCopy; }
  assert.equal(fs.readFileSync(file, 'utf8'), '{"v":1}', 'falha ao criar snapshot impede exclusão');
  assert.ok(!fs.readdirSync(copias).some(n => n.startsWith('.momento-')));
  assert.ok(!fs.readdirSync(path.join(copias, 'momentos')).some(n => n.startsWith('antes de apagar edu ')));

  fs.promises.copyFile = async function (src, dest) {
    if (String(src) === file) external(file, '{"v":"externo"}');
    return origCopy.apply(this, arguments);
  };
  try { assert.deepEqual(await M.call('data:delete', 'edu'), { deleted: false, conflict: true }); }
  finally { fs.promises.copyFile = origCopy; }
  assert.equal(fs.readFileSync(file, 'utf8'), '{"v":"externo"}', 'substituição durante snapshot é preservada');
  assert.deepEqual(await M.call('data:delete', 'edu', { skipSnapshot: true }), { deleted: false, conflict: true });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"v":"externo"}');
});

test('data:delete é idempotente para ausente e não apaga arquivo desconhecido', async () => {
  assert.deepEqual(await M.call('data:delete', 'ausente', { skipSnapshot: true }), { deleted: true });
  const file = path.join(dados, 'lib.json');
  fs.writeFileSync(file, '{"fora":true}');
  assert.deepEqual(await M.call('data:delete', 'lib', { skipSnapshot: true }), { deleted: false, conflict: true });
  assert.equal(fs.readFileSync(file, 'utf8'), '{"fora":true}');
  fs.rmSync(file);
});

test('snapshots simultâneos no mesmo segundo usam pastas exclusivas', async () => {
  await M.call('data:write', 'core', { snap: true });
  const [a, b] = await Promise.all([M.call('data:snapshot', 'teste'), M.call('data:snapshot', 'teste')]);
  assert.equal(a, true); assert.equal(b, true);
  const dirs = fs.readdirSync(path.join(copias, 'momentos')).filter(n => n.startsWith('teste '));
  assert.equal(dirs.length, 2);
  for (const dir of dirs) assert.ok(fs.existsSync(path.join(copias, 'momentos', dir, 'core.json')));
});

test('data:conflict guarda a versão local em copias e não mexe no conhecido', async () => {
  const r = await M.call('data:conflict', 'core', { a: 'local' });
  assert.equal(r.ok, true);
  assert.match(r.file, /^core \(conflito \d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2}\)\.json$/);
  assert.equal(fs.readFileSync(path.join(copias, r.file), 'utf8'), '{"a":"local"}');
  assert.ok(noTmp(copias));
  assert.deepEqual(await M.call('data:write', 'core', { a: 6 }), { ok: true }, 'gravação normal continua liberada');
  assert.deepEqual(await M.call('data:conflict', 'core', { s: 'x'.repeat(20 * 1024 * 1024) }), { error: 'grande' });
});

test('rodízios: cópias diárias não apagam as de conflito; conflitos guardam as 20 mais recentes', async () => {
  for (let i = 1; i <= 12; i++) fs.writeFileSync(path.join(copias, `fin (2025-01-${String(i).padStart(2, '0')}).json`), '{}');
  for (let i = 1; i <= 25; i++) fs.writeFileSync(path.join(copias, `fin (conflito 2025-02-01 10-00-${String(i).padStart(2, '0')}).json`), '{}');
  fs.writeFileSync(path.join(dados, 'fin.json'), '{}');
  await M.call('data:read', 'fin');
  assert.deepEqual(await M.call('data:write', 'fin', { b: 1 }), { ok: true });
  const daily = fs.readdirSync(copias).filter(f => /^fin \(\d{4}-\d{2}-\d{2}\)\.json$/.test(f)).sort();
  assert.equal(daily.length, 10);
  assert.equal(fs.readdirSync(copias).filter(f => f.startsWith('fin (conflito ')).length, 25, 'cópia diária não apaga conflito');
  const r = await M.call('data:conflict', 'fin', { b: 'local' });
  const conf = fs.readdirSync(copias).filter(f => f.startsWith('fin (conflito ')).sort();
  assert.equal(conf.length, 20);
  assert.ok(conf.includes(r.file), 'a recém-gravada fica');
  assert.ok(!conf.includes('fin (conflito 2025-02-01 10-00-01).json'), 'as mais antigas saem');
  assert.ok(fs.readdirSync(copias).some(f => f.startsWith('core (')), 'não mexe nas cópias de outra parte');
});

test('asset:save confere os bytes com o tipo informado', async () => {
  await assert.rejects(() => M.call('asset:save', PNG, 'image/jpeg'), /tipo não confere/);
  await assert.rejects(() => M.call('asset:save', HTML, 'image/png'), /tipo não confere/);
  await assert.rejects(() => M.call('asset:save', PNG, 'application/pdf'), /tipo não confere/);
  await assert.rejects(() => M.call('asset:save', PNG, 'text/html'), /tipo não aceito/);
  const a = await M.call('asset:save', PNG, 'image/png');
  assert.match(a.id, /^[a-f0-9]{24}\.png$/);
  assert.deepEqual(fs.readFileSync(path.join(root, 'arquivos', a.id)), PNG);
  const p = await M.call('asset:save', PDF, 'application/pdf');
  assert.match(p.id, /\.pdf$/);
  const ok = await M.protocols.arquivo({ url: a.url });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/png');
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await ok.arrayBuffer()), PNG);
});

test('arquivo://: 404 para caminhos fora de arquivos/ e ids inexistentes', async () => {
  for (const u of ['arquivo://local/..%2Fdados%2Fcore.json', 'arquivo://local/..%2F..%2Fpainel-da-vida.json', 'arquivo://local/%2e%2e%2fdados%2fcore.json',
    'arquivo://outro/' + 'a'.repeat(24) + '.png', 'arquivo://local/' + 'b'.repeat(24) + '.png']) {
    const r = await M.protocols.arquivo({ url: u });
    assert.equal(r.status, 404, u);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  }
});

test('cfg:get informa autostartSupported (booleano)', async () => {
  const c = await M.call('cfg:get');
  assert.equal(typeof c.autostartSupported, 'boolean');
  assert.equal(c.autostartSupported, false, 'fora do Windows empacotado');
});

test('cfg:set confirma somente depois da persistência e mantém autostart após sucesso', async t => {
  const file = path.join(ud, 'config.json'), before = fs.readFileSync(file, 'utf8');
  const original = fs.writeFileSync;
  fs.writeFileSync = function (target, ...args) {
    if (String(target).includes('config.json.tmp-')) { const e = new Error('falha simulada'); e.code = 'EIO'; throw e; }
    return original.call(this, target, ...args);
  };
  try { assert.throws(() => M.call('cfg:set', { autostart: true }), /falha simulada/); }
  finally { fs.writeFileSync = original; }
  assert.equal((await M.call('cfg:get')).autostart, false);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  const result = await M.call('cfg:set', { autostart: true });
  assert.equal(result.autostart, true);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).autostart, true);
});

test('troca de pasta preserva a pasta atual se config.json não puder ser gravado', async t => {
  const file = path.join(ud, 'config.json'), original = fs.writeFileSync;
  const target = path.join(tmpBase, 'Nova pasta');
  selectedFolder = target;
  fs.writeFileSync = function (dest, ...args) {
    if (String(dest).includes('config.json.tmp-')) { const e = new Error('falha simulada'); e.code = 'EIO'; throw e; }
    return original.call(this, dest, ...args);
  };
  try {
    await assert.rejects(M.call('folder:choose'), /falha simulada/);
    assert.equal((await M.call('cfg:get')).folder, root);
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).folder, root);
  } finally { selectedFolder = null; fs.writeFileSync = original; }
  selectedFolder = target;
  try {
    const result = await M.call('folder:choose');
    assert.equal(result.root, path.join(target, 'Painel da Vida'));
    assert.equal((await M.call('cfg:get')).folder, result.root);
    selectedFolder = root;
    await M.call('folder:choose');
  } finally { selectedFolder = null; }
});

test('prévias cancelam os downloads anteriores e o fechamento cancela o lote atual', async t => {
  const canceled = [];
  M.net.request = ({url}) => Object.assign(new (require('node:events').EventEmitter)(), {
    setHeader() {}, end() {}, abort() { canceled.push(url); }
  });
  t.after(() => { delete M.net.request; });
  const urls = ['a','b','c'].map(id => 'https://images.justwatch.com/poster/'+id+'.jpg');
  const old = M.call('cover:previews', urls.slice(0,2));
  const current = M.call('cover:previews', urls.slice(2));
  assert.deepEqual(canceled, urls.slice(0,2));
  assert.deepEqual(await old, []);
  await M.call('cover:previews', []);
  assert.deepEqual(canceled, urls);
  assert.deepEqual(await current, []);
});

test('preload e main expõem exatamente os mesmos canais', () => {
  const pre = fs.readFileSync(path.join(ROOT, 'preload.js'), 'utf8');
  const invoked = new Set([...pre.matchAll(/invoke\('([^']+)'/g)].map(m => m[1]));
  assert.deepEqual([...invoked].sort(), Object.keys(M.handlers).sort());
  assert.ok(invoked.has('data:conflict'));
});

// Por último: depois do 'session-end' a janela fecha de vez (quitting), o que muda o 'close' dos testes seguintes.
test('desligar o Windows: query-session-end só grava (pode ser cancelado); session-end grava e deixa fechar', () => {
  const emit = ev => { for (const fn of M.winEvents[ev] || []) fn({ reasons: ['shutdown'] }); };
  const close = () => { let prevented = false; for (const fn of M.winEvents.close || []) fn({ preventDefault: () => { prevented = true; } }); return prevented; };
  assert.ok((M.winEvents['query-session-end'] || []).length, 'ouve query-session-end');
  assert.ok((M.winEvents['session-end'] || []).length, 'ouve session-end');
  const n = M.js.length;
  emit('query-session-end');
  assert.ok(M.js.slice(n).some(c => c.includes('__pvFlush')), 'pede a gravação já no query-session-end');
  assert.equal(close(), true, 'desligamento ainda pode ser cancelado: fechar continua indo para a bandeja');
  const m = M.js.length;
  emit('session-end');
  assert.ok(M.js.slice(m).some(c => c.includes('__pvFlush')), 'pede a gravação no session-end');
  assert.equal(close(), false, 'depois do session-end a janela fecha de vez');
});

test('origem: só a página do app chama os canais', async () => {
  for (const [name, handler] of Object.entries(M.handlers)) {
    assert.throws(() => handler({ senderFrame: { url: 'https://exemplo.invalid/' } }), /origem/, name);
    assert.throws(() => handler({ senderFrame: null }), /origem/, name);
  }
});

test('atualização: second-instance só conclui a saída depois de flush bem-sucedido', async () => {
  const M = await loadMain();
  const second = M.appEvents['second-instance'] || [], before = M.appEvents['before-quit'] || [];
  assert.equal(second.length, 1); assert.equal(before.length, 1);
  const emitSecond = () => second[0]({}, ['--quit-for-update']);
  const beforeQuit = () => { let prevented = false; before[0]({ preventDefault: () => { prevented = true; } }); return prevented; };

  M.lifecycle.flushResult = { ok: false };
  emitSecond();
  assert.equal(beforeQuit(), true, 'aguarda a gravação');
  await new Promise(r => setImmediate(r));
  assert.equal(M.lifecycle.quits, 1, 'não pede uma segunda saída quando a gravação falha');
  assert.equal(M.lifecycle.shows, 1, 'restaura a janela depois de falha');

  M.lifecycle.flushResult = { ok: true };
  emitSecond();
  assert.equal(beforeQuit(), true);
  await new Promise(r => setImmediate(r));
  assert.equal(M.lifecycle.quits, 3, 'pede a saída depois da gravação confirmada');
  assert.ok(M.js.some(c => c.includes('__pvFlush')));
});


test('lembrete de cuidado respeita a antecedência, ignora concluídos e não repete nem expõe o motivo', () => {
  const original = M.Notification.isSupported;
  const core = path.join(dados,'core.json');
  const previous = fs.existsSync(core) ? fs.readFileSync(core) : null;
  const now = new Date(Date.now()+10*60000);
  const pad = n => String(n).padStart(2,'0');
  const appointment = { id:'c', pillar:'saude', text:'Título particular', due:[now.getFullYear(), pad(now.getMonth()+1), pad(now.getDate())].join('-'), time:pad(now.getHours())+':'+pad(now.getMinutes()),advance:'30' };
  try {
    M.Notification.isSupported = () => true;
    const tick = steps => { fs.writeFileSync(core, JSON.stringify({steps})); M.intervals.tickReminder(); };
    const count = M.notes.length;
    tick([{...appointment,done:true},{...appointment,advance:'0'}]);
    assert.equal(M.notes.length,count);
    tick([appointment]);tick([appointment]);
    assert.equal(M.notes.length,count+1);
    assert.doesNotMatch(JSON.stringify(M.notes.at(-1)),/Título particular/);
  } finally {
    M.Notification.isSupported = original;
    if(previous)fs.writeFileSync(core,previous);
    else if(fs.existsSync(core))fs.unlinkSync(core);
  }
});

test('Um conflito em Estudos impede a gravação isolada do diário',async()=>{
 const key='log-2093';
 await M.call('data:readAll');
 const result=await M.call('data:writeGroup',{[key]:{days:{}},edu:{sessions:[]}});
 assert.equal(result.ok,true);
 const file=path.join(dados,key+'.json'),prev=fs.readFileSync(file,'utf8');
 fs.writeFileSync(path.join(dados,'edu.json'),JSON.stringify({sessions:[{min:45}]}));
 assert.deepEqual(await M.call('data:writeGroup',{[key]:{days:{a:60}},edu:{sessions:[{min:60}]}}),{conflict:true});
 assert.equal(fs.readFileSync(file,'utf8'),prev);
});

test('gravação em grupo preserva a edição externa do primeiro arquivo durante a segunda troca', async t => {
  const a = path.join(dados, 'grupo-a.json'), b = path.join(dados, 'grupo-b.json');
  const rename = fs.promises.rename;
  t.mock.method(fs.promises, 'rename', async (src, dest) => {
    await rename(src, dest);
    if (dest === b) fs.writeFileSync(a, '{"externo":true}');
  });
  const docs = { 'grupo-a': { v: 1 }, 'grupo-b': { v: 2 } };
  assert.deepEqual(await M.call('data:writeGroup', docs), { conflict: true });
  assert.equal(fs.readFileSync(a, 'utf8'), '{"externo":true}');
  assert.equal(fs.existsSync(b), false);
  assert.deepEqual(await M.call('data:writeGroup', docs), { conflict: true });
});

test('falha de E/S na segunda troca restaura bytes ou remove arquivo novo e permite repetir', async t => {
  const a = path.join(dados, 'teste-a.json'), b = path.join(dados, 'teste-b.json');
  const rename = fs.promises.rename;
  let fail = true;
  t.mock.method(fs.promises, 'rename', async (src, dest) => {
    if (fail && dest === b) throw Object.assign(new Error(), { code: 'EIO' });
    await rename(src, dest);
  });
  const docs = { 'teste-a': { v: 1 }, 'teste-b': { v: 2 } };
  assert.deepEqual(await M.call('data:writeGroup', docs), { error: 'EIO' });
  assert.equal(fs.existsSync(a), false);
  const previous = '{ "v": 0 }\n';
  fs.writeFileSync(a, previous);
  await M.call('data:readAll');
  assert.deepEqual(await M.call('data:writeGroup', docs), { error: 'EIO' });
  assert.equal(fs.readFileSync(a, 'utf8'), previous);
  assert.equal(fs.existsSync(b), false);
  fail = false;
  assert.deepEqual(await M.call('data:writeGroup', docs), { ok: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(a)), docs['teste-a']);
  assert.deepEqual(JSON.parse(fs.readFileSync(b)), docs['teste-b']);
});

test('gravações simultâneas na mesma chave respeitam a ordem, inclusive em lote', async () => {
  const key = 'concorrente';
  const results = await Promise.all([
    M.call('data:write', key, { v: 1 }),
    M.call('data:writeGroup', { [key]: { v: 2 }, outra: { v: 3 } }),
    M.call('data:write', key, { v: 4 })
  ]);
  assert.deepEqual(results, [{ ok: true }, { ok: true }, { ok: true }]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dados, key + '.json'))), { v: 4 });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dados, 'outra.json'))), { v: 3 });
  assert.ok(noTmp(dados));
});

test('uma gravação pendente não migra para a pasta escolhida enquanto espera', async () => {
  selectedFolder = path.join(tmpBase, 'Outra pasta');
  try {
    const [change, write] = await Promise.all([
      M.call('folder:choose'),
      M.call('data:write', 'pendente', { v: 1 })
    ]);
    assert.notEqual(change.root, root);
    assert.deepEqual(write, { error: 'pasta-ausente' });
    assert.equal(fs.existsSync(path.join(change.root, 'dados', 'pendente.json')), false);
  } finally {
    selectedFolder = root;
    try { await M.call('folder:choose'); } finally { selectedFolder = null; }
  }
});
