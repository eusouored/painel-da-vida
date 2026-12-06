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

// Carrega main.js uma vez, com fs.watch registrado para ser fechado no fim (senão o processo não termina).
async function loadMain() {
  fs.mkdirSync(ud, { recursive: true });
  fs.writeFileSync(path.join(ud, 'config.json'), JSON.stringify({ folder: root, reminder: { on: false, time: '21:00' }, autostart: false }));
  const handlers = {}, protocols = {}, winEvents = {}, js = [];
  const noop = () => {};
  const wc = { on: noop, once: noop, send: noop, executeJavaScript: async code => { js.push(code); return null; }, session: { availableSpellCheckerLanguages: [] }, setWindowOpenHandler: noop };
  class BrowserWindow { constructor() { this.webContents = wc; this.hidden = 0; } on(ev, fn) { (winEvents[ev] = winEvents[ev] || []).push(fn); } once() {} removeMenu() {} loadURL() {} isDestroyed() { return false; } show() {} hide() { this.hidden++; } }
  const electron = {
    app: { getPath: k => (k === 'userData' ? ud : tmpBase), getVersion: () => '0.0.0-teste', isPackaged: false,
      requestSingleInstanceLock: () => true, on: noop, quit: noop, setAppUserModelId: noop, setLoginItemSettings: noop,
      setAsDefaultProtocolClient: noop, whenReady: () => Promise.resolve(), commandLine: { appendSwitch: noop } },
    BrowserWindow, Tray: class { setToolTip() {} setContextMenu() {} on() {} },
    Menu: { buildFromTemplate: () => ({ popup: noop }) },
    Notification: Object.assign(class { on() {} show() {} }, { isSupported: () => false }),
    nativeImage: { createFromPath: () => ({ isEmpty: () => false, resize: () => ({}) }) },
    nativeTheme: { shouldUseDarkColors: false },
    protocol: { registerSchemesAsPrivileged: noop, handle: (s, fn) => { protocols[s] = fn; } },
    session: { defaultSession: { setPermissionRequestHandler: noop, setPermissionCheckHandler: noop } },
    net: {}, shell: { openPath: noop, openExternal: noop },
    dialog: { showOpenDialog: async () => ({ canceled: true, filePaths: [] }), showSaveDialog: async () => ({ canceled: true }) },
    ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
    screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1366, height: 728 } }), getAllDisplays: () => [] },
    powerMonitor: { on: noop, once: noop }
  };
  const origLoad = Module._load, origInterval = global.setInterval;
  Module._load = function (req) { return req === 'electron' ? electron : origLoad.apply(this, arguments); };
  global.setInterval = () => 0; // lembrete e verificação de mudanças a cada minuto
  try {
    delete require.cache[MAIN];
    require(MAIN);
    await new Promise(r => setImmediate(r)); // whenReady().then(...)
  } finally { Module._load = origLoad; global.setInterval = origInterval; }
  const ev = { senderFrame: { url: APP_URL + '#hoje' } };
  return { handlers, protocols, winEvents, js, call: (ch, ...args) => handlers[ch](ev, ...args) };
}

// Simula outro computador (Google Drive) mudando o arquivo, com mtime claramente diferente.
function external(file, text) {
  fs.writeFileSync(file, text);
  const t = new Date(Date.now() + 5000);
  fs.utimesSync(file, t, t);
}
const noTmp = dir => !fs.readdirSync(dir).some(f => /\.tmp-\d+$/.test(f));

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
  await assert.rejects(async () => M.handlers['data:readAll']({ senderFrame: { url: 'https://exemplo.invalid/' } }), /origem/);
});
