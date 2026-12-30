'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, Notification, nativeImage, nativeTheme, protocol, session, net, screen, powerMonitor } = require('electron');
const covers = require('./covers');
const { PORT: MOBILE_PORT, createMobileServer } = require('./mobile/server');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'arquivo', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const APP_ID = 'br.painel.davida';
const MARKER = 'painel-da-vida.json';
const KEY_RE = /^[a-z0-9-]{1,40}$/;
const ASSET_RE = /^[a-z0-9]{8,40}\.(jpg|png|webp|pdf)$/;
const TYPE_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const EXT_TYPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const MAX_DOC = 20 * 1024 * 1024;
const MAX_ASSET = 25 * 1024 * 1024;
const KEEP_COPIES = 10;
const APP_URL = pathToFileURL(path.join(__dirname, 'app', 'index.html')).href;

let win = null;
let tray = null;
let quitting = false;
let flushed = false;
let updateQuitRequested = false;
let quittingAfterFlush = false;
let trayHintShown = false;
let lastNote = null;
let watcher = null;
let watchTimer = null;
const known = new Map(); // chave -> assinatura do arquivo que a janela conhece
// Endereço usado pelas notificações do Windows: ao clicar nelas (inclusive na central de
// notificações, com o "Não incomodar" ligado), o Windows abre este endereço e o painel aparece.
const LINK = 'painel-da-vida';
const LINK_ACTIONS = { 'cuidados': 'saude', 'check-in': 'visao-geral', 'abrir': '' };
const linkAction = argv => {
  for (const a of argv || []) {
    const m = /^painel-da-vida:\/\/([a-z-]+)\/?$/i.exec(String(a));
    if (m && Object.prototype.hasOwnProperty.call(LINK_ACTIONS, m[1].toLowerCase())) return LINK_ACTIONS[m[1].toLowerCase()];
  }
  return null;
};
const startLink = linkAction(process.argv);
const startHidden = process.argv.includes('--hidden') && startLink === null;
const quitForUpdate = process.argv.includes('--quit-for-update');

/* ---------- utilidades de arquivo ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
// expect (opcional): assinatura que o arquivo deve ter logo antes da troca (null = não deve existir).
// Se outro computador mudou o arquivo enquanto gravávamos, desiste com o código 'CONFLITO' e apaga o temporário.
const fileVersion = st => ({ mtimeMs: st.mtimeMs, ctimeMs: st.ctimeMs, size: st.size, ino: st.ino });
const sameVersion = (a, b) => !!a && !!b && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs && a.size === b.size && a.ino === b.ino;
const statVersion = file => {
  try { return fileVersion(fs.statSync(file)); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
};
const sameFileSet = (a, b) => a.length === b.length && a.every((f, i) => f === b[i]);
async function writeAtomic(file, text, expect) {
  const tmp = file + '.tmp-' + process.pid;
  const fh = await fs.promises.open(tmp, 'w');
  try {
    try { await fh.writeFile(text); await fh.sync(); } finally { await fh.close(); }
    for (let i = 0; ; i++) {
      if (expect !== undefined) {
        const current = statVersion(file);
        if (expect === null ? current !== null : !sameVersion(current, expect)) {
          throw Object.assign(new Error('conflito'), { code: 'CONFLITO' });
        }
      }
      try { await fs.promises.rename(tmp, file); return; } catch (e) {
        // No Windows o Google Drive, o antivírus ou o indexador podem segurar o arquivo por alguns instantes.
        if (i >= 15 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        await sleep(100 * (i + 1));
      }
    }
  } catch (error) {
    await fs.promises.rm(tmp, { force: true }).catch(() => {});
    throw error;
  }
}
function writeAtomicSync(file, text) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, text);
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; } catch (e) {
      if (i >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) { fs.rmSync(tmp, { force: true }); throw e; }
      const until = Date.now() + 50 * (i + 1); while (Date.now() < until) { /* espera curta */ }
    }
  }
}
const pad = n => String(n).padStart(2, '0');
const isoToday = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

/* ---------- configuração deste computador ---------- */
const cfgPath = () => path.join(app.getPath('userData'), 'config.json');
let cfg = { folder: '', reminder: { on: true, time: '21:00' }, autostart: true, lastNotified: '' };
function loadCfg() {
  try {
    const c = JSON.parse(fs.readFileSync(cfgPath(), 'utf8'));
    cfg = { ...cfg, ...c, reminder: { ...cfg.reminder, ...(c.reminder || {}) } };
    if (typeof cfg.folder !== 'string') cfg.folder = '';
  } catch (e) { /* primeira abertura ou arquivo ilegível: usa o padrão */ }
}
function commitCfg(next) {
  fs.mkdirSync(path.dirname(cfgPath()), { recursive: true });
  writeAtomicSync(cfgPath(), JSON.stringify(next, null, 1));
  cfg = next;
}
function saveCfg() {
  try { commitCfg(cfg); } catch (e) { /* Janela e lembretes em segundo plano tentam novamente na próxima gravação. */ }
}
const publicCfg = () => ({ folder: cfg.folder, reminder: cfg.reminder, autostart: cfg.autostart, autostartSupported: process.platform === 'win32' && app.isPackaged, version: app.getVersion() });
function applyAutostart() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: !!cfg.autostart, path: process.execPath, args: ['--hidden'] });
}

/* ---------- pasta de dados ---------- */
const dataDir = () => path.join(cfg.folder, 'dados');
const filesDir = () => path.join(cfg.folder, 'arquivos');
const copiesDir = () => path.join(dataDir(), 'copias');
const isRoot = dir => { try { return fs.existsSync(path.join(dir, MARKER)); } catch (e) { return false; } };
const rootOk = () => !!cfg.folder && isRoot(cfg.folder);
function prepareRoot(root) {
  fs.mkdirSync(path.join(root, 'dados'), { recursive: true });
  fs.mkdirSync(path.join(root, 'arquivos'), { recursive: true });
  const m = path.join(root, MARKER);
  if (!fs.existsSync(m)) writeAtomicSync(m, JSON.stringify({ app: 'painel-da-vida', criadoEm: new Date().toISOString() }, null, 1));
}
function resolveRoot(chosen) {
  if (isRoot(chosen)) return chosen;
  const base = path.basename(chosen).toLowerCase();
  if ((base === 'dados' || base === 'arquivos') && isRoot(path.dirname(chosen))) return path.dirname(chosen);
  if (base === 'painel da vida') return chosen;
  return path.join(chosen, 'Painel da Vida');
}
const inside = (parent, child) => { const r = path.relative(parent, child); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
async function chooseFolder() {
  const r = await dialog.showOpenDialog(win, {
    title: 'Escolha onde guardar os dados do Painel da Vida',
    defaultPath: cfg.folder || app.getPath('documents'),
    buttonLabel: 'Usar esta pasta',
    properties: ['openDirectory', 'createDirectory']
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const root = resolveRoot(r.filePaths[0]);
  const old = cfg.folder;
  if (old && path.resolve(old) === path.resolve(root)) return { root, copied: false, fresh: false, same: true };
  if (old && inside(old, root)) return { error: 'dentro' };
  const hadData = isRoot(root);
  let copied = false;
  if (!hadData && old && isRoot(old)) {
    fs.mkdirSync(root, { recursive: true });
    fs.cpSync(path.join(old, 'dados'), path.join(root, 'dados'), { recursive: true });
    if (fs.existsSync(path.join(old, 'arquivos'))) fs.cpSync(path.join(old, 'arquivos'), path.join(root, 'arquivos'), { recursive: true });
    copied = true;
  }
  prepareRoot(root);
  commitCfg({ ...cfg, folder: root });
  known.clear(); startWatch();
  return { root, copied, fresh: !hadData && !copied };
}
function cleanTmp() {
  try { for (const f of fs.readdirSync(dataDir())) if (/\.tmp-\d+$/.test(f)) fs.rmSync(path.join(dataDir(), f), { force: true }); } catch (e) { /* nada a limpar */ }
}
function readDocFile(key) {
  const file = path.join(dataDir(), key + '.json');
  const st = fs.statSync(file);
  // Conhecido mesmo se estiver ilegível: o painel só grava por cima dele quando você restaura um backup.
  known.set(key, fileVersion(st));
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('formato');
  return doc;
}
function readAll() {
  if (!cfg.folder) return { docs: {}, bad: [] };
  if (!rootOk()) return { error: 'pasta-ausente', folder: cfg.folder };
  cleanTmp();
  const docs = {}, bad = [];
  known.clear();
  let names = [];
  try { names = fs.readdirSync(dataDir()); } catch (e) { return { error: 'pasta-ausente', folder: cfg.folder }; }
  for (const f of names) {
    const m = f.match(/^([a-z0-9-]{1,40})\.json$/);
    if (!m) continue;
    try { docs[m[1]] = readDocFile(m[1]); } catch (e) { bad.push(m[1]); }
  }
  return { docs, bad };
}
async function keepCopy(key, file) {
  // Uma cópia por dia de cada arquivo antes de sobrescrever; guarda as 10 mais recentes.
  // O rodízio só conta as cópias diárias "chave (AAAA-MM-DD).json"; as de conflito têm o rodízio próprio (keepConflict).
  try {
    const dir = copiesDir();
    const dest = path.join(dir, key + ' (' + isoToday() + ').json');
    if (fs.existsSync(dest)) return;
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.copyFile(file, dest);
    const old = (await fs.promises.readdir(dir)).filter(f => f.startsWith(key + ' (') && /^\d{4}-\d{2}-\d{2}\)\.json$/.test(f.slice(key.length + 2))).sort();
    for (const f of old.slice(0, Math.max(0, old.length - KEEP_COPIES))) await fs.promises.rm(path.join(dir, f), { force: true });
  } catch (e) { /* a cópia é uma proteção extra; não impede a gravação */ }
}
// Versão desta janela que perdeu um conflito com outro computador: vai para copias como "chave (conflito AAAA-MM-DD HH-MM-SS).json".
// Não mexe em known (o arquivo principal continua o do outro computador). Guarda as 20 mais recentes de cada chave;
// duas no mesmo segundo ficam com a mais nova.
const KEEP_CONFLICTS = 20;
async function keepConflict(key, text) {
  const d = new Date(), dir = copiesDir();
  const name = key + ' (conflito ' + isoToday() + ' ' + pad(d.getHours()) + '-' + pad(d.getMinutes()) + '-' + pad(d.getSeconds()) + ').json';
  await fs.promises.mkdir(dir, { recursive: true });
  await writeAtomic(path.join(dir, name), text);
  try {
    const old = (await fs.promises.readdir(dir)).filter(f => f.startsWith(key + ' (conflito ') && f.endsWith(').json')).sort();
    for (const f of old.slice(0, Math.max(0, old.length - KEEP_CONFLICTS))) await fs.promises.rm(path.join(dir, f), { force: true });
  } catch (e) { /* o rodízio fica para a próxima */ }
  return name;
}
// Cópia de um momento (antes de restaurar um backup ou de apagar uma parte): pasta própria em copias, guarda as 5 mais recentes.
async function snapshot(label, keys) {
  try {
    if (!rootOk()) return false;
    const stamp = new Date(), p2 = n => String(n).padStart(2, '0');
    const name = String(label || 'cópia').replace(/[^\p{L}\p{N} -]/gu, '').slice(0, 40) + ' ' + isoToday() + ' ' + p2(stamp.getHours()) + 'h' + p2(stamp.getMinutes()) + 'm' + p2(stamp.getSeconds());
    const select = names => names.filter(f => /\.json$/.test(f) && KEY_RE.test(f.slice(0, -5)) && (!keys || keys.includes(f.slice(0, -5)))).sort();
    const files = select(await fs.promises.readdir(dataDir()));
    if (!files.length) return true;
    const before = new Map();
    for (const f of files) before.set(f, statVersion(path.join(dataDir(), f)));
    if ([...before.values()].some(v => !v)) return false;
    const base = path.join(copiesDir(), 'momentos');
    // Só uma cópia completa pode entrar no rodízio de momentos.
    const staging = await fs.promises.mkdtemp(path.join(copiesDir(), '.momento-'));
    try {
      for (const f of files) await fs.promises.copyFile(path.join(dataDir(), f), path.join(staging, f));
      const afterFiles = select(await fs.promises.readdir(dataDir()));
      if (!sameFileSet(files, afterFiles)) throw Object.assign(new Error('snapshot mudou'), { code: 'CONFLITO' });
      for (const f of files) if (!sameVersion(before.get(f), statVersion(path.join(dataDir(), f))))
        throw Object.assign(new Error('snapshot mudou'), { code: 'CONFLITO' });
      await fs.promises.mkdir(base, { recursive: true });
      for (let i = 0; ; i++) {
        const dir = path.join(base, name + (i ? ' (' + i + ')' : ''));
        try { await fs.promises.rename(staging, dir); break; }
        catch (e) {
          // O Windows também pode sinalizar EPERM quando o destino já existe.
          if (!['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(e.code) || !fs.existsSync(dir)) throw e;
        }
      }
    } catch (e) {
      await fs.promises.rm(staging, { recursive: true, force: true });
      throw e;
    }
    const all = (await fs.promises.readdir(base, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name);
    const byAge = all.map(n => { let t = 0; try { t = fs.statSync(path.join(base, n)).mtimeMs; } catch (e) { /* sem data */ } return { n, t }; }).sort((a, b) => a.t - b.t);
    for (const o of byAge.slice(0, Math.max(0, byAge.length - 5))) await fs.promises.rm(path.join(base, o.n), { recursive: true, force: true });
    return true;
  } catch (e) { return false; }
}
function changedKeys() {
  if (!rootOk()) return [];
  const out = [];
  let names = [];
  try { names = fs.readdirSync(dataDir()); } catch (e) { return out; }
  const present = new Set();
  for (const f of names) {
    const m = f.match(/^([a-z0-9-]{1,40})\.json$/);
    if (!m) continue;
    const key = m[1]; present.add(key);
    try { const current = statVersion(path.join(dataDir(), f)); if (current && !sameVersion(known.get(key), current)) out.push(key); }
    catch (e) { /* erro de leitura temporário: a próxima verificação tenta de novo */ }
  }
  for (const key of known.keys()) if (!present.has(key)) out.push(key);
  return out;
}
function notifyChanges() {
  const keys = changedKeys();
  if (keys.length && win && !win.isDestroyed()) win.webContents.send('data:changed', keys);
}
function startWatch() {
  if (watcher) { try { watcher.close(); } catch (e) { /* já fechado */ } watcher = null; }
  if (!rootOk()) return;
  try {
    watcher = fs.watch(dataDir(), () => { clearTimeout(watchTimer); watchTimer = setTimeout(notifyChanges, 600); });
    watcher.on('error', () => { watcher = null; });
  } catch (e) { watcher = null; }
}

/* ---------- lembrete ---------- */
function checkinDone(day) {
  try {
    const y = JSON.parse(fs.readFileSync(path.join(dataDir(), 'log-' + day.slice(0, 4) + '.json'), 'utf8'));
    const d = y && y.days && y.days[day];
    if (!d) return false;
    return !!(d.mood || d.sleepEnd || (d.note && String(d.note).trim()) || (d.h && Object.keys(d.h).length));
  } catch (e) { return false; }
}
function tickCare(now) {
  if (!Notification.isSupported()) return;
  let steps;
  try { steps = JSON.parse(fs.readFileSync(path.join(dataDir(), 'core.json'), 'utf8')).steps; }
  catch { return; }
  if (!Array.isArray(steps)) return;
  const previous = Array.isArray(cfg.careNotified) ? cfg.careNotified : [], sent = [];
  let count = 0;
  for (const s of steps) {
    if (!s || s.done || s.pillar !== 'saude' || !s.due || !['0', '30', '60', '1440'].includes(String(s.advance))) continue;
    const at = Date.parse(s.due + 'T' + (s.time || '09:00') + ':00');
    if (!Number.isFinite(at) || now < at - Number(s.advance) * 60000 || now > at + 60000) continue;
    const key = JSON.stringify([s.id, at, s.advance]);
    sent.push(key);
    if (!previous.includes(key)) count++;
  }
  if (count) notify('Painel da Vida', count === 1 ? 'Você tem um cuidado agendado. Abra Saúde para conferir.' : 'Você tem cuidados agendados. Abra Saúde para conferir.', 'cuidados');
  if (count || sent.length !== previous.length) { cfg.careNotified = sent; saveCfg(); }
}
function tickReminder() {
  if (!rootOk()) return;
  tickCare(Date.now());
  if (!cfg.reminder || !cfg.reminder.on) return;
  const now = new Date(), day = isoToday();
  const [hh, mm] = String(cfg.reminder.time || '21:00').split(':').map(Number);
  if (now.getHours() * 60 + now.getMinutes() < hh * 60 + (mm || 0)) return;
  if (cfg.lastNotified === day) return;
  cfg.lastNotified = day; saveCfg();
  if (checkinDone(day) || !Notification.isSupported()) return;
  notify('Painel da Vida', 'Hora do check-in de hoje. Leva só um minuto.', 'check-in');
}
const xml = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
function notify(title, body, action) {
  const opts = { title, body, icon: path.join(__dirname, 'icon.png') };
  if (process.platform === 'win32') {
    opts.toastXml = `<toast launch="${LINK}://${action}" activationType="protocol"><visual><binding template="ToastGeneric"><text>${xml(title)}</text><text>${xml(body)}</text></binding></visual></toast>`;
  }
  lastNote = new Notification(opts);
  lastNote.on('click', () => showWindow(LINK_ACTIONS[action] || undefined));
  lastNote.show();
}

/* ---------- janela e bandeja ---------- */
function showWindow(hash) {
  if (!win || win.isDestroyed()) createWindow(true);
  if (hash) win.webContents.executeJavaScript(`location.hash=${JSON.stringify('#' + hash)}`).catch(() => {});
  if (win.isMinimized()) win.restore();
  firstShow(); win.focus();
}
// Na primeira vez que a janela aparece, volta maximizada se estava assim ao fechar.
let pendingMax = false;
function firstShow() { if (pendingMax) { pendingMax = false; win.maximize(); } win.show(); }
/* ---------- tamanho e posição da janela ---------- */
// Mínimo de 640x520 para caber encaixada em meia tela (Win+seta) e em notebooks 1366x768 com escala de 125%.
const MIN_W = 320, MIN_H = 520;
function windowBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const def = { width: Math.min(1380, Math.round(wa.width * 0.92)), height: Math.min(900, Math.round(wa.height * 0.92)) };
  def.x = wa.x + Math.round((wa.width - def.width) / 2); def.y = wa.y + Math.round((wa.height - def.height) / 2);
  const w = cfg.win;
  if (!w || ![w.x, w.y, w.width, w.height].every(Number.isFinite)) return { b: def, max: false };
  // Só reaproveita a posição salva se ela ainda cair, ao menos em parte, numa tela ligada.
  const vis = screen.getAllDisplays().some(d => { const a = d.workArea; return w.x < a.x + a.width - 80 && w.x + w.width > a.x + 80 && w.y >= a.y - 10 && w.y < a.y + a.height - 60; });
  if (!vis) return { b: def, max: !!w.max };
  return { b: { x: w.x, y: w.y, width: Math.max(MIN_W, w.width), height: Math.max(MIN_H, w.height) }, max: !!w.max };
}
let boundsT = null;
function rememberBounds() {
  clearTimeout(boundsT);
  boundsT = setTimeout(() => {
    if (!win || win.isDestroyed() || win.isMinimized()) return;
    const b = win.getNormalBounds();
    cfg.win = { x: b.x, y: b.y, width: b.width, height: b.height, max: win.isMaximized() };
    saveCfg();
  }, 500);
}
/* ---------- menu do botão direito: ortografia, recortar, copiar e colar ---------- */
function contextMenu(e, p) {
  const t = [];
  if (p.misspelledWord) {
    for (const s of (p.dictionarySuggestions || []).slice(0, 5)) t.push({ label: s, click: () => win.webContents.replaceMisspelling(s) });
    if (!t.length) t.push({ label: 'Nenhuma sugestão', enabled: false });
    t.push({ label: 'Adicionar ao dicionário', click: () => win.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
  }
  if (p.isEditable) {
    t.push({ role: 'undo', label: 'Desfazer', enabled: p.editFlags.canUndo }, { type: 'separator' },
      { role: 'cut', label: 'Recortar', enabled: p.editFlags.canCut }, { role: 'copy', label: 'Copiar', enabled: p.editFlags.canCopy },
      { role: 'paste', label: 'Colar', enabled: p.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll', label: 'Selecionar tudo' });
  } else if ((p.selectionText || '').trim()) t.push({ role: 'copy', label: 'Copiar' });
  if (t.length) Menu.buildFromTemplate(t).popup({ window: win });
}
function createWindow(forceShow) {
  const wb = windowBounds();
  win = new BrowserWindow({
    ...wb.b, minWidth: MIN_W, minHeight: MIN_H,
    title: 'Painel da Vida', show: false, autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b0b0d' : '#f6f7f6',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, webviewTag: false, navigateOnDragDrop: false,
      spellcheck: true, devTools: !app.isPackaged
    }
  });
  win.removeMenu();
  pendingMax = wb.max;
  for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) win.on(ev, rememberBounds);
  win.webContents.on('context-menu', contextMenu);
  try { const L = win.webContents.session.availableSpellCheckerLanguages || []; if (L.includes('pt-BR')) win.webContents.session.setSpellCheckerLanguages(['pt-BR']); } catch (e) { /* o Windows usa o idioma do sistema */ }
  win.loadURL(APP_URL + (startLink ? '#' + startLink : ''));
  win.once('ready-to-show', () => { if (forceShow || !startHidden) firstShow(); });
  win.on('focus', notifyChanges);
  // Ao desligar ou sair do Windows a janela não pode se esconder na bandeja: isso seguraria o encerramento.
  // Os dois eventos só existem no Windows. 'query-session-end' chega antes e já começa a gravar, mas o desligamento
  // ainda pode ser cancelado, então a janela continua indo para a bandeja; 'session-end' confirma o encerramento.
  // O pedido de gravação não é esperado: o Windows pode encerrar o processo antes de ele terminar.
  const flushSoon = () => { try { win.webContents.executeJavaScript('window.__pvFlush ? window.__pvFlush() : null').catch(() => {}); } catch (e) { /* janela já fechando */ } };
  win.on('query-session-end', flushSoon);
  win.on('session-end', () => { quitting = true; flushSoon(); });
  win.on('close', e => {
    if (quitting) return;
    e.preventDefault(); win.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      notify('O Painel da Vida continua aberto', 'Ele fica na bandeja, perto do relógio, para lembrar você do check-in. Para fechar de vez, clique com o botão direito no ícone e escolha Sair.', 'abrir');
    }
  });
}
function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
  tray = new Tray(img.isEmpty() ? nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 }) : img);
  tray.setToolTip('Painel da Vida');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir o Painel da Vida', click: () => showWindow() },
    { label: 'Fazer o check-in', click: () => showWindow('visao-geral') },
    { type: 'separator' },
    { label: 'Sair', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('click', () => showWindow());
}
function assetPath(url) {
  try {
    const u = new URL(url);
    if (u.host !== 'local') return null;
    const id = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
    if (!ASSET_RE.test(id) || !rootOk()) return null;
    return path.join(filesDir(), id);
  } catch (e) { return null; }
}

/* ---------- segurança ---------- */
const fromApp = e => { try { return (e.senderFrame && e.senderFrame.url || '').split('#')[0] === APP_URL; } catch (err) { return false; } };
function handle(channel, fn) {
  ipcMain.handle(channel, (e, ...args) => {
    if (!fromApp(e)) throw new Error('origem não autorizada');
    return fn(...args);
  });
}
function harden() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-sanitized-write'));
  ses.setPermissionCheckHandler((wc, perm) => perm === 'clipboard-sanitized-write');
  app.on('web-contents-created', (ev, contents) => {
    contents.on('will-attach-webview', e => e.preventDefault());
    contents.on('will-navigate', (e, url) => { if (url.split('#')[0] !== APP_URL) e.preventDefault(); });
    contents.on('will-redirect', (e, url) => { if (url.split('#')[0] !== APP_URL) e.preventDefault(); });
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
      else if (url.startsWith('arquivo://')) { const p = assetPath(url); if (p && fs.existsSync(p)) shell.openPath(p); }
      return { action: 'deny' };
    });
  });
}

/* ---------- canais com a página ---------- */
function registerIpc() {
  // Um lote inclui a verificação de versões e eventual reversão. Nenhum outro
  // pedido de dados pode observar ou substituir arquivos no meio dessa operação.
  let pending = Promise.resolve();
  function dataHandle(channel, fn) {
    handle(channel, (...args) => {
      const folder = cfg.folder;
      const result = pending.then(() => {
        // Uma operação enfileirada antes de trocar a pasta pertence à pasta antiga.
        if (folder !== cfg.folder) {
          if (channel === 'data:snapshot') return false;
          if (channel === 'data:delete') return { deleted: false, error: 'pasta-ausente' };
          return { error: 'pasta-ausente' };
        }
        return fn(...args);
      });
      pending = result.catch(() => {}); // a rejeição continua visível ao chamador
      return result;
    });
  }

  handle('cfg:get', () => publicCfg());
  handle('cfg:set', patch => {
    const next = { ...cfg };
    const autostartChanged = typeof patch?.autostart === 'boolean';
    if (patch?.reminder) {
      const t = patch.reminder.time;
      const time = typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : cfg.reminder.time;
      if (time !== cfg.reminder.time) next.lastNotified = '';
      next.reminder = { on: !!patch.reminder.on, time };
    }
    if (autostartChanged) next.autostart = patch.autostart;
    commitCfg(next);
    if (autostartChanged) applyAutostart();
    return publicCfg();
  });
  dataHandle('folder:choose', chooseFolder);
  handle('folder:open', () => { if (rootOk()) shell.openPath(cfg.folder); });
  dataHandle('data:readAll', () => { const r = readAll(); if (!r.error) startWatch(); return r; });
  const okKey = key => typeof key === 'string' && KEY_RE.test(key);
  dataHandle('data:read', key => {
    if (!okKey(key)) return { error: 'chave' };
    if (!rootOk()) return { error: 'pasta-ausente' };
    try { return { doc: readDocFile(key) }; } catch (e) {
      if (e.code === 'ENOENT') { known.delete(key); return { missing: true }; }
      return { bad: true };
    }
  });
  // Cada grupo compartilha a mesma edição. Confira todos os destinos antes da primeira escrita.
  dataHandle('data:writeGroup', async docs => {
    if (!rootOk()) return { error: 'pasta-ausente' };
    if (!docs || typeof docs !== 'object' || Array.isArray(docs)) return { error: 'chave' };
    const dir = dataDir(), rows = [], written = [];
    try {
      for (const [key, doc] of Object.entries(docs)) {
        if (!okKey(key)) return { error: 'chave' };
        const text = JSON.stringify(doc);
        if (!text || text.length > MAX_DOC) return { error: 'grande' };
        const file = path.join(dir, key + '.json'), st = statVersion(file);
        if (known.has(key) ? !sameVersion(known.get(key), st) : !!st) return { conflict: true };
        rows.push({ key, file, text, st });
      }
      await fs.promises.mkdir(dir, { recursive: true });
      for (const row of rows) if (row.st) {
        row.previous = await fs.promises.readFile(row.file);
        await keepCopy(row.key, row.file);
      }
      for (const row of rows) {
        if (dir !== dataDir()) throw Object.assign(new Error(), { code: 'pasta' });
        await writeAtomic(row.file, row.text, row.st);
        row.after = statVersion(row.file);
        if (!row.after) throw Object.assign(new Error(), { code: 'CONFLITO' });
        written.push(row);
      }
      // Uma sincronização pode substituir um arquivo já gravado enquanto o restante do grupo é escrito.
      // Só confirme sucesso se o grupo inteiro ainda corresponder às versões que esta operação produziu.
      for (const row of rows) if (!sameVersion(statVersion(row.file), row.after))
        throw Object.assign(new Error('conflito'), { code: 'CONFLITO' });
      for (const row of rows) known.set(row.key, row.after);
      return { ok: true };
    } catch (e) {
      let clash = e.code === 'CONFLITO';
      for (const row of written.reverse()) {
        try {
          // Nunca escreva sobre uma versão que apareceu depois da nossa troca, nem após falha de rollback.
          if (!sameVersion(statVersion(row.file), row.after)) { clash = true; continue; }
          if (row.st) {
            await writeAtomic(row.file, row.previous, row.after);
            known.set(row.key, statVersion(row.file));
          } else {
            fs.unlinkSync(row.file);
            known.delete(row.key);
          }
        } catch { clash = true; }
      }
      return clash ? { conflict: true } : { error: e.code || 'gravar' };
    }
  });
  dataHandle('data:write', async (key, data) => {
    if (!okKey(key)) return { error: 'chave' };
    if (!rootOk()) return { error: 'pasta-ausente' };
    const text = JSON.stringify(data);
    if (!text || text.length > MAX_DOC) return { error: 'grande' };
    const file = path.join(dataDir(), key + '.json');
    let st;
    try { st = statVersion(file); } catch (e) { return { error: e.code || 'stat' }; }
    if (known.has(key) ? !sameVersion(known.get(key), st) : !!st) return { conflict: true };
    try {
      await fs.promises.mkdir(dataDir(), { recursive: true });
      if (st) await keepCopy(key, file);
      // Confere a assinatura de novo logo antes da troca: o Google Drive pode ter trazido outra versão nesse meio-tempo.
      await writeAtomic(file, text, st);
      const written = statVersion(file);
      if (!written) return { error: 'ENOENT' };
      known.set(key, written);
      return { ok: true };
    } catch (e) { return e.code === 'CONFLITO' ? { conflict: true } : { error: e.code || 'gravar' }; }
  });
  // opts.skipSnapshot: a página acabou de guardar um momento completo (antes de restaurar) e não quer outro por parte,
  // que empurraria aquele para fora do rodízio de 5.
  dataHandle('data:delete', async (key, opts) => {
    if (!okKey(key)) return { deleted: false, error: 'chave' };
    if (!rootOk()) return { deleted: false, error: 'pasta-ausente' };
    const file = path.join(dataDir(), key + '.json');
    const expected = known.get(key);
    try {
      const current = statVersion(file);
      if (!current) {
        if (expected) return { deleted: false, conflict: true };
        known.delete(key);
        return { deleted: true };
      }
      if (!sameVersion(current, expected)) return { deleted: false, conflict: true };
      if (opts?.skipSnapshot !== true) {
        const copied = await snapshot('antes de apagar ' + key, [key]);
        // Uma sincronização pode substituir o arquivo enquanto a cópia é feita.
        if (!sameVersion(statVersion(file), expected)) return { deleted: false, conflict: true };
        if (!copied) return { deleted: false, error: 'snapshot' };
      }
      fs.rmSync(file);
    } catch (e) {
      if (e.code !== 'ENOENT') return { deleted: false, error: e.code || 'apagar' };
    }
    known.delete(key);
    return { deleted: true };
  });
  dataHandle('data:conflict', async (key, data) => {
    if (!okKey(key)) return { error: 'chave' };
    if (!rootOk()) return { error: 'pasta-ausente' };
    const text = JSON.stringify(data);
    if (!text || text.length > MAX_DOC) return { error: 'grande' };
    try { return { ok: true, file: await keepConflict(key, text) }; } catch (e) { return { error: e.code || 'gravar' }; }
  });
  dataHandle('data:snapshot', async label => snapshot(typeof label === 'string' ? label : 'cópia'));
  handle('asset:save', async (buf, type) => {
    const ext = TYPE_EXT[type];
    if (!ext) throw new Error('tipo não aceito');
    if (!rootOk()) throw new Error('pasta-ausente');
    const bytes = Buffer.from(buf);
    if (!bytes.length || bytes.length > MAX_ASSET) throw new Error('tamanho');
    // O tipo informado pela página precisa bater com o conteúdo.
    if (type === 'application/pdf' ? bytes.toString('latin1', 0, 5) !== '%PDF-' : covers.magic(bytes) !== type) throw new Error('tipo não confere');
    const id = crypto.randomBytes(12).toString('hex') + '.' + ext;
    await fs.promises.mkdir(filesDir(), { recursive: true });
    await fs.promises.writeFile(path.join(filesDir(), id), bytes);
    return { id, url: 'arquivo://local/' + id };
  });
  handle('asset:delete', id => {
    if (!ASSET_RE.test(id) || !rootOk()) return { deleted: false };
    fs.rmSync(path.join(filesDir(), id), { force: true });
    return { deleted: true };
  });
  // Capas e pôsteres da internet: uma busca por vez, só com o texto digitado e o tipo escolhido.
  let coverBusy = false;
  handle('cover:search', async (q, kind) => {
    if (typeof q !== 'string' || !['livro', 'manga', 'filme', 'serie', 'anime'].includes(kind)) return { error: 'busca' };
    if (coverBusy) return { error: 'ocupado' };
    coverBusy = true;
    try { return await covers.search(net, q.slice(0, 120), kind); } catch (e) { return { error: 'rede' }; } finally { coverBusy = false; }
  });
  let titleRequest = null;
  handle('cover:suggest', async (q, kind) => {
    if (typeof q !== 'string' || !q.trim()) return { items: [] };
    titleRequest?.abort();
    const request = new AbortController();
    titleRequest = request;
    const category = ['livro', 'manga', 'anime'].includes(kind) ? kind : 'midia';
    try { return await covers.suggest(net, q.slice(0, 80), category, { signal: request.signal }); }
    catch { return { error: 'rede' }; }
    finally { if (titleRequest === request) titleRequest = null; }
  });
  let posterBatch = null;
  handle('cover:previews', async urls => {
    if (!Array.isArray(urls) || urls.length > 8 || urls.some(url => typeof url !== 'string' || url.length >= 2000)) return [];
    // Só há uma lista de sugestões aberta. Uma lista vazia apenas cancela a anterior.
    posterBatch?.abort();
    if (!urls.length) { posterBatch = null; return []; }
    const batch = new AbortController();
    posterBatch = batch;
    try {
      const images = await covers.previews(net, urls, { signal: batch.signal });
      return batch.signal.aborted ? [] : images;
    } catch { return []; }
    finally { if (posterBatch === batch) posterBatch = null; }
  });
  handle('cover:bookDetails', id => covers.appleBookDetails(net, id));
  handle('cover:fetch', async (full, fallback) => {
    const ok = u => typeof u === 'string' && u.length < 2000;
    if (!ok(full) || (fallback != null && !ok(fallback))) return { error: 'bloqueado' };
    try { return await covers.fetchCover(net, full, fallback || ''); } catch (e) { return { error: 'rede' }; }
  });
  handle('cover:scan', async buf => {
    if (!(buf instanceof Uint8Array) || buf.length > 8e6) return { error: 'grande' };
    try { return await covers.scanBytes(buf); } catch (e) { return { error: 'tipo' }; }
  });
  handle('file:save', async (name, buf) => {
    const safe = String(name || 'arquivo').replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').slice(0, 120);
    // Com o tipo informado, o Windows mantém a extensão mesmo se a pessoa trocar o nome.
    const ext = path.extname(safe).slice(1).toLowerCase();
    const kind = { ics: 'Evento de calendário', zip: 'Backup do Painel da Vida', json: 'Dados do Painel da Vida', csv: 'Planilha CSV', txt: 'Texto' }[ext];
    const r = await dialog.showSaveDialog(win, { title: 'Salvar arquivo', defaultPath: path.join(app.getPath('documents'), safe), buttonLabel: 'Salvar', filters: kind ? [{ name: kind, extensions: [ext] }] : [] });
    if (r.canceled || !r.filePath) return false;
    await fs.promises.writeFile(r.filePath, Buffer.from(buf));
    return true;
  });
}

function startMobile() {
  const configPath = path.join(app.getPath('userData'), 'mobile.json');
  if (!fs.existsSync(configPath)) return;
  const report = error => dialog.showErrorBox('Acesso móvel indisponível', error.message);
  try {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
    const server = createMobileServer(config, command => {
      if (quitting || !rootOk() || !win || win.isDestroyed() ||
          win.webContents.getURL().split('#')[0] !== APP_URL) {
        return { code: 'unavailable', error: 'Abra o Painel e confira a pasta de dados no computador.' };
      }
      const input = JSON.stringify(JSON.stringify(command));
      return win.webContents.executeJavaScript(
        `window.__pvMobileToday?.(JSON.parse(${input})) ?? {code: 'unavailable', error: 'Aguarde o Painel carregar.'}`);
    });
    server.once('error', report);
    server.listen(MOBILE_PORT, '127.0.0.1');
    app.on('will-quit', () => server.close());
  } catch (error) { report(error); }
}

/* ---------- ciclo de vida ---------- */
// O app é todo em português: campos de data e menus nativos seguem pt-BR mesmo com o Windows em outro idioma.
app.commandLine.appendSwitch('lang', 'pt-BR');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (e, argv) => {
    if (argv.includes('--quit-for-update')) { updateQuitRequested = true; quitting = true; app.quit(); return; }
    const to = linkAction(argv); showWindow(to || undefined);
  });
  // O Windows agrupa janelas e atalhos pelo mesmo ID. Reserve o ID do instalador para o app distribuído.
  app.setAppUserModelId(app.isPackaged ? APP_ID : APP_ID + '.dev');
  app.whenReady().then(() => {
    if (quitForUpdate) { app.quit(); return; }
    loadCfg();
    harden();
    if (process.platform === 'win32' && app.isPackaged) app.setAsDefaultProtocolClient(LINK);
    protocol.handle('arquivo', async req => {
      const p = assetPath(req.url);
      const head = { 'access-control-allow-origin': '*', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' };
      const missing = () => new Response('não encontrado', { status: 404, headers: head });
      if (!p) return missing();
      let body;
      try { body = await fs.promises.readFile(p); } catch (e) { return missing(); } // leitura sem travar o processo principal
      const type = EXT_TYPE[path.extname(p).slice(1)] || 'application/octet-stream';
      return new Response(body, { headers: { ...head, 'content-type': type } });
    });
    registerIpc();
    applyAutostart();
    createWindow(false);
    createTray();
    startMobile();
    tickReminder();
    setInterval(tickReminder, 60 * 1000);
    setInterval(notifyChanges, 60 * 1000); // o Google Drive nem sempre avisa mudanças vindas de outro computador
  });
  app.on('before-quit', e => {
    quitting = true;
    if (flushed || !win || win.isDestroyed()) return;
    e.preventDefault();
    if (quittingAfterFlush) return;
    quittingAfterFlush = true;
    let timer;
    const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), 15000); });
    const save = Promise.resolve().then(() =>
      win.webContents.executeJavaScript('window.__pvFlush ? window.__pvFlush() : null'));
    Promise.race([save, timeout]).catch(() => null).then(result => {
      clearTimeout(timer);
      quittingAfterFlush = false;
      if (updateQuitRequested && result?.ok !== true) {
        updateQuitRequested = false; quitting = false;
        showWindow();
        return;
      }
      flushed = true;
      app.quit();
    });
  });
  app.on('window-all-closed', () => { /* continua na bandeja */ });
  // 'shutdown' só é emitido no Linux e no macOS; no Windows vale o 'session-end' da janela.
  try { powerMonitor.on('shutdown', e => { if (flushed || !win || win.isDestroyed()) return; e.preventDefault(); quitting = true; app.quit(); }); } catch (e) { /* sem suporte neste sistema */ }
}
