// Testes de app/app.js no Node, sem dependências (node:test + vm): funções puras, normalização dos dados e o salvamento.
process.env.TZ = 'America/Sao_Paulo'; // antes de qualquer Date; o CI (ubuntu) roda em UTC
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = path.join(__dirname, '..', 'app', 'app.js');
const plain = x => JSON.parse(JSON.stringify(x)); // objetos do contexto vm têm outro Object.prototype

// Carrega o app (um script de navegador dentro de uma IIFE) com document/window/localStorage falsos,
// relógio fixo e temporizadores controlados pelo teste. pv(código) avalia dentro da IIFE.
function loadApp(now = '2026-03-15T12:00:00') {
  const src = fs.readFileSync(APP, 'utf8');
  const TAIL = '\nboot();\n})();\n';
  if (!src.endsWith(TAIL)) throw new Error('app.js mudou: o final esperado "boot();\\n})();" não foi encontrado');
  const patched = src.slice(0, -TAIL.length) + '\nglobalThis.__pv=n=>eval(n);\n})();\n';
  const noop = () => {};
  const el = () => ({ getAttribute: () => null, setAttribute: noop, removeAttribute: noop, classList: { toggle: noop, add: noop, remove: noop, contains: () => false }, style: {} });
  const ls = new Map();
  const listeners = new Map();
  // Temporizadores: ficam na fila até o teste rodar (run) ou, com auto ligado, disparam sozinhos e avançam o relógio.
  const timers = new Map(); let seq = 0;
  const ctx = {
    console, Blob,
    document: { documentElement: el(), addEventListener: (name, listener) => {
      const handlers = listeners.get(name) || [];
      handlers.push(listener);
      listeners.set(name, handlers);
    }, querySelector: () => null, querySelectorAll: () => [], createElement: el, body: el(), activeElement: null, hidden: false },
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k), clear: () => ls.clear() },
    location: { hash: '' },
    setInterval: noop, clearInterval: noop, innerHeight: 900, innerWidth: 1380,
    __NOW: new Date(now).getTime(), __auto: false
  };
  const fire = id => { const t = timers.get(id); if (!t) return; timers.delete(id); ctx.__NOW += t.ms; t.fn(); };
  ctx.setTimeout = (fn, ms = 0) => { const id = ++seq; timers.set(id, { fn, ms }); if (ctx.__auto) setImmediate(() => { if (ctx.__auto) fire(id); }); return id; };
  ctx.clearTimeout = id => timers.delete(id);
  ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = noop;
  vm.createContext(ctx);
  vm.runInContext(`(()=>{const R=Date;class FD extends R{constructor(...a){a.length?super(...a):super(__NOW)}static now(){return __NOW}}globalThis.Date=FD})()`, ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/habit-icons.js'),'utf8'),ctx,{filename:'habit-icons.js'});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/reading.js'),'utf8'),ctx,{filename:'reading.js'});
  vm.runInContext(patched, ctx, { filename: 'app.js' });
  const pv = ctx.__pv;
  // Sem tela: desenho, modais e avisos viram registros.
  const toasts = []; ctx.__toasts = toasts;
  pv('render=()=>{};drawModal=()=>{};applyTheme=()=>{};openModal=(fn)=>{modalFn=fn};closeModal=()=>{modalFn=null;ui.draft=null};toast=m=>{__toasts.push(m)};ask=async()=>true');
  const runTimers = () => { for (const id of [...timers.keys()]) fire(id); };
  return { pv, ctx, toasts, timers, runTimers, listeners };
}
const settle = () => new Promise(r => setImmediate(r));

test('sugestões de filmes distinguem busca vazia, falhas e respostas atrasadas', async () => {
  const {pv,ctx,runTimers}=loadApp();
  const input={dataset:{id:'f'},isConnected:true,setAttribute(){},removeAttribute(){}};
  const status={dataset:{},toggleAttribute(){},hasAttribute(){return false}};
  const box={},retry={};
  ctx.document.activeElement=input;
  ctx.document.querySelector=s=>({'#msug-status':status,'.msug-retry':retry,'#msug':box}[s]||null);
  let resolveOld;
  ctx.search=async q=>{
    if(q==='lenta')return new Promise(resolve=>{resolveOld=resolve});
    if(q==='vazia')return {items:[]};
    if(q==='falha')throw Error('offline');
    if(q==='ok')return {items:[{title:'Harakiri'}]};
    return {error:q};
  };
  pv("hydrate({lib:{media:[{id:'f',title:'Manual',kind:'filme'}]}});store.desktop={suggestTitles:search}");
  assert.match(pv("mediaModal('f')"),/id="msug-status" role="status"/);
  const query=async value=>{
    input.value=value;
    pv('msugQueue(document.activeElement)');
    runTimers();
    await settle();
  };
  await query('vazia');
  assert.equal(status.dataset.status,'info');
  assert.match(status.textContent,/Nenhum título encontrado/);
  assert.ok(retry.hidden && box.hidden);
  for(const q of ['rede','falha','parcial']){
    await query(q);
    assert.match(status.textContent,q==='parcial'?/Alguns catálogos/:/conexão/);
    assert.equal(status.dataset.status,q==='parcial'?'warn':'crit');
    assert.equal(retry.hidden,false);
    assert.equal(input.value,q);
  }
  await query('lenta');
  runTimers();
  assert.match(status.textContent,/Buscando/);
  assert.equal(status.dataset.status,'info');
  await query('ok');
  resolveOld({error:'rede'});
  await settle();
  assert.equal(status.textContent,'');
  assert.ok(retry.hidden && !box.hidden);
  assert.match(box.innerHTML,/Harakiri/);
  await query('a');
  assert.ok(box.hidden && retry.hidden);
  assert.equal(status.textContent,'');
});

test('o pôster atual aparece sem esperar pela busca antiga e nunca é substituído por ela', async () => {
  const {pv,ctx}=loadApp();
  const pending=[],shown=[],revoked=[];
  const box={isConnected:true,querySelectorAll:()=>[{append:img=>shown.push(img.src)}]};
  ctx.document.querySelector=s=>s==='#msug'?box:null;
  ctx.Blob=Blob;
  ctx.URL={createObjectURL:blob=>'blob:'+blob.size,revokeObjectURL:url=>revoked.push(url)};
  ctx.preview=()=>new Promise(resolve=>pending.push(resolve));
  pv('store.desktop={previewPosters:preview}');
  const start=()=>pv("msugClose();ui.msug={items:[{thumbUrl:'poster'}],urls:[]};msugPreviews()");
  const first=start(),second=start();
  assert.equal(pending.length,2);
  pending[1]([{thumb:new Uint8Array(2),type:'image/png'}]);
  await second;
  assert.deepEqual(shown,['blob:2']);
  pending[0]([{thumb:new Uint8Array(1),type:'image/png'}]);
  await first;
  assert.deepEqual(shown,['blob:2']);
  pv('msugClose()');
  assert.deepEqual(revoked,['blob:2']);
});

test('backup exportado tem nome legível e mantém o manifesto usado na restauração', async () => {
  const { pv, ctx } = loadApp('2026-03-15T12:00:00');
  const files = new Map();
  const names = [];
  ctx.JSZip = class {
    file(name, data) { files.set(name, data); }
    async generateAsync() { return {}; }
  };
  ctx.saveDownload = async ({ filename }) => { names.push(filename); return { status: 'saved' }; };
  pv("hydrate({});store.downloads={save:saveDownload}");
  await pv('doBackup()');
  assert.deepEqual(names, ['Painel da Vida - Backup - 2026-03-15.zip']);
  const backup = JSON.parse(files.get('dados.json'));
  assert.equal(backup.app, 'painel-da-vida');
  assert.equal(backup.version, 1);
  assert.ok(backup.docs.core);
});

test('backup usa o mesmo retrato para o manifesto e os anexos, sem reler capas compartilhadas', async () => {
  const { pv, ctx } = loadApp();
  const files = new Map(), reads = [];
  ctx.JSZip = class {
    file(name, data) { files.set(name, data); }
    async generateAsync() { return {}; }
  };
  pv('hydrate({});store.downloads={save:async()=>{}}');
  const books = pv('D').lib.books;
  books.push({ asset: 'a.png' }, { asset: 'a.png' }, { asset: 'b.png' });
  ctx.fetch = async url => {
    reads.push(url);
    if (reads.length === 1) books[0].asset = books[2].asset = 'nova.png';
    return { ok: true, blob: async () => ({ type: 'image/png', url }) };
  };
  await pv('doBackup()');
  assert.deepEqual(reads, ['/_blob/a.png', '/_blob/b.png']);
  const manifest = JSON.parse(files.get('dados.json'));
  for (const { asset } of manifest.docs.lib.books) {
    assert.equal(files.get('arquivos/' + asset + '.png').url, '/_blob/' + asset);
  }
});

test('backup acima do limite de restauração não é oferecido como cópia válida', async () => {
  const { pv, ctx, toasts } = loadApp();
  ctx.JSZip = class {
    file() {}
    async generateAsync() { return { size: 500000001 }; }
  };
  let saved = false;
  ctx.save = async () => { saved = true; };
  pv('hydrate({});store.downloads={save}');
  const before = pv('D.core.settings.lastBackup');
  await pv('doBackup()');
  assert.equal(saved, false);
  assert.equal(pv('D.core.settings.lastBackup'), before);
  assert.equal(pv('ui.busy'), '');
  assert.match(toasts.at(-1), /limite/i);
});

test('backup verifica os limites em bytes antes de compactar e sinaliza anexo grande', async () => {
  const { pv, ctx, toasts } = loadApp();
  const included = [];
  let bytes = 200000001, saved = 0, compressed = 0;
  // Simula os tamanhos de fronteira sem reservar centenas de MB.
  ctx.Blob = class { get size() { return bytes; } };
  ctx.JSZip = class {
    file(name) { included.push(name); }
    async generateAsync() { compressed++; return { size: 500000000 }; }
  };
  ctx.save = async () => { saved++; };
  ctx.fetch = async url => ({
    ok: true,
    blob: async () => ({ type: 'image/png', size: 25 * 1024 * 1024 + Number(url.endsWith('grande')) })
  });
  pv('hydrate({});store.downloads={save}');
  pv('D').lib.books.push({ asset: 'limite' }, { asset: 'grande' });
  await pv('doBackup()');
  assert.equal(compressed, 0);
  assert.equal(saved, 0);
  assert.equal(pv('ui.busy'), '');
  assert.match(toasts.at(-1), /200 MB/);
  bytes--;
  await pv('doBackup()');
  assert.equal(compressed, 1);
  assert.equal(saved, 1);
  assert.deepEqual(included, ['dados.json', 'arquivos/limite.png']);
  assert.match(toasts.at(-1), /1 arquivo não pôde ser incluído/);
});

test('sugestão de filme substitui o termo digitado, inclusive quando o campo antigo perde o foco', async () => {
  const { pv, ctx, listeners } = loadApp();
  const field = { dataset: { ent: 'media', id: 'movie', field: 'title' }, tagName: 'INPUT', type: 'text', value: 'whi' };
  ctx.document.querySelector = selector => selector === '#modal-root input[data-ent="media"][data-field="title"]' ? field : null;
  pv(`hydrate({lib:{media:[{id:'movie',title:'whi',kind:'filme',status:'quero'}]}});
      ui.msug={id:'movie',items:[{title:'Whiplash: Nos Limites',kind:'filme',runtime:107,synopsis:'Um baterista estuda em um conservatório.'}]};`);

  await pv('msugPick(0)');
  assert.equal(field.value, 'Whiplash: Nos Limites');
  for (const change of listeners.get('change')) await change({ target: { ...field, value: 'whi' } });
  assert.equal(pv('D.lib.media[0].title'), 'Whiplash: Nos Limites');
  assert.equal(pv('D.lib.media[0].runtime'), 107);
  assert.equal(pv('D.lib.media[0].synopsis'), 'Um baterista estuda em um conservatório.');
  assert.match(pv("mediaModal('movie')"), /Sinopse[\s\S]*Um baterista estuda em um conservatório/);
});

test('escolher um pôster preenche o título do filme na fila e conserva o status', async () => {
  const { pv, ctx } = loadApp();
  ctx.Blob = Blob;
  pv(`hydrate({lib:{media:[{id:'movie',title:'shang',kind:'filme',status:'quero'}]}});
      closeCoverSearch=()=>{ui.cs=null};
      resizeImage=async blob=>blob;
      store.assets={upload:async()=>({id:'poster-new'})};
      store.desktop={fetchCover:async()=>({bytes:new Uint8Array(),type:'image/png'})};
      ui.cs={ent:'media',id:'movie',st:'',res:{items:[{title:'Shang-Chi e a Lenda dos Dez Anéis',kind:'filme',runtime:133,synopsis:'Um herói enfrenta seu passado.',full:'https://image'}]}};`);

  await pv('pickCover(0)');
  const media = plain(pv('D.lib.media[0]'));
  assert.equal(media.title, 'Shang-Chi e a Lenda dos Dez Anéis');
  assert.equal(media.status, 'quero');
  assert.equal(media.runtime, 133);
  assert.equal(media.synopsis, 'Um herói enfrenta seu passado.');
  assert.equal(media.asset, 'poster-new');
  assert.equal(pv("store.dirty.has('lib')"), true);
});

test('registrar páginas depois da troca mantém o crédito do livro anterior e avança o atual', () => {
  const { pv } = loadApp('2026-03-15T12:00:00');
  pv(`hydrate({lib:{current:'a',books:[
      {id:'a',title:'Anterior',status:'lendo',pages:150,page:21},
      {id:'b',title:'Atual',status:'lendo',pages:116,page:115}
    ]},'log-2026':{days:{[today()]:{h:{paginas:5},pa:{book:'a',n:5}}}}});
    ACT['set-current']({dataset:{id:'b'}});
    ACT['num-step']({dataset:{h:'paginas',date:today(),d:'1'}});`);

  assert.deepEqual(plain(pv('D.lib.books.map(b=>b.page)')), [21, 116]);
  assert.equal(pv("dayGet(today()).h.paginas"), 6);
  assert.equal(pv('readingPlan(D.lib.books[1]).today'), 1);
  assert.equal(pv('D.lib.books[1].status'), 'lido');
  assert.equal(pv('currentBook().id'), 'a');
  pv(`hydrate(JSON.parse(JSON.stringify(D)));
      setHabitVal(today(),'paginas',7);setHabitVal(today(),'paginas',6);`);
  assert.deepEqual(plain(pv('D.lib.books.map(b=>b.page)')), [21, 116], 'o excesso no fim do livro não altera a página ao ser desfeito');
  pv("setHabitVal(today(),'paginas',5)");
  assert.deepEqual(plain(pv('D.lib.books.map(b=>b.page)')), [21, 115]);
  assert.equal(pv("D.lib.books[1].status"), "lendo");
  assert.equal(pv("dayGet(today()).h.paginas"), 5);
});

test('trocar o filme baixa o pôster novo e espera a gravação antes de descartar o anterior', async () => {
  const { pv, ctx } = loadApp();
  const deleted = [];
  ctx.Blob = Blob;
  ctx.acceptWrite = false;
  ctx.deletePoster = async id => { deleted.push(id); };
  pv(`hydrate({lib:{media:[{id:'movie',title:'Anterior',kind:'filme',asset:'11112222.jpg'}]}});
    store.mode='desktop';resizeImage=async blob=>blob;
    store.desktop={fetchCover:async()=>({bytes:new Uint8Array(),type:'image/png'}),writeDoc:async()=>acceptWrite?{ok:true}:{error:'gravar'}};
    store.assets={upload:async()=>({id:'22223333.jpg'}),delete:deletePoster};
    ui.msug={id:'movie',items:[{title:'Novo filme',kind:'filme',runtime:124,full:'https://image/new'}]};`);
  await pv('msugPick(0)');
  assert.equal(pv('D.lib.media[0].title'), 'Novo filme');
  assert.equal(pv('D.lib.media[0].asset'), '22223333.jpg');
  assert.deepEqual(deleted, []);
  assert.equal((await pv('flush()')).ok, false);
  assert.deepEqual(deleted, []);
  ctx.acceptWrite = true;
  assert.equal((await pv('flush()')).ok, true);
  assert.deepEqual(deleted, ['11112222.jpg']);
});

test('uma escolha posterior sem pôster impede que um download antigo reassocie a imagem errada', async () => {
  const { pv, ctx } = loadApp();
  let finish;
  ctx.pendingPoster = () => new Promise(resolve => { finish = resolve; });
  pv(`hydrate({lib:{media:[{id:'movie',title:'Anterior',kind:'filme',asset:'11112222.jpg'}]}});
    store.desktop={fetchCover:pendingPoster};store.assets={};
    ui.msug={id:'movie',items:[{title:'Mesmo nome',kind:'filme',runtime:90,full:'https://image/first'}]};`);
  const first = pv('msugPick(0)');
  assert.equal(pv('D.lib.media[0].asset'), undefined);
  pv("ui.msug={id:'movie',items:[{title:'Mesmo nome',kind:'filme',runtime:120}]}");
  await pv('msugPick(0)');
  finish({bytes:new Uint8Array(),type:'image/png'});
  await first;
  assert.equal(pv('D.lib.media[0].asset'), undefined);
  assert.equal(pv('D.lib.media[0].runtime'), 120);
});

test('parseNum: formatos de dinheiro do Brasil e de extratos, inclusive o sinal de menos tipográfico', () => {
  const { pv } = loadApp(); const P = pv('parseNum');
  const cases = [['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1.234', 1234], ['1,5', 1.5], ['0,50', 0.5],
    ['-R$ 1.234,56', -1234.56], ['1.234,56 D', -1234.56], ['50,00C', 50], ['(50,00)', -50], ['50-', -50], ['+10', 10],
    ['R$ 1.234,56', 1234.56], ['1.234.567,89', 1234567.89], ['100.00', 100],
    ['−45,90', -45.9], ['R$ −1.234,56', -1234.56], ['50,00−', -50]];
  for (const [s, v] of cases) assert.equal(P(s), v, s);
  for (const s of ['', 'abc', '1e3', '3,5%']) assert.ok(Number.isNaN(P(s)), s);
  assert.equal(P('1,234'), 1234); // ambíguo: comportamento atual fixado de propósito
});

test('parseDate: dd/mm, ISO, OFX, datas impossíveis', () => {
  const { pv } = loadApp(); const D = pv('parseDate');
  assert.equal(D('05/11/2024'), '2024-11-05');
  assert.equal(D('11/05/2024', true), '2024-11-05');
  assert.equal(D('01.02.24'), '2024-02-01');
  assert.equal(D('20241105'), '2024-11-05');
  assert.equal(D('2024-02-29'), '2024-02-29');
  assert.equal(D('5/1'), '2026-01-05'); // ano do relógio fixo
  for (const s of ['31/02/2024', '2023-02-29', '1989-01-01', '12/31/2024', 'x']) assert.equal(D(s), '', s);
});

test('parseStatement: OFX, CSV com ; e aspas, crédito/débito, mês/dia, linhas de saldo, sinal tipográfico', () => {
  const { pv } = loadApp(); const PS = pv('parseStatement');
  const ofx = PS('<OFX><STMTTRN><DTPOSTED>20241105120000[-3:BRT]<TRNAMT>-45.90<FITID>a1<MEMO>PADARIA X</STMTTRN>' +
    '<STMTTRN><DTPOSTED>20241106<TRNAMT>1500.00<FITID>a2<NAME>SALARIO</STMTTRN><STMTTRN><DTPOSTED>20241107<TRNAMT>0.00</STMTTRN></OFX>');
  assert.deepEqual(plain(ofx), [{ date: '2024-11-05', desc: 'PADARIA X', amount: -45.9, fitid: 'a1' }, { date: '2024-11-06', desc: 'SALARIO', amount: 1500, fitid: 'a2' }]);
  const csv = PS('Data;Descrição;Valor\n05/11/2024;PADARIA X;-45,90\n06/11/2024;"SALARIO; EMPRESA";1.500,00\n07/11/2024;Saldo do dia;1.454,10\n08/11/2024;FARMACIA;−12,30\n');
  assert.deepEqual(plain(csv), [{ date: '2024-11-05', desc: 'PADARIA X', amount: -45.9 }, { date: '2024-11-06', desc: 'SALARIO; EMPRESA', amount: 1500 }, { date: '2024-11-08', desc: 'FARMACIA', amount: -12.3 }]);
  const us = PS('date,description,amount\n12/31/2024,Coffee,-4.50\n01/02/2025,Refund,10.00\n');
  assert.equal(us.mdy, true); assert.deepEqual(plain(us).map(r => r.date), ['2024-12-31', '2025-01-02']);
  const cd = PS('Data,Histórico,Crédito,Débito\n05/11/2024,PIX RECEBIDO,"100,00",\n06/11/2024,COMPRA,,"30,00"\n');
  assert.deepEqual(plain(cd).map(r => r.amount), [100, -30]);
  assert.equal(plain(PS('05/11/2024;PADARIA;-10,00\n06/11/2024;SALDO ANTERIOR;500,00\n')).length, 1);
});

test('nextDue: repetições mensais mantêm o dia original; o ajuste vale só para o mês curto', () => {
  const { pv } = loadApp(); const N = pv('nextDue');
  assert.equal(N('2026-01-31', 'mensal'), '2026-02-28');
  assert.equal(N('2024-01-31', 'mensal'), '2024-02-29');
  assert.equal(N('2026-02-28', 'mensal', 31), '2026-03-31', 'volta ao dia 31 em março');
  assert.equal(N('2026-03-31', 'mensal', 31), '2026-04-30');
  assert.equal(N('2026-04-30', 'mensal', 31), '2026-05-31');
  assert.equal(N('2026-12-31', 'mensal'), '2027-01-31');
  assert.equal(N('2026-02-28', 'mensal'), '2026-03-28', 'sem o dia original, usa o dia da data');
  assert.equal(N('2026-03-13', 'uteis'), '2026-03-16');
  assert.equal(N('2026-03-15', 'semanal'), '2026-03-22');
  assert.equal(N('2026-03-15', 'x'), '');
});

test('tarefa e prova mensais do dia 31 passam por fevereiro e voltam ao 31', () => {
  const { pv } = loadApp('2026-01-31T12:00:00');
  pv('hydrate')({});
  pv('render=()=>{}'); pv('toast=()=>{}'); pv('closeModal=()=>{}');
  pv("D.core.steps.push({id:'t1',pillar:'trabalho',text:'Relatório',due:'2026-01-31',rep:'mensal',done:false})");
  const dues = [];
  let id = 't1';
  for (let i = 0; i < 3; i++) { pv(`ACT['toggle-step']({dataset:{id:'${id}'}})`); const s = plain(pv(`byId(D.core.steps,'${id}')`)); id = s.nextId; dues.push(plain(pv(`byId(D.core.steps,'${id}')`)).due); }
  assert.deepEqual(dues, ['2026-02-28', '2026-03-31', '2026-04-30']);
  pv("D.edu.exams.push({id:'e1',title:'Simulado',kind:'simulado',date:'2026-01-31',repeat:'mensal'})");
  pv("ui.draft=null"); pv("ACT['exam-next']({dataset:{id:'e1'}})");
  const e2 = plain(pv("D.edu.exams.find(x=>x.previousId==='e1')")); assert.equal(e2.date, '2026-02-28');
  pv(`ACT['exam-next']({dataset:{id:'${e2.id}'}})`);
  assert.equal(plain(pv(`D.edu.exams.find(x=>x.previousId==='${e2.id}')`)).date, '2026-03-31');
  // Contas, cartões e dívidas já usam o dia do vencimento de cada mês, sem deriva.
  const dueN = pv('dueN');
  assert.deepEqual(['2026-02', '2026-03', '2024-02'].map(m => dueN(31, m)), [28, 31, 29]);
});

test('hydrate: normaliza dados ruins sem perder o que é válido', () => {
  const { pv } = loadApp();
  pv('hydrate')({
    core: { habits: [{ id: 'a', type: 'weird', per: 'xx', goal: '5' }, { id: 'a' }, { id: '../x' }, { id: 'm', pillar: 'mente' }, null, [1]],
      goals: [{ id: 'g', pillar: 'mente', metric: 'mood:days', target: '10', per: 'mes' }],
      steps: [{ id: 's', pillar: 'mente', text: 5, due: 'amanha', time: '9h' }], settings: { sleepGoal: '8', pillarOrder: ['saude', 'saude', 'nope'] } },
    'core (1)': { x: 1 }, lib: { books: [{ id: 'b', pages: '300', page: 'x', asset: '../../etc/passwd', img: 'javascript:alert(1)' }, { id: 'c', owned: true, status: 'quero' }, { id: 'e', owned: 'sim' }] },
    'log-2026': { days: { '2026-03-01': { moods: [{ v: 9 }, { v: '4', t: '08:00', note: ' oi ' }, { v: 2, t: 'bad' }], en: 7 },
      '2026-03-02': { sleepStart: 2330, sleepEnd: '07:00', note: 5, h: 3 }, '2026-03-03': { sleepStart: '23:00', sleepEnd: '07:00', note: 'ok', h: { treino: true } } } },
    'tx-2026': { items: [{ id: 't', date: 'bad', amount: -5 }] }
  });
  const D = plain(pv('D'));
  assert.deepEqual(Object.keys(D).sort(), ['core', 'edu', 'fin', 'lib', 'log-2026', 'tx-2026', 'work']);
  assert.equal(D.core.habits.length, 4); assert.equal(new Set(D.core.habits.map(h => h.id)).size, 4);
  assert.deepEqual([D.core.habits[0].type, D.core.habits[0].per, D.core.habits[0].goal], ['check', 'semana', 5]);
  assert.equal(D.core.habits[3].pillar, 'saude'); assert.equal(D.core.goals[0].pillar, 'saude'); assert.equal(D.core.goals[0].target, 10);
  assert.deepEqual(D.core.steps[0], { id: 's', pillar: 'geral', text: '5', due: '', time: '' });
  assert.deepEqual(D.core.settings.pillarOrder, ['saude']); assert.equal(D.core.settings.sleepGoal, 8);
  assert.equal(D.lib.books[0].asset, undefined); assert.equal(D.lib.books[0].img, undefined); assert.equal(D.lib.books[0].pages, 300);
  // O campo antigo "owned" fica como estava (não é mais calculado nem apagado).
  assert.equal('owned' in D.lib.books[0], false); assert.equal(D.lib.books[1].owned, true); assert.equal(D.lib.books[2].owned, 'sim');
  assert.deepEqual(D['log-2026'].days['2026-03-01'], { moods: [{ t: '08:00', v: 4, note: 'oi' }, { t: '', v: 2 }], mood: 3 });
  // Campos do dia com tipo errado não derrubam sono e avisos.
  assert.deepEqual(D['log-2026'].days['2026-03-02'], { sleepEnd: '07:00', h: {} });
  assert.deepEqual(D['log-2026'].days['2026-03-03'], { sleepStart: '23:00', sleepEnd: '07:00', note: 'ok', h: { treino: true } });
  assert.equal(pv('sleepH')(pv('dayGet')('2026-03-02')), null); assert.equal(pv('sleepH')(pv('dayGet')('2026-03-03')), 8);
  assert.doesNotThrow(() => pv('alerts')());
  assert.equal(D['tx-2026'].items[0].date, '2026-01-01');
});

test('hydrate: salário antigo (fin.salary) vira a primeira renda, uma vez só', () => {
  const { pv } = loadApp();
  pv('hydrate')({ fin: { salary: 4200, salaryDay: 5, salaryGot: { '2026-03': true } } });
  const inc = plain(pv('D').fin.incomes);
  assert.equal(inc.length, 1); assert.deepEqual([inc[0].amount, inc[0].day, inc[0].kind, inc[0].got], [4200, 5, 'salario', { '2026-03': true }]);
  pv('hydrate')(plain(pv('D'))); // o documento gravado já tem incomes
  assert.equal(pv('D').fin.incomes.length, 1);
  pv('hydrate')({ fin: { salary: 4200, incomes: [] } }); // quem apagou a renda não a vê voltar
  assert.equal(pv('D').fin.incomes.length, 0);
  pv('hydrate')({});
  assert.equal(pv('D').fin.incomes.length, 0);
});

test('salário legado e renda apagada mantêm o resultado depois de gravar e reabrir', async () => {
  const { pv } = loadApp();
  pv('hydrate')({ fin: { salary: 4200, salaryDay: 5, salaryGot: { '2026-03': true } } });
  let saved;
  desktop(pv, { writeDoc: (key, doc) => { if (key === 'fin') saved = plain(doc); return { ok: true }; } });
  pv('store').dirty.add('fin');
  await pv('flush')();
  assert.equal(saved.incomes.length, 1);
  assert.deepEqual([saved.incomes[0].amount, saved.incomes[0].day, saved.incomes[0].got['2026-03']], [4200, 5, true]);

  const reopened = loadApp();
  reopened.pv('hydrate')({ fin: saved });
  assert.equal(reopened.pv('D').fin.incomes.length, 1);
  assert.equal(reopened.pv('D').fin.incomes[0].amount, 4200);

  // O array vazio é uma exclusão explícita e não pode reativar o salário legado.
  saved.incomes = [];
  const afterDelete = loadApp();
  afterDelete.pv('hydrate')({ fin: saved });
  assert.deepEqual(plain(afterDelete.pv('D').fin.incomes), []);
  let emptySaved;
  desktop(afterDelete.pv, { writeDoc: (key, doc) => { if (key === 'fin') emptySaved = plain(doc); return { ok: true }; } });
  afterDelete.pv('store').dirty.add('fin');
  await afterDelete.pv('flush')();
  const finalOpen = loadApp();
  finalOpen.pv('hydrate')({ fin: emptySaved });
  assert.deepEqual(plain(finalOpen.pv('D').fin.incomes), []);
});

test('invMonthOf: mês da fatura pelo fechamento e vencimento do cartão', () => {
  const { pv } = loadApp(); const I = pv('invMonthOf');
  assert.equal(I({ closeDay: 3, dueDay: 10 }, '2026-03-02'), '2026-03');
  assert.equal(I({ closeDay: 3, dueDay: 10 }, '2026-03-03'), '2026-03');
  assert.equal(I({ closeDay: 3, dueDay: 10 }, '2026-03-05'), '2026-04');
  assert.equal(I({ dueDay: 10 }, '2026-03-05'), '2026-04'); // sem fechamento: 7 dias antes do vencimento
  assert.equal(I({ closeDay: 25, dueDay: 5 }, '2026-03-20'), '2026-04');
  assert.equal(I({ closeDay: 25, dueDay: 5 }, '2026-03-28'), '2026-05');
  assert.equal(I({ closeDay: 25, dueDay: 5 }, '2026-12-28'), '2027-02');
});

function finSetup(pv) {
  pv('hydrate')({ fin: { cards: [{ id: 'cc', name: 'Cartão', closeDay: 3, dueDay: 10 }, { id: 'c2', name: 'Outro', closeDay: 25, dueDay: 5 }] } });
  pv('ui').finMonth = '2026-03';
}
const txs = pv => plain(pv('allTx')()).sort((a, b) => (a.inst ? a.inst.n : 0) - (b.inst ? b.inst.n : 0));

test('compra parcelada: as parcelas somam exatamente o valor', () => {
  const { pv } = loadApp(); finSetup(pv);
  pv('ui').draft = { _k: 'tx', _new: true, sign: '-', amount: '100', date: '2026-03-10', desc: 'Fone', cat: 'Outros', pay: 'c:cc', parts: 3, acc: 'pf' };
  pv('finSave')();
  const L = txs(pv);
  assert.deepEqual(L.map(x => x.amount), [-33.33, -33.33, -33.34]);
  assert.equal(Math.round(L.reduce((a, x) => a + x.amount, 0) * 100), -10000);
  assert.deepEqual(L.map(x => x.inv), ['2026-04', '2026-05', '2026-06']);
  for (const [amt, n] of [['1000', 7], ['0,10', 3], ['99,99', 12]]) {
    finSetup(pv);
    pv('ui').draft = { _k: 'tx', _new: true, sign: '-', amount: amt, date: '2026-03-10', desc: 'X', cat: 'Outros', pay: 'c:cc', parts: n, acc: 'pf' };
    pv('finSave')();
    const v = pv('moneyVal')(amt);
    assert.equal(Math.round(txs(pv).reduce((a, x) => a + x.amount, 0) * 100), -Math.round(v * 100), amt + ' em ' + n);
  }
});

test('editar compra no cartão: a fatura só muda quando a data ou o cartão mudam, e a parcela mantém o deslocamento', () => {
  const { pv } = loadApp(); finSetup(pv);
  pv('D')['tx-2026'] = { items: [{ id: 'p3', date: '2026-03-10', desc: 'TV (parcela 3 de 5)', amount: -200, cat: 'Casa', card: 'cc', inv: '2026-06', inst: { n: 3, of: 5 } },
    { id: 'm1', date: '2026-03-10', desc: 'Mercado', amount: -50, cat: 'Mercado', card: 'cc', inv: '2026-07' }] };
  pv('_txv++');
  const edit = (id, patch) => { pv('finDraft')('tx', pv('allTx')().find(x => x.id === id), false); Object.assign(pv('ui').draft, patch); pv('finSave')(); return plain(pv('allTx')().find(x => x.id === id)); };
  // Só a descrição: a fatura escolhida antes continua (mesmo diferente da calculada).
  assert.equal(edit('m1', { desc: 'Mercado do mês' }).inv, '2026-07');
  assert.equal(edit('p3', { desc: 'TV nova (parcela 3 de 5)' }).inv, '2026-06');
  // Nova data: recalcula a partir do mês da compra, com a parcela 3 duas faturas depois.
  assert.equal(edit('p3', { date: '2026-03-05' }).inv, '2026-06'); // 05/03 fecha em abril: abril + 2
  assert.equal(edit('p3', { date: '2026-03-02' }).inv, '2026-05');
  // Outro cartão: recalcula com o fechamento dele.
  assert.equal(edit('m1', { pay: 'c:c2' }).inv, '2026-04');
});

// ---------- salvamento ----------
function desktop(pv, impl = {}) {
  const log = [];
  const P = {
    writeDoc: async (k, d) => { log.push('write ' + k); return impl.writeDoc ? impl.writeDoc(k, d) : { ok: true }; },
    readDoc: async k => { log.push('read ' + k); return impl.readDoc ? impl.readDoc(k) : { doc: null }; },
    ...(impl.copy === false ? {} : { saveConflictCopy: async (k, d) => { log.push('copy ' + k); return impl.saveConflictCopy ? impl.saveConflictCopy(k, d) : { ok: true, file: k + ' (conflito).json' }; } }),
    deleteDoc: async (k, o) => { log.push('delete ' + k + ' ' + JSON.stringify(o)); return impl.deleteDoc ? impl.deleteDoc(k, o) : { deleted: true }; },
    snapshot: async l => { log.push('snapshot ' + l); return impl.snapshot ? impl.snapshot(l) : true; }
  };
  const store = pv('store'); store.mode = 'desktop'; store.desktop = P; store.dirty.clear(); store.bad.clear(); store.busy = false; store.retry = 0;
  return log;
}

test('flush: uma parte que falha não segura as outras e volta sozinha para a fila', async () => {
  const { pv, timers } = loadApp(); pv('hydrate')({});
  const log = desktop(pv, { writeDoc: k => k === 'lib' ? { error: 'gravar' } : { ok: true } });
  const store = pv('store'); ['core', 'lib', 'fin'].forEach(k => store.dirty.add(k));
  await pv('flush')();
  assert.deepEqual(log, ['write core', 'write lib', 'write fin']);
  assert.deepEqual([...store.dirty], ['lib']);
  assert.equal(store.state, 'error'); assert.equal(store.errPart, 'livros, filmes e séries');
  assert.equal(store.retry, 5000); assert.ok(timers.size >= 1, 'nova tentativa agendada');
  assert.equal(store.busy, false);
  // A próxima tentativa dá certo e limpa o erro.
  log.length = 0; store.desktop.writeDoc = async k => { log.push('write ' + k); return { ok: true }; };
  await pv('flush')();
  assert.deepEqual(log, ['write lib']); assert.equal(store.state, 'saved'); assert.equal(store.errPart, ''); assert.equal(store.dirty.size, 0);
});

test('flush no navegador: grava cada parte no localStorage', async () => {
  const { pv, ctx } = loadApp(); pv('hydrate')({});
  const store = pv('store'); store.mode = 'local'; store.dirty.add('core'); store.dirty.add('fin');
  await pv('flush')();
  assert.equal(store.state, 'saved'); assert.ok(ctx.localStorage.getItem('pv:core')); assert.ok(ctx.localStorage.getItem('pv:fin'));
});

test('flush de finanças e extrato usa writeGroup, retenta falha sem escrita isolada', async () => {
  const { pv } = loadApp();
  pv('hydrate')({ fin: { balance: 1000 }, 'tx-2026': { items: [] } });
  const calls = [];
  const log = desktop(pv, { writeDoc: key => { calls.push('writeDoc ' + key); return { ok: true }; } });
  pv('store').desktop.writeGroup = async docs => {
    calls.push(['writeGroup', Object.keys(docs).sort()]);
    return { error: 'EACCES' };
  };
  pv('D').fin.balance = 875;
  pv('D')['tx-2026'].items.push({ id: 't', date: '2026-03-15', amount: -125, cat: 'Casa' });
  pv('store').dirty.add('fin'); pv('store').dirty.add('tx-2026');

  const first = await pv('flush')();
  assert.equal(first.ok, false);
  assert.deepEqual(calls, [['writeGroup', ['fin', 'tx-2026']]]);
  assert.deepEqual([...pv('store').dirty].sort(), ['fin', 'tx-2026']);

  calls.length = 0;
  pv('store').desktop.writeGroup = async docs => { calls.push(['writeGroup', Object.keys(docs).sort()]); return { ok: true }; };
  const second = await pv('flush')();
  assert.equal(second.ok, true);
  assert.deepEqual(calls, [['writeGroup', ['fin', 'tx-2026']]]);
  assert.equal(pv('store').dirty.size, 0);
  assert.deepEqual(log.filter(x => String(x).startsWith('write ')), []);
});

test('conflito no grupo financeiro copia as duas edições e adota os dois documentos remotos', async () => {
  const { pv, toasts } = loadApp();
  pv('hydrate')({ fin: { balance: 1000 }, 'tx-2026': { items: [] } });
  const remoteFin = { balance: 1200, incomes: [{ id: 'r', name: 'Remoto', amount: 200 }] };
  const remoteTx = { items: [{ id: 'remoto', date: '2026-03-14', amount: -40, cat: 'Mercado' }] };
  const copies = [], writes = [];
  desktop(pv, {
    writeDoc: key => { writes.push(key); return { ok: true }; },
    readDoc: key => ({ doc: key === 'fin' ? remoteFin : remoteTx }),
    saveConflictCopy: (key, data) => { copies.push([key, plain(data)]); return { ok: true, file: key + '.copia' }; }
  });
  pv('store').desktop.writeGroup = async docs => {
    assert.deepEqual(Object.keys(docs).sort(), ['fin', 'tx-2026']);
    assert.equal(docs.fin.balance, 875);
    assert.equal(docs['tx-2026'].items[0].id, 'local');
    return { conflict: true };
  };
  pv('D').fin.balance = 875;
  pv('D')['tx-2026'].items.push({ id: 'local', date: '2026-03-15', amount: -125, cat: 'Casa' });
  pv('store').dirty.add('fin'); pv('store').dirty.add('tx-2026');
  const out = await pv('flush')();
  assert.equal(out.ok, false);
  assert.deepEqual(writes, []);
  assert.deepEqual(copies.map(([key]) => key).sort(), ['fin', 'tx-2026']);
  assert.equal(copies.find(([key]) => key === 'fin')[1].balance, 875);
  assert.equal(copies.find(([key]) => key === 'tx-2026')[1].items[0].id, 'local');
  assert.equal(pv('D').fin.balance, 1200);
  assert.equal(pv("D['tx-2026'].items[0].id"), 'remoto');
  assert.equal(pv('store').dirty.size, 0);
  assert.match(toasts.at(-1), /guardei a sua como cópia/);
});

test('datas financeiras inválidas não apagam marcadores nem autorizam ajuste de saldo', () => {
  const { pv } = loadApp('2026-03-15T12:00:00');
  pv(`hydrate({fin:{
    cards:[{id:'c',paid:{'2026-01':'auto','2026-02':'x'},paidDates:{'2026-02':'2026-02-30'}}],
    invest:[{id:'i',done:{'2026-01':45},doneDates:{'2026-01':'2026-02-01'}}]
  },'tx-2026':{items:[
    {id:'a',date:'2026-03-02',amount:10,manual:true,balanceApplied:'false'},
    {id:'b',date:'2026-03-03',amount:15,manual:true,balanceEpoch:[],balanceApplied:true},
    {id:'c',date:'2026-03-04',amount:20,manual:true}
  ]}})`);
  assert.deepEqual(plain(pv("D['tx-2026'].items.map(balanceImpact)")), [0,0,20]);
  assert.deepEqual(plain(pv('D.fin.cards[0].paid')), {'2026-01':'auto','2026-02':'x'});
  assert.deepEqual(plain(pv('D.fin.cards[0].paidDates')), {});
  assert.deepEqual(plain(pv('D.fin.invest[0].doneDates')), {});
  assert.equal(pv("D.fin.invest[0].done['2026-01']"), 45);
});

test('dados financeiros legados malformados não quebram cálculo, pagamento ou aporte', () => {
  const { pv } = loadApp('2026-03-15T12:00:00');
  pv(`hydrate({fin:{
    bills:[{id:'b',paid:{'2026-03':true},paidDates:{'2026-03':123,'2026-02':'2026-02-03'},amount:23,day:2},
           {id:'new',markEpochs:'bad',amount:50,day:3}],
    invest:[{id:'t',monthly:100,done:'bad',doneDates:[]}]
  }});ui.finMonth='2026-03'`);
  assert.equal(pv("metricValue('fin:spent','2026-03-01','2026-03-15')"), 23);
  assert.deepEqual(plain(pv('D.fin.bills[0].paidDates')), {'2026-02':'2026-02-03'});
  pv("ACT['fin-pay']({dataset:{src:'bill',id:'new'}})");
  assert.equal(pv("D.fin.bills[1].paid['2026-03']"), true);
  assert.equal(pv("D.fin.bills[1].markEpochs['2026-03']"), '');
  pv("ACT['fin-aporte']({dataset:{id:'t'}})");
  assert.equal(pv("D.fin.invest[0].done['2026-03']"), 100);
  assert.equal(pv("D.fin.invest[0].doneDates['2026-03']"), '2026-03-15');
});

test('conflito ao gravar: guarda a versão local na pasta copias antes de abrir a do disco', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').core); remote.steps = [{ id: 'r1', pillar: 'geral', text: 'do outro computador', due: '', done: false }];
  let copied = null, coreAtCopy = null;
  const log = desktop(pv, { writeDoc: k => k === 'core' ? { conflict: true } : { ok: true }, readDoc: () => ({ doc: plain(remote) }),
    saveConflictCopy: (k, d) => { copied = plain(d); coreAtCopy = plain(pv('D').core); return { ok: true, file: 'x' }; } });
  pv('D').core.steps.push({ id: 'l1', pillar: 'geral', text: 'daqui', due: '', done: false });
  const store = pv('store'); store.dirty.add('core'); store.dirty.add('fin');
  await pv('flush')();
  assert.deepEqual(log, ['write core', 'write fin', 'read core', 'copy core']);
  assert.deepEqual(copied.steps.map(s => s.id), ['l1']); // a versão desta janela
  assert.deepEqual(coreAtCopy.steps.map(s => s.id), ['l1'], 'a cópia é feita antes de trocar os dados');
  assert.deepEqual(plain(pv('D').core.steps).map(s => s.id), ['r1']); // depois vale a do disco
  assert.equal(store.dirty.size, 0); assert.equal(store.busy, false);
  assert.match(toasts.at(-1), /copias/);
});

test('conflito sem cópia (app antigo): abre a versão do disco e pede para refazer', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').core); remote.settings.sleepGoal = 9;
  desktop(pv, { copy: false, writeDoc: () => ({ conflict: true }), readDoc: () => ({ doc: plain(remote) }) });
  pv('store').dirty.add('core');
  await pv('flush')();
  assert.equal(pv('D').core.settings.sleepGoal, 9);
  assert.match(toasts.at(-1), /refaça/);
});

test('mudança de fora durante uma edição local vira conflito (com cópia), e não é ignorada', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').core); remote.settings.sleepGoal = 9;
  let copied = null;
  const log = desktop(pv, { readDoc: () => { pv('D').core.settings.sleepMin = 5; pv('touch')('core'); return { doc: plain(remote) }; },
    saveConflictCopy: (k, d) => { copied = plain(d); return { ok: true, file: 'x' }; } });
  await pv('reloadDocs')(['core'], false);
  assert.deepEqual(log, ['read core', 'copy core']);
  assert.equal(copied.settings.sleepMin, 5);
  assert.equal(pv('D').core.settings.sleepGoal, 9); assert.equal(pv('D').core.settings.sleepMin, 6);
  assert.equal(pv('store').dirty.has('core'), false);
  assert.match(toasts.at(-1), /copias/);
});

test('mudança de fora sem edição local: só atualiza; parte com edição pendente espera a gravação', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').lib); remote.books = [{ id: 'b1', title: 'Livro' }];
  const log = desktop(pv, { readDoc: k => ({ doc: k === 'lib' ? plain(remote) : plain(pv('D')[k]) }) });
  pv('store').dirty.add('fin');
  await pv('reloadDocs')(['lib', 'fin', 'core'], false);
  assert.deepEqual(log, ['read lib', 'read core']); // fin tem alteração local: a gravação dela acusa o conflito
  assert.equal(pv('D').lib.books[0].title, 'Livro');
  assert.deepEqual(toasts, ['Atualizei com as mudanças feitas em outro computador.']);
});

test('mudança de fora enquanto grava: espera a gravação terminar', async () => {
  const { pv, runTimers } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').lib); remote.books = [{ id: 'b1', title: 'Livro' }];
  const log = desktop(pv, { readDoc: () => ({ doc: plain(remote) }) });
  const store = pv('store'); store.busy = true;
  await pv('reloadDocs')(['lib'], false);
  assert.deepEqual(log, []);
  store.busy = false; runTimers(); await settle(); await settle();
  assert.deepEqual(log, ['read lib']); assert.equal(pv('D').lib.books.length, 1);
});

test('arquivo só "tocado" (mesmo conteúdo) durante uma edição local: não vira conflito e a edição segue para a gravação', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const same = plain(pv('D').core);
  const log = desktop(pv, { readDoc: () => { pv('D').core.settings.sleepMin = 5; pv('touch')('core'); return { doc: plain(same) }; } });
  await pv('reloadDocs')(['core'], false);
  assert.deepEqual(log, ['read core']);
  assert.equal(pv('D').core.settings.sleepMin, 5); assert.equal(pv('store').dirty.has('core'), true);
  assert.deepEqual(toasts, []);
});

test('parte editada enquanto outra em conflito é copiada: também vai para copias, não se perde calada', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const rc = plain(pv('D').core); rc.settings.sleepGoal = 9;
  const rl = plain(pv('D').lib); rl.books = [{ id: 'b1', title: 'Remoto' }];
  const copies = [];
  const log = desktop(pv, {
    readDoc: k => { if (k === 'core') { pv('D').core.settings.sleepMin = 5; pv('touch')('core'); return { doc: plain(rc) }; } return { doc: plain(rl) }; },
    saveConflictCopy: (k, d) => { copies.push([k, plain(d)]); if (k === 'core') { pv('D').lib.books.push({ id: 'loc', title: 'Local' }); pv('touch')('lib'); } return { ok: true, file: 'x' }; }
  });
  await pv('reloadDocs')(['core', 'lib'], false);
  assert.deepEqual(log, ['read core', 'read lib', 'copy core', 'copy lib']);
  assert.deepEqual(copies[1][1].books.map(b => b.id), ['loc']); // a edição feita durante a cópia foi guardada
  assert.deepEqual(plain(pv('D').lib.books).map(b => b.id), ['b1']);
  assert.equal(pv('store').dirty.size, 0);
  assert.match(toasts.at(-1), /copias/);
});

test('remoção externa reconhecida restaura defaults sem voltar a gravar a parte', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  pv('D').core.settings.sleepGoal = 11;
  const log = desktop(pv, { readDoc: () => ({ missing: true }) });
  await pv('reloadDocs')(['core'], false);
  assert.equal(pv('D').core.settings.sleepGoal, 7);
  assert.deepEqual(log, ['read core']); assert.equal(pv('store').dirty.has('core'), false);
  assert.equal(pv('store').remotePending.has('core'), false);
  assert.match(toasts.at(-1), /Atualizei/);
});

test('remoção externa durante edição guarda a versão local antes de adotar defaults', async () => {
  const { pv } = loadApp(); pv('hydrate')({});
  let copied;
  const log = desktop(pv, { readDoc: () => { pv('D').core.settings.sleepGoal = 12; pv('touch')('core'); return { missing: true }; },
    saveConflictCopy: (k, d) => { copied = plain(d); return { ok: true, file: 'x' }; } });
  await pv('reloadDocs')(['core'], false);
  assert.deepEqual(log, ['read core', 'copy core']); assert.equal(copied.settings.sleepGoal, 12);
  assert.equal(pv('D').core.settings.sleepGoal, 7); assert.equal(pv('store').dirty.has('core'), false);
});

test('falha de leitura após conflito mantém pendência e impede sucesso de flush', async () => {
  const { pv } = loadApp(); pv('hydrate')({});
  const log = desktop(pv, { writeDoc: () => ({ conflict: true }), readDoc: () => ({ bad: true }) });
  pv('D').core.settings.sleepGoal = 13; pv('store').dirty.add('core');
  const out = await pv('flush')();
  assert.equal(out.ok, false); assert.deepEqual(log, ['write core', 'read core']);
  assert.equal(pv('D').core.settings.sleepGoal, 13); assert.equal(pv('store').dirty.has('core'), true);
  assert.equal(pv('store').remotePending.has('core'), true);
});

test('falha ao copiar conflito conserva edição e retentar reconcilia antes de gravar', async () => {
  const { pv } = loadApp(); pv('hydrate')({});
  const remote = plain(pv('D').core); remote.settings.sleepGoal = 9;
  let copyOk = false;
  const log = desktop(pv, { writeDoc: () => ({ conflict: true }), readDoc: () => ({ doc: plain(remote) }),
    saveConflictCopy: () => copyOk ? { ok: true, file: 'x' } : { error: 'falhou' } });
  pv('D').core.settings.sleepGoal = 12; pv('store').dirty.add('core');
  const first = await pv('flush')();
  assert.equal(first.ok, false); assert.equal(pv('D').core.settings.sleepGoal, 12);
  assert.equal(pv('store').dirty.has('core'), true); assert.equal(pv('store').remotePending.has('core'), true);
  copyOk = true; log.length = 0;
  const second = await pv('flush')();
  assert.deepEqual(log, ['read core', 'copy core']); assert.equal(second.ok, false); // a alteração foi para uma cópia, não para o arquivo principal
  assert.equal(pv('D').core.settings.sleepGoal, 9); assert.equal(pv('store').remotePending.has('core'), false);
});

test('troca de pasta aguarda gravação confirmada e não leva conflitos para a pasta seguinte', async () => {
  const { pv } = loadApp(); pv('hydrate')({});
  const store = pv('store');
  let choices = 0;
  desktop(pv, { writeDoc: () => ({ error: 'EACCES' }) });
  store.desktop.chooseFolder = async () => { choices++; return null; };
  store.dirty.add('core');
  await pv("ACT['change-folder']()");
  assert.equal(choices, 0);
  assert.ok(store.dirty.has('core'));
  store.desktop.writeDoc = async () => ({ conflict: true });
  store.desktop.readDoc = async () => ({ missing: true });
  store.desktop.saveConflictCopy = async () => ({ error: 'EACCES' });
  await pv("ACT['change-folder']()");
  assert.equal(choices, 0);
  assert.ok(store.remotePending.has('core'));
  store.desktop.saveConflictCopy = async () => ({ ok: true });
  await pv("ACT['change-folder']()");
  assert.equal(choices, 0, 'a troca exige nova confirmação após adotar a mudança externa');
  await pv("ACT['change-folder']()");
  assert.equal(choices, 1);
});

test('__pvFlush: grava tudo antes de fechar e diz se deu certo', async () => {
  const { pv, ctx, runTimers } = loadApp(); pv('hydrate')({});
  const log = desktop(pv);
  const store = pv('store'); store.dirty.add('core'); store.dirty.add('lib');
  assert.deepEqual(plain(await ctx.__pvFlush()), { ok: true });
  assert.deepEqual(log, ['write core', 'write lib']);
  // Com uma gravação em andamento, espera ela terminar e grava o que sobrou.
  log.length = 0; store.busy = true; store.dirty.add('fin');
  const p = ctx.__pvFlush(); await settle();
  assert.deepEqual(log, []);
  store.busy = false; runTimers();
  assert.deepEqual(plain(await p), { ok: true }); assert.deepEqual(log, ['write fin']);
  // Se a pasta não grava, desiste perto de 14 s e avisa que não deu.
  store.desktop.writeDoc = async () => ({ error: 'pasta-ausente' }); store.dirty.add('core');
  const t0 = ctx.__NOW; ctx.__auto = true;
  const r = plain(await ctx.__pvFlush()); ctx.__auto = false;
  assert.deepEqual(r, { ok: false }); assert.ok(ctx.__NOW - t0 >= 14000 && ctx.__NOW - t0 < 16000, String(ctx.__NOW - t0));
  assert.equal(store.dirty.has('core'), true);
});

test('__pvFlush: repete a parte editada enquanto a gravação anterior está pendente', async () => {
  const { pv, ctx } = loadApp(); pv('hydrate')({});
  let finish;
  const writes = [];
  desktop(pv, { writeDoc: (k, data) => {
    writes.push(plain(data));
    if (writes.length === 1) return new Promise(resolve => { finish = resolve; });
    return { ok: true };
  } });
  pv('D').core.settings.sleepGoal = 8;
  pv('touch')('core');
  const pending = ctx.__pvFlush();
  await settle();
  assert.equal(writes.length, 1);
  pv('D').core.settings.sleepGoal = 9;
  pv('touch')('core');
  finish({ ok: true });
  assert.deepEqual(plain(await pending), { ok: true });
  assert.deepEqual(writes.map(x => x.settings.sleepGoal), [8, 9]);
  assert.equal(pv('store').dirty.has('core'), false);
});

function backup(pv) {
  pv('ui').bk = { data: { app: 'painel-da-vida', docs: { core: { settings: { sleepGoal: 9 } }, lib: {}, edu: {}, work: {}, fin: { balance: 10 } } }, zip: null, name: 'b.zip', files: 0 };
}

test('restaurar backup: sem a cópia de segurança, nada muda', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({ 'log-2026': { days: {} } });
  const log = desktop(pv, { snapshot: () => false }); backup(pv);
  await pv('doRestore')();
  assert.deepEqual(log, ['snapshot antes da restauração']);
  assert.equal(pv('D').core.settings.sleepGoal, 7); assert.ok(pv('D')['log-2026']);
  assert.match(toasts.at(-1), /não foi restaurado/); assert.equal(pv('ui').busy, '');
});

test('restaurar backup: grava as partes restauradas e avisa a que não saiu', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({ 'log-2026': { days: {} }, 'tx-2025': { items: [] } });
  const log = desktop(pv, { deleteDoc: k => k === 'tx-2025' ? { deleted: false, error: 'EBUSY' } : { deleted: true } }); backup(pv);
  await pv('doRestore')();
  assert.deepEqual(log, ['snapshot antes da restauração', 'delete log-2026 {"skipSnapshot":true}', 'delete tx-2025 {"skipSnapshot":true}', 'write core', 'write lib', 'write edu', 'write work', 'write fin']);
  assert.equal(pv('D').core.settings.sleepGoal, 9); assert.equal(pv('D')['log-2026'], undefined);
  assert.equal(pv('store').dirty.size, 0);
  assert.match(toasts.at(-1), /^Backup aplicado parcialmente\. Não consegui apagar da pasta de dados: extratos de 2025\./);
});

test('restaurar backup: arquivo de anexo perdido é informado como aplicação parcial', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({}); desktop(pv); backup(pv);
  pv("ui.bk.data.docs.lib={books:[{id:'b',title:'Livro',asset:'ausente'}]}");
  await pv('doRestore')();
  assert.equal(pv('D.lib.books[0].asset'), undefined);
  assert.match(toasts.at(-1), /^Backup aplicado parcialmente\. 1 arquivo não pôde ser restaurado\./);
});

test('restaurar backup: se gravar falhar, deixa as partes na fila e avisa que ainda não salvou', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({});
  const log = desktop(pv, { writeDoc: k => k === 'lib' ? { error: 'pasta-ausente' } : { ok: true } }); backup(pv);
  await pv('doRestore')();
  assert.deepEqual(log, ['snapshot antes da restauração', 'write core', 'write lib', 'write edu', 'write work', 'write fin']);
  assert.equal(pv('D').core.settings.sleepGoal, 9);
  assert.ok(pv('store').dirty.has('lib'));
  assert.match(toasts.at(-1), /^Backup aplicado, mas algumas partes ainda não foram salvas\./);
});

test('restaurar backup: grava uma edição pendente antes de tirar a cópia', async () => {
  const { pv } = loadApp();
  pv('hydrate')({});
  let savedGoal;
  const log = desktop(pv, {
    writeDoc: (key, doc) => { if (key === 'core') savedGoal = doc.settings.sleepGoal; return { ok: true }; },
    snapshot: () => { assert.equal(savedGoal, 8); return true; }
  });
  pv("D.core.settings.sleepGoal=8;touch('core')");
  backup(pv);
  await pv('doRestore')();
  assert.deepEqual(log.slice(0, 3), ['write core', 'snapshot antes da restauração', 'write core']);
  assert.equal(savedGoal, 9);
});

test('restaurar backup: copia uma capa ZIP compartilhada uma vez e envia um Blob', async () => {
  const { pv, ctx } = loadApp();
  const JSZip = require('jszip');
  const zip = new JSZip();
  const png = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0,0,0,0]);
  const docs = { core: { settings: { sleepGoal: 9 } }, lib: { books: [{ id: 'a', title: 'Livro do backup', asset: 'foto.png' }, { id: 'b', asset: 'foto.png' }] } };
  zip.file('dados.json', JSON.stringify({ app: 'painel-da-vida', docs }));
  zip.file('arquivos/foto.png.png', png);
  const data = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const sent = [];
  Object.assign(ctx, {
    Blob, TextDecoder, fetch: async () => ({ ok: false }),
    backupFile: { name: 'b.zip', size: data.length, data },
    upload: async (blob, options) => {
      assert.ok(blob instanceof Blob);
      assert.equal(options.type, 'image/png');
      sent.push(Buffer.from(await blob.arrayBuffer()));
      return { id: 'foto-nova.png' };
    }
  });
  // O JSZip no Node recebe o Buffer que representa o arquivo do seletor.
  ctx.JSZip = { loadAsync: file => JSZip.loadAsync(file.data) };
  pv('hydrate')({});
  desktop(pv);
  pv('store.assets={upload}');
  await pv('readBackup(backupFile)');
  assert.equal(pv('ui.bk.files'), 1);
  assert.deepEqual(plain(pv('ui.bk.data.docs')), docs);
  await pv('doRestore()');
  assert.deepEqual(sent, [png]);
  assert.deepEqual(plain(pv('D.lib.books.map(b=>b.asset)')), ['foto-nova.png', 'foto-nova.png']);
  assert.equal(pv('D.lib.books[0].title'), 'Livro do backup');
  assert.equal(pv('D.core.settings.sleepGoal'), 9);
});

test('leitura de backup ZIP inválido, sem manifesto ou com JSON truncado preserva sessão e dados', async () => {
  const JSZip = require('jszip');
  const makeZip = async (manifest) => {
    const zip = new JSZip();
    if (manifest !== undefined) zip.file('dados.json', manifest);
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  };
  const files = [
    { name: 'invalido.zip', data: Buffer.from('isto não é um ZIP') },
    { name: 'sem-manifesto.zip', data: await makeZip() },
    { name: 'truncado.zip', data: await makeZip('{"app":"painel-da-vida","docs":') }
  ];
  for (const file of files) {
    const { pv, ctx, toasts } = loadApp();
    pv("hydrate({core:{settings:{sleepGoal:8}},lib:{books:[{id:'local',title:'Meu livro'}]}})");
    backup(pv);
    const previousBackup = pv('ui.bk');
    const before = plain(pv('D'));
    ctx.JSZip = { loadAsync: input => JSZip.loadAsync(input.data) };
    ctx.backupFile = { ...file, size: file.data.length };
    await pv('readBackup(backupFile)');
    assert.equal(pv('ui.bk'), previousBackup, `${file.name}: mantém a prévia aberta`);
    assert.deepEqual(plain(pv('D')), before, `${file.name}: não altera os dados atuais`);
    assert.match(toasts.at(-1), /não é um backup/i, `${file.name}: informa a falha`);
  }
});

test('restaurar backup: conflito no disco é relatado como restauração parcial', async () => {
  const { pv, toasts } = loadApp();
  pv('hydrate')({});
  const diskCore = plain(pv('D').core);
  diskCore.settings.sleepGoal = 10;
  const log = desktop(pv, {
    writeDoc: key => key === 'core' ? { conflict: true } : { ok: true },
    readDoc: key => key === 'core' ? { doc: diskCore } : { doc: null }
  });
  backup(pv);
  await pv('doRestore')();
  assert.ok(log.includes('copy core'));
  assert.equal(pv('D').core.settings.sleepGoal, 10);
  assert.match(toasts.at(-1), /^Backup aplicado parcialmente\./);
});

test('leitura de backup: entrada acima do limite é recusada antes de abrir o fluxo', async () => {
  const { pv } = loadApp();
  let streamOpened = false;
  const entry = {
    _data: { uncompressedSize: 25 * 1024 * 1024 + 1 },
    internalStream() { streamOpened = true; }
  };
  await assert.rejects(pv('readBackupEntry')(entry, 25 * 1024 * 1024), /tamanho/);
  assert.equal(streamOpened, false);
});

// ---------- outras correções ----------
test('sugestão "guardar dinheiro": cria o objetivo e abre o editor dele', () => {
  const { pv, ctx } = loadApp(); pv('hydrate')({});
  const ws = pv('panelMonth()');
  pv('D').core.reviews[ws] = { adjust: 'quero guardar 500 reais por mês' };
  const L = plain(pv('suggestGoals')('quero guardar 500 reais por mês')), i = L.findIndex(x => x.kind === 'invest');
  assert.ok(i > -1);
  pv('applySug')(i);
  const inv = plain(pv('D').fin.invest);
  assert.equal(inv.length, 1); assert.equal(inv[0].monthly, 500);
  assert.equal(pv('ui').draft._k, 'invest'); assert.equal(pv('ui').draft.id, inv[0].id); assert.equal(pv('ui').draft._new, false);
  assert.equal(pv('modalFn'), pv('finModal')); assert.equal(ctx.location.hash, '#financas');
  assert.equal('finEdit' in pv('ui'), false);
});

test('meta antiga de humor (pilar Mente migrado) mantém a medida no formulário', () => {
  const { pv } = loadApp(); pv('hydrate')({ core: { goals: [{ id: 'g', pillar: 'mente', title: 'Registrar humor', metric: 'mood:good', target: 10, per: 'mes' }] } });
  pv('ui').draft = { ...plain(pv('D').core.goals[0]) }; pv('ui').goalPillarFixed = true;
  const html = pv('goalModal')();
  assert.match(html, /<option value="mood:good" selected>Dias com humor Bem ou Ótimo<\/option>/);
  assert.doesNotMatch(html, /mood:days|note:days/);
  pv('ui').draft = { id: 'n', pillar: 'saude', title: '', metric: 'manual', target: 1, per: 'mes' };
  assert.doesNotMatch(pv('goalModal')(), /mood:/);
  assert.equal(pv('goalState')(pv('D').core.goals[0]).val, 0);
});

test('humor: a nota de um registro e a dica da pílula vêm de um lugar só', () => {
  const { pv } = loadApp(); pv('hydrate')({});
  const dt = '2026-03-15';
  pv('setMoods')(pv('dayMut')(dt), [{ t: '08:00', v: 4 }, { t: '20:00', v: 2 }]);
  pv('setMoodNote')(dt, 1, '  cansado  ');
  assert.deepEqual(plain(pv('dayGet')(dt).moods), [{ t: '08:00', v: 4 }, { t: '20:00', v: 2, note: 'cansado' }]);
  pv('setMoodNote')(dt, 1, ' '); pv('setMoodNote')(dt, 7, 'x');
  assert.deepEqual(plain(pv('dayGet')(dt).moods), [{ t: '08:00', v: 4 }, { t: '20:00', v: 2 }]);
  const e = pv('dayGet')(dt).moods[0];
  pv('ui').selMood = { dt, i: 0 };
  const html = pv('moodLog')(pv('dayGet')(dt), dt);
  assert.ok(html.includes(pv('moodHint')(e, 0, dt)));
  assert.match(pv('moodHint')(e, 0, dt), /Bem às 08:00 · dê 2 cliques para escrever/);
});

test('certificado e anexos do backup: o tipo vem do conteúdo, não da extensão do nome', async () => {
  const { pv } = loadApp();
  const sniff = pv('sniffType'), B = a => new Blob([Uint8Array.from(a)]);
  assert.equal(await sniff(B([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, 0, 0, 0, 0])), 'image/png');
  assert.equal(await sniff(B([0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(await sniff(B([...Buffer.from('RIFF\0\0\0\0WEBP')])), 'image/webp');
  assert.equal(await sniff(B([...Buffer.from('%PDF-1.7\n')])), 'application/pdf');
  assert.equal(await sniff(B([...Buffer.from('<html></html>')])), null);
});

// ---------- importação: duplicados e pagamentos de fatura ----------
function impSetup(pv, items = []) {
  pv('hydrate')({ fin: { cards: [{ id: 'nu', name: 'Nubank', closeDay: 3, dueDay: 10 }, { id: 'it', name: 'Itaú Click', closeDay: 25, dueDay: 5 }] } });
  pv('D')['tx-2026'] = { items };
  pv('_txv++'); pv('toast=m=>(globalThis.__toast=m)'); pv('closeModal=()=>{}'); pv('render=()=>{}'); pv('drawModal=()=>{}');
}
const imp = (rows, o = {}) => ({ rows, name: 'x.ofx', kind: 'extrato', acc: 'pf', acct: '', dupSkip: [], unchecked: [], ...o });

test('importação: só o identificador na mesma conta de origem elimina sozinho; parecidos ficam para revisão', () => {
  const { pv } = loadApp();
  impSetup(pv, [
    { id: 'a', date: '2026-03-02', desc: 'Padaria', amount: -10, cat: 'Alimentação', fitid: 'F1', acct: '001/123' },
    { id: 'b', date: '2026-03-03', desc: 'Mercado', amount: -50, cat: 'Mercado', fitid: 'F2' }, // importado antes, sem conta de origem guardada
    { id: 'c', date: '2026-03-04', desc: 'Café', amount: -8, cat: 'Alimentação' }, // CSV antigo, sem identificador
    { id: 'd', date: '2026-03-05', desc: 'Uber', amount: -20, cat: 'Transporte', fitid: 'U1', acct: '001/123' }]);
  const C = pv('classifyImport');
  const st = plain(C(imp([
    { date: '2026-03-02', desc: 'Padaria', amount: -10, fitid: 'F1' },       // mesmo FITID, mesma conta → confirmado
    { date: '2026-03-02', desc: 'Padaria', amount: -10, fitid: 'F1' },       // repetido no próprio arquivo → confirmado
    { date: '2026-03-03', desc: 'Mercado', amount: -50, fitid: 'F2' },       // antigo sem conta de origem → confirmado
    { date: '2026-03-04', desc: 'CAFÉ', amount: -8 },                        // mesma data, descrição e valor → possível
    { date: '2026-03-04', desc: 'Café', amount: -8 },                        // segunda compra igual no arquivo → nova
    { date: '2026-03-05', desc: 'Uber', amount: -20, fitid: 'U2' },          // identificadores diferentes → nova
    { date: '2026-03-06', desc: 'Livro', amount: -30, fitid: 'F1' }], { acct: '001/123' })));
  assert.deepEqual(st, ['dup', 'dup', 'dup', 'maybe', 'new', 'new', 'dup']);
  // Mesmo FITID vindo de outra conta (outro banco): não é duplicado.
  assert.equal(plain(C(imp([{ date: '2026-03-02', desc: 'Padaria', amount: -10, fitid: 'F1' }], { acct: '237/999' })))[0], 'new');
  // Conta da empresa é outra origem.
  assert.equal(plain(C(imp([{ date: '2026-03-04', desc: 'Café', amount: -8 }], { acc: 'pj' })))[0], 'new');
});

test('importação: possíveis duplicados entram por padrão; só os desmarcados ficam de fora', () => {
  const { pv } = loadApp();
  impSetup(pv, [{ id: 'c', date: '2026-03-04', desc: 'Café', amount: -8, cat: 'Alimentação' }]);
  const rows = [{ date: '2026-03-04', desc: 'Café', amount: -8 }, { date: '2026-03-04', desc: 'Café', amount: -8 }, { date: '2026-03-06', desc: 'Pão', amount: -5 }];
  pv('ui').imp = imp(rows.map(r => ({ ...r })));
  pv('doImport')();
  assert.equal(plain(pv('allTx')()).filter(x => x.desc === 'Café').length, 3, 'nada foi eliminado sem revisão');
  impSetup(pv, [{ id: 'c', date: '2026-03-04', desc: 'Café', amount: -8, cat: 'Alimentação' }]);
  pv('ui').imp = imp(rows.map(r => ({ ...r })), { dupSkip: [0] });
  pv('doImport')();
  assert.equal(plain(pv('allTx')()).filter(x => x.desc === 'Café').length, 2, 'o desmarcado ficou de fora; a outra compra igual entrou');
  // O identificador e a conta de origem ficam guardados para a próxima importação.
  impSetup(pv);
  pv('ui').imp = imp([{ date: '2026-03-04', desc: 'Café', amount: -8, fitid: 'Z9' }], { acct: '001/123' });
  pv('doImport')();
  const x = plain(pv('allTx')())[0]; assert.equal(x.fitid, 'Z9'); assert.equal(x.acct, '001/123');
  pv('ui').imp = imp([{ date: '2026-03-04', desc: 'Café', amount: -8, fitid: 'Z9' }], { acct: '001/123' });
  pv('doImport')();
  assert.equal(plain(pv('allTx')()).length, 1);
});

test('pagamento de fatura no extrato: vinculado ao cartão e à fatura, tira do saldo mas não é gasto de novo', () => {
  const { pv } = loadApp('2026-03-20T12:00:00');
  impSetup(pv, [
    { id: 'p1', date: '2026-02-20', desc: 'Restaurante', amount: -300, cat: 'Alimentação', card: 'nu', inv: '2026-03' },
    { id: 'p2', date: '2026-02-22', desc: 'Farmácia', amount: -200, cat: 'Saúde', card: 'nu', inv: '2026-03' }]);
  const F = pv('D').fin; F.balance = 1000;
  // Valor igual ao da fatura de março do Nubank, pago no vencimento.
  pv('ui').imp = imp([{ date: '2026-03-10', desc: 'PAGAMENTO DE FATURA', amount: -500 }, { date: '2026-03-11', desc: 'Salário', amount: 3000 }]);
  const st = pv('classifyImport')(pv('ui').imp);
  const pays = plain(pv('importPayments')(pv('ui').imp, st));
  assert.deepEqual(pays.map(p => [p.card.id, p.inv]), [['nu', '2026-03']]);
  pv('doImport')();
  const pay = plain(pv('allTx')()).find(x => x.desc === 'PAGAMENTO DE FATURA');
  assert.equal(pay.amount, -500, 'continua no extrato e mexe no saldo');
  assert.equal(pay.payCard, 'nu'); assert.equal(pay.payInv, '2026-03');
  assert.equal(plain(F.cards.find(c => c.id === 'nu')).paid['2026-03'], 'x', 'a fatura aparece como paga');
  const sp = plain(pv('spendOf')('2026-03'));
  assert.equal(sp.spent, 500, 'só as compras da fatura contam como gasto');
  assert.equal(sp.cats['Fatura do cartão (sem detalhes)'], undefined);
  // Fatura sem compras lançadas: o pagamento vinculado é o único registro do gasto.
  impSetup(pv);
  pv('D')['tx-2026'].items.push({ id: 'q', date: '2026-03-06', desc: 'PGTO FATURA ITAU CLICK', amount: -700, cat: 'Pagamento de fatura', payCard: 'it', payInv: '2026-03' });
  pv('_txv++');
  assert.equal(plain(pv('spendOf')('2026-03')).cats['Fatura do cartão (sem detalhes)'], 700);
});

test('pagamento de fatura: qual cartão pelo valor, pelo nome ou por ser o único', () => {
  const { pv } = loadApp('2026-03-20T12:00:00');
  impSetup(pv, [{ id: 'p1', date: '2026-02-20', desc: 'Loja', amount: -321.5, cat: 'Compras', card: 'it', inv: '2026-03' }]);
  const L = (d, v, desc) => { const r = pv('payLink')(d, v, desc); return r ? [r.card.id, r.inv] : null; };
  assert.deepEqual(L('2026-03-05', 321.5, 'PAGAMENTO FATURA'), ['it', '2026-03'], 'pelo valor da fatura');
  assert.deepEqual(L('2026-03-10', 99, 'PAGTO FATURA NUBANK'), ['nu', '2026-03'], 'pelo nome do cartão');
  assert.equal(L('2026-03-10', 99, 'PAGAMENTO DE FATURA'), null, 'dois cartões e nada bate: fica sem vínculo');
  pv('D').fin.cards.splice(1, 1); pv('_txv++');
  assert.deepEqual(L('2026-03-09', 99, 'PAGAMENTO DE FATURA'), ['nu', '2026-03'], 'com um cartão só, é dele');
});

test('editar lançamento: vincular e desvincular o pagamento de uma fatura', () => {
  const { pv } = loadApp('2026-03-20T12:00:00');
  impSetup(pv, [{ id: 'q', date: '2026-03-06', desc: 'PIX FATURA', amount: -700, cat: 'Outros' },
    { id: 'p1', date: '2026-02-20', desc: 'Loja', amount: -700, cat: 'Compras', card: 'it', inv: '2026-03' }]);
  const edit = patch => { pv('finDraft')('tx', pv('allTx')().find(x => x.id === 'q'), false); Object.assign(pv('ui').draft, patch); pv('finSave')(); return plain(pv('allTx')().find(x => x.id === 'q')); };
  let q = edit({ cat: 'Pagamento de fatura', payCard: 'it', payInv: '2026-03' });
  assert.equal(q.payCard, 'it'); assert.equal(q.payInv, '2026-03');
  assert.equal(plain(pv('spendOf')('2026-03')).spent, 700, 'a compra conta uma vez só');
  q = edit({ payCard: '' }); assert.equal(q.payCard, undefined); assert.equal(q.payInv, undefined);
});

test('janela de importação mostra duplicados confirmados, possíveis duplicados e pagamentos vinculados', () => {
  const { pv } = loadApp('2026-03-20T12:00:00');
  impSetup(pv, [{ id: 'c', date: '2026-03-04', desc: 'Café', amount: -8, cat: 'Alimentação' },
    { id: 'a', date: '2026-03-02', desc: 'Padaria', amount: -10, cat: 'Alimentação', fitid: 'F1' },
    { id: 'p1', date: '2026-02-20', desc: 'Loja', amount: -500, cat: 'Compras', card: 'nu', inv: '2026-03' }]);
  pv('ui').imp = imp([{ date: '2026-03-02', desc: 'Padaria', amount: -10, fitid: 'F1' }, { date: '2026-03-04', desc: 'Café', amount: -8 },
    { date: '2026-03-10', desc: 'PAGAMENTO DE FATURA', amount: -500 }, { date: '2026-03-12', desc: 'PAGAMENTO FATURA', amount: -42 }]);
  // Em etapas: arquivo, duplicados, pagamentos e contas, confirmação.
  const step = n => { pv('ui').imp.step = n; return pv('importModal')(); };
  let html = step(0);
  assert.match(html, /1 lançamento já estava no painel com o mesmo identificador/);
  assert.match(html, /aria-current="step"><span>1<\/span>Arquivo/);
  assert.match(html, /data-act="imp-step" data-d="1">Continuar/);
  html = step(1);
  assert.match(html, /Possíveis duplicados \(1\)/);
  assert.match(html, /data-imp-dup="1" checked/);
  html = step(2);
  assert.match(html, /paga a fatura do Nubank de/);
  assert.match(html, /1 pagamento de fatura ficou sem cartão identificado/);
  html = step(3);
  assert.match(html, /Importar 3 lançamentos/);
  assert.match(html, /Vão entrar <b>3 lançamentos<\/b>/);
  assert.equal(step(9), html);
});

test('expediente com pausa: o tempo parado não conta e vira o campo Pausas do lançamento', () => {
  const { pv, ctx } = loadApp('2026-03-16T08:00:00');
  pv('hydrate')({});
  const H = 3600000;
  pv("ACT['wtimer-start']({dataset:{}})");
  ctx.__NOW += 4 * H; pv("ACT['wtimer-pause']()");
  assert.equal(pv('wWorkMin(D.work.timer)'), 240);
  ctx.__NOW += H; // pausa em andamento não soma trabalho
  assert.equal(pv('wWorkMin(D.work.timer)'), 240);
  assert.equal(pv('wPauseMin(D.work.timer)'), 60);
  pv("ACT['wtimer-resume']()");
  // o estado da pausa sobrevive a salvar e abrir de novo
  pv("hydrate(JSON.parse(JSON.stringify({work:D.work})))");
  const tm = plain(pv('D.work.timer'));
  assert.equal(tm.paused, H); assert.equal(tm.pauseAt, null);
  ctx.__NOW += 4 * H; pv("ACT['wtimer-stop']()");
  const d = plain(pv('ui.draft'));
  assert.equal(d.start, '08:00'); assert.equal(d.end, '17:00'); assert.equal(d.brk, '60');
  pv("ACT['save-entry']()");
  const e = plain(pv('D.work.entries[0]'));
  assert.equal(e.min, 480); assert.equal(e.brk, 60); assert.equal(pv('D.work.timer'), null);
  // editar reabre por horário, com a pausa preenchida
  pv(`ACT['edit-entry']({dataset:{id:'${e.id}'}})`);
  const ed = plain(pv('ui.draft'));
  assert.equal(ed.mode, 'interval'); assert.equal(ed.brk, '60');
});

test('encerrar durante a pausa termina o expediente na hora em que a pausa começou', () => {
  const { pv, ctx } = loadApp('2026-03-16T09:00:00');
  pv('hydrate')({});
  pv("ACT['wtimer-start']({dataset:{}})");
  ctx.__NOW += 3 * 3600000; pv("ACT['wtimer-pause']()");
  ctx.__NOW += 5 * 3600000; pv("ACT['wtimer-stop']()");
  const d = plain(pv('ui.draft'));
  assert.equal(d.end, '12:00'); assert.equal(d.brk, '');
  // pausa inválida ou maior que o intervalo não salva
  pv("ui.draft.brk='4h'"); pv("ACT['save-entry']()"); assert.equal(plain(pv('D.work.entries')).length, 0);
  pv("ui.draft.brk='abc'"); pv("ACT['save-entry']()"); assert.equal(plain(pv('D.work.entries')).length, 0);
  pv("ui.draft.brk='1h30'"); pv("ACT['save-entry']()");
  assert.equal(plain(pv('D.work.entries[0]')).min, 90);
});

test('cruzamento com as simulações: estorno, data no fim da compra e critério do check-in', () => {
  const { pv } = loadApp('2026-03-20T12:00:00');
  pv('hydrate')({ fin: { cards: [{ id: 'nu', name: 'Nubank', closeDay: 3, dueDay: 10 }] }, 'tx-2026': { items: [
    { id: 'a', date: '2026-03-05', desc: 'Loja', amount: -200, cat: 'Compras', card: 'nu', inv: '2026-03' },
    { id: 'b', date: '2026-03-07', desc: 'Estorno Loja', amount: 50, cat: 'Compras', card: 'nu', inv: '2026-03' }] } });
  assert.equal(plain(pv("spendOf('2026-03')")).cats.Compras, 150);
  const I = pv('parseInst');
  assert.equal(I('COMPRA 05/11', true), null);
  assert.deepEqual(plain(I('Loja Xyz 05/11', true)), { n: 5, of: 11 });
  assert.deepEqual(plain(I('Parcela 3/10', false)), { n: 3, of: 10 });
  const C = pv('checkinDone');
  assert.equal(C(undefined), false); assert.equal(C({ h: {} }), false);
  assert.equal(C({ h: { treino: 1 } }), true); assert.equal(C({ note: ' ok ', h: {} }), true); assert.equal(C({ mood: 4 }), true);
});

test('ano de leitura inclui o progresso, os livros cadastrados depois e desconta duplicatas', () => {
  const { pv } = loadApp('2026-04-15T12:00:00');
  pv(`hydrate({lib:{books:[
    {id:'pp', title:'O Pequeno Príncipe', author:'Antoine de Saint-Exupéry', status:'lido', end:'2026-01-10'},
    {id:'pp2', title:'O pequeno principe', author:'Antoine de Saint-Exupéry', status:'lido', end:'2026-01-10', pages:96},
    {id:'vol2', title:'Mangá vol. 2', status:'lido', end:'2026-03-10', pages:124},
    {id:'prev', title:'Outro livro', status:'lido', end:'2025-12-10', pages:200},
    {id:'now', title:'Ainda lendo', status:'lendo', pages:500, page:100},
    {id:'undated', title:'Sem data', status:'lido', pages:40}
  ]},'log-2026':{days:{'2026-01-10':{h:{paginas:96},pa:{book:'pp',n:96}}}}})`);
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"), 320);
  assert.equal(pv("readingYear(D.lib.books,'2026').monthly"), 0.5);
  assert.equal(pv("readingYear(D.lib.books,'2025').pages"), 200);
  assert.equal(pv("readingYear(D.lib.books,'2025').monthly"), 1 / 12);
});

test('Hoje agrupa avisos, cuidados, filme e leitura antes da semana e atualiza páginas pelo cartão', () => {
  const { pv } = loadApp();
  pv(`hydrate({core:{steps:[{id:'c',pillar:'saude',text:'Consulta de rotina',due:today()},{id:'future',pillar:'saude',text:'Consulta futura',due:addDays(today(),1)}]},
    lib:{current:'b',books:[{id:'b',title:'Livro atual',status:'lendo',page:32,pages:192}],media:[
      {id:'f',kind:'filme',status:'quero',title:'Filme da fila',runtime:105,synopsis:'Uma sinopse para Hoje.'},
      {id:'s',kind:'serie',status:'quero',title:'Série da fila'},
      {id:'v',kind:'filme',status:'visto',title:'Filme já visto'}
    ]},fin:{balance:100}})`);
  const html = pv("VIEWS['visao-geral']()");
  const right = html.slice(html.lastIndexOf('<div class="pv-col">'));
  assert.match(right, /Precisa de atenção[\s\S]*Consulta de rotina[\s\S]*Consultas, exames e cuidados[\s\S]*Leitura atual[\s\S]*Livro atual[\s\S]*Recomendação de filme de hoje[\s\S]*Filme da fila[\s\S]*Recomendado[\s\S]*105 min[\s\S]*Uma sinopse para Hoje[\s\S]*Esta semana/);
  assert.doesNotMatch(right,/Consulta futura/);
  assert.match(pv("ui.careDay=addDays(today(),1);datedAgenda('care')"),/Consulta futura/);
  // O valor pode estar em um elemento próprio, mas o texto continua legível sem JavaScript adicional.
  const readingText = markup => markup.replace(/<[^>]+>/g, '');
  assert.match(readingText(right), /Pág\. 32 de 192[\s\S]*Páginas hoje/);
  assert.match(right, /Páginas hoje[\s\S]*Aumentar páginas lidas hoje/);
  assert.equal((html.match(/id="rt-paginas"/g)||[]).length,1);
  pv("ACT['num-step']({dataset:{h:'paginas',date:today(),d:'1'}})");
  assert.equal(pv("hval(habit('paginas'),today())"),1);
  assert.equal(pv("currentBook().page"),33);
  assert.match(readingText(pv("VIEWS['visao-geral']()")), /Pág\. 33 de 192/);
  assert.doesNotMatch(html, /Série da fila|Filme já visto|Próximos passos|Livre em/);
  assert.doesNotMatch(pv("VIEWS['filmes-series']()"), /Próximos passos/);
});

test('grade semanal mantém os sete dias e o valor completo no nome acessível', () => {
  const { pv } = loadApp('2026-03-16T12:00:00');
  pv(`hydrate({'log-2026':{days:{'2026-03-16':{h:{paginas:1000000}}}}})`);
  const row = pv("weekCard(today(),[habit('paginas')])");
  assert.equal((row.match(/class="wk7-cell/g) || []).length,7);
  assert.deepEqual([...row.matchAll(/data-weekday="([^"]+)"/g)].map(m=>m[1]),['seg','ter','qua','qui','sex','sáb','dom']);
  assert.equal((row.match(/wk7-cell is-selected/g)||[]).length,1);
  assert.equal((row.match(/disabled data-act="goto-day"/g) || []).length,6);
  assert.match(row,/aria-label="[^"]*1\.000\.000/);
  assert.match(row,/<span class="wk7-short" data-short="1\smi" aria-hidden="true"><\/span>/);
});

test('seleção de pesquisa preenche a edição e a duração sem inventar valores ausentes', () => {
  const { pv } = loadApp();
  assert.deepEqual(plain(pv(`(() => {
    const book = {page:18};
    applySearchMetadata('book',book,{title:'O Pequeno Príncipe',author:'Antoine de Saint-Exupéry',pages:96});
    return book
  })()`)), {page:18,title:'O Pequeno Príncipe',author:'Antoine de Saint-Exupéry',pages:96});
  assert.deepEqual(plain(pv(`(() => {
    const movie = {kind:'filme',status:'quero'};
    applySearchMetadata('media',movie,{title:'Cidade de Deus',kind:'filme',runtime:129});
    return movie
  })()`)), {kind:'filme',status:'quero',title:'Cidade de Deus',runtime:129});
});


test('usar resultado de livro grava metadados sem capa e junta paginação da Apple à capa escolhida', async () => {
  const { pv,ctx } = loadApp();
  ctx.Blob=Blob;
  pv(`hydrate({lib:{books:[{id:'book'}]}});
    closeCoverSearch=()=>{ui.cs=null};
    resizeImage=async blob=>blob;
    store.assets={upload:async()=>({id:'cover-new'})};
    store.desktop={fetchCover:async()=>({bytes:new Uint8Array(),type:'image/png'}),bookDetails:async()=>({pages:192})};
    ui.cs={ent:'book',id:'book',res:{items:[{title:'Edição sem capa',author:'Autor',pages:128}]}}`);
  await pv('pickCover(0)');
  assert.equal(pv('D.lib.books[0].pages'),128);
  pv(`ui.cs={ent:'book',id:'book',res:{items:[{title:'Naruto - vol. 1',author:'Masashi Kishimoto',full:'https://image',appleId:'1530261773'}]}}`);
  await pv('pickCover(0)');
  assert.equal(pv('D.lib.books[0].pages'),192);
  assert.equal(pv('D.lib.books[0].asset'),'cover-new');
});

test('busca de capas descarta a resposta anterior e serializa Livro e Mangá', async () => {
  const { pv,ctx } = loadApp();
  const requests=[];
  ctx.searchCovers=(q,kind)=>new Promise(resolve=>requests.push({q,kind,resolve}));
  pv("store.desktop={searchCovers};ui.cs={kind:'livro',q:'Naruto',st:''}");
  const done=pv('runCoverSearch()');
  pv("ACT['cs-kind']({dataset:{k:'manga'}});ui.cs.q='Naruto vol. 1';runCoverSearch()");
  assert.deepEqual(requests.map(({q,kind})=>[q,kind]),[['Naruto','livro']]);
  requests[0].resolve({items:[{title:'Resultado de livro'}]});
  await settle();
  assert.equal(pv('ui.cs.res'),null);
  assert.equal(pv('ui.cs.st'),'busy');
  assert.deepEqual(requests.map(({q,kind})=>[q,kind]),[['Naruto','livro'],['Naruto vol. 1','manga']]);
  requests[1].resolve({items:[{title:'Resultado de mangá'}]});
  await done;
  assert.equal(pv('ui.cs.res.items[0].title'),'Resultado de mangá');
  assert.equal(pv('ui.cs.st'),'');
});

test('busca anterior que falha ao voltar do diálogo não bloqueia nova busca', async () => {
  const { pv,ctx } = loadApp();
  const requests=[];
  ctx.searchCovers=(q,kind)=>new Promise((resolve,reject)=>requests.push({q,kind,resolve,reject}));
  pv("store.desktop={searchCovers};ui.cs={kind:'livro',q:'A',st:''}");
  const done=pv('runCoverSearch()');
  pv("closeCoverSearch();ui.cs={kind:'manga',q:'B',st:''};runCoverSearch()");
  requests[0].reject(Error('rede'));
  await settle();
  assert.equal(requests[1].kind,'manga');
  assert.equal(pv('ui.cs.err'),'');
  requests[1].resolve({items:[]});
  await done;
  assert.equal(pv('ui.cs.res.items.length'),0);
  assert.equal(pv('ui.cs.st'),'');
});


test('cancelar a seleção durante o envio da capa não altera o livro nem fecha outra busca', async () => {
  const { pv,ctx } = loadApp();
  let finishUpload;
  const deleted=[];
  ctx.Blob=Blob;
  ctx.upload=()=>new Promise(resolve=>{finishUpload=resolve});
  ctx.deleteAsset=async id=>{deleted.push(id)};
  pv(`hydrate({lib:{books:[{id:'b',title:'Meu livro',asset:'original',pages:96}]}});
    resizeImage=async blob=>blob;
    store.assets={upload,delete:deleteAsset};
    store.desktop={fetchCover:async()=>({bytes:new Uint8Array(),type:'image/png'})};
    ui.cs={ent:'book',id:'b',st:'',res:{items:[{title:'Outra edição',pages:184,full:'https://image'}]}}`);
  const pending=pv('pickCover(0)');
  await settle();
  assert.equal(typeof finishUpload,'function');
  pv("closeCoverSearch();ui.cs={ent:'book',id:'novo',st:''}");
  finishUpload({id:'download-cancelado'});
  await pending;
  assert.equal(pv('D.lib.books[0].title'),'Meu livro');
  assert.equal(pv('D.lib.books[0].asset'),'original');
  assert.equal(pv('D.lib.books[0].pages'),96);
  assert.equal(pv('ui.cs.id'),'novo');
  assert.deepEqual(deleted,['download-cancelado']);
});

test('__pvMobileToday lê sono/check-in, valida entradas e pede atualização sem reenviar data obsoleta', async () => {
  const { pv } = loadApp();
  const date = '2026-03-15';
  pv(`hydrate({'log-2026':{days:{'${date}':{sleepStart:'23:00',sleepEnd:'07:00',h:{treino:1}}}}})`); desktop(pv);
  const read = await pv('__pvMobileToday(null)');
  assert.equal(read.state.sleep.minutes, 480);
  assert.equal(read.state.habits.find(h => h.id === 'treino').value, true);
  const saved = await pv(`__pvMobileToday({kind:'habit',date:'${date}',id:'treino',expected:true,value:false})`);
  assert.equal(saved.state.habits.find(h => h.id === 'treino').value, false);
  const sleep = await pv(`__pvMobileToday({kind:'sleep',date:'${date}',start:'22:30',end:'06:30',expectedStart:'23:00',expectedEnd:'07:00'})`);
  assert.equal(sleep.state.sleep.minutes, 480);
  const before = pv('store.dirty.size');
  const stale = await pv(`__pvMobileToday({kind:'habit',date:'2026-03-14',id:'treino',expected:false,value:true})`);
  assert.equal(stale.code, 'outdated');
  assert.match(stale.error, /Toque em “Atualizar”/);
  assert.equal(pv('store.dirty.size'), before, 'não altera nem reenvia a ação obsoleta');
  assert.equal((await pv(`__pvMobileToday({kind:'sleep',date:'${date}',start:'25:00',end:'06:00'})`)).code, 'invalid');
});

test('__pvMobileToday serializa alterações concorrentes e não confirma falha de gravação', async () => {
  const { pv, ctx } = loadApp();
  const date = '2026-03-15';
  pv('hydrate({})'); desktop(pv);
  pv(`store.desktop.writeDoc=()=>new Promise(resolve=>{globalThis.__finishWrite=resolve})`);
  const first = pv(`__pvMobileToday({kind:'habit',date:'${date}',id:'treino',expected:false,value:true})`);
  const second = await pv(`__pvMobileToday({kind:'habit',date:'${date}',id:'treino',expected:false,value:false})`);
  assert.equal(second.code, 'unavailable', 'recusa a segunda ação enquanto a gravação está em curso');
  await settle();
  ctx.__finishWrite({ok:true});
  assert.equal((await first).state.habits.find(h => h.id === 'treino').value, true);
  assert.equal(pv('store.dirty.size'), 0);

  pv(`store.desktop.writeDoc=async()=>({error:'pasta-ausente'});`);
  const failed = await pv(`__pvMobileToday({kind:'habit',date:'${date}',id:'treino',expected:true,value:false})`);
  assert.equal(failed.code, 'unavailable');
  assert.match(failed.error, /gravação ainda não foi confirmada/);
  assert.equal(pv("store.dirty.has('log-2026')"), true, 'a alteração fica pendente para conferência');
});

test('ícones respeitam o cadastro por aba, a escolha manual e a volta à sugestão', async () => {
  const { pv } = loadApp();
  pv('hydrate({})');
  assert.equal(pv('habitIcons.size'),96);
  for(const [pillar,kind,name,icon] of [
    ['estudos','check','Anki','layers'],['trabalho','num','Ligações','phone'],
    ['saude','check','Remédio','pill'],['leituras','check','Leitura','book-open'],
    ['filmes-series','check','Cinema','clapperboard'],['financas','check','Poupar','piggy-bank']
  ]){
    pv(`ACT['add-habit']({dataset:{p:'${pillar}',kind:'${kind}'}});ui.draft.name='${name}'`);
    assert.equal(pv('habitIcon(ui.draft).id'),icon);
    const form=pv('habitModal()');
    assert.equal(form.includes('data-act="habit-app"'),pillar==='estudos');
    assert.equal(form.includes('id="d-unit"'),kind==='num');
    assert.equal(form.includes('Novo número'),pillar==='trabalho');
    assert.equal((form.match(/class="hi-tile"/g)||[]).length,10);
  }
  pv("ACT['edit-habit']({dataset:{id:'treino'}});chooseHabitIcon('bike');ui.draft.name='Caminhada'");
  assert.equal(pv("habit('treino').icon"),undefined);
  await pv("ACT['save-habit']()");
  pv("hydrate(JSON.parse(JSON.stringify(D)))");
  assert.equal(pv("habitIcon(habit('treino')).id"),'bike');
  pv("ACT['edit-habit']({dataset:{id:'treino'}});ACT['habit-icons']();ACT['habit-auto']()");
  await pv("ACT['save-habit']()");
  assert.equal(pv("habitIcon(habit('treino')).id"),'footprints');
  assert.equal(pv("habit('treino').icon"),undefined);
});

test('Nome tem ajuda fora do campo e acompanha o pilar selecionado em Ajustes', () => {
  const { pv }=loadApp();
  pv("hydrate({});ACT['add-habit']({dataset:{p:'saude'}})");
  for(const [pillar,example] of [['saude','meditar'],['estudos','Babbel'],['trabalho','ligações']]){
    const html=pv(`ui.draft.pillar='${pillar}';habitModal()`);
    const input=html.match(/<input id="d-name"[^>]*>/)[0];
    assert.match(input,/aria-describedby="hi-name-help"/);
    assert.doesNotMatch(input,/placeholder=/);
    assert.match(html,new RegExp(`<p id="hi-name-help">[^<]*${example}`));
  }
});

test('ícones antigos ou inválidos usam sugestão segura e a busca ignora acentos', () => {
  const { pv }=loadApp();
  pv(`hydrate({core:{habits:[{id:'ex',type:'check',pillar:'saude',icon:'<img onerror=alert(1)>',name:'Água'}]}});
      ACT['edit-habit']({dataset:{id:'ex'}})`);
  assert.equal(pv("habit('ex').icon"),undefined);
  assert.equal(pv('habitIcon(ui.draft).id'),'droplets');
  assert.match(pv("iconResults('remedio','Saúde')"),/data-icon="pill"/);
  assert.match(pv("iconResults('remedio','Estudos')"),/Nenhum ícone/);
  assert.doesNotMatch(pv('habitModal()'),/onerror/);
});

test('grade semanal soma quantidades e dias, ignora o futuro e acompanha o check-in', () => {
  const { pv }=loadApp('2026-03-18T12:00:00');
  pv(`hydrate({'log-2026':{days:{
    '2026-03-15':{h:{treino:1,paginas:10}},
    '2026-03-16':{h:{treino:1,paginas:25}},
    '2026-03-17':{h:{paginas:30}},
    '2026-03-19':{h:{treino:1,paginas:100}}
  }}})`);
  const grade=()=>pv("weekCard(today(),[habit('treino'),habit('paginas')])");
  assert.match(grade(),/1 dia<\/span>/);
  assert.match(grade(),/55 pág\.<\/span>/);
  assert.equal((grade().match(/class="hi-svg"/g)||[]).length,2);
  assert.match(grade(),/data-act="toggle-habit"/);
  assert.match(grade(),/data-act="goto-day"/);
  pv("setHabitVal(today(),'treino',1);setHabitVal(today(),'paginas',5)");
  assert.match(grade(),/2 dias<\/span>/);
  assert.match(grade(),/60 pág\.<\/span>/);
  assert.match(pv("weekCard('2026-03-15',[habit('paginas')])"),/10 pág\.<\/span>/);
});

test('Hoje mantém o ícone cadastrado, o destino do aviso e o limite inicial de quatro', () => {
  const { pv } = loadApp();
  pv(`hydrate({core:{habits:Array.from({length:10},(_,i)=>({id:'abc'+i,icon:'pill',pillar:'saude',name:'Aviso <'+i+'>',type:'check',goal:7,per:'semana',created:'2026-01-01'}))}})`);
  const html = pv("VIEWS['visao-geral']()");
  assert.equal((html.match(/class="pv-alert-row/g)||[]).length,4);
  assert.match(html,/Ver todos os 10 avisos/);
  assert.match(html,/href="#saude"[^>]*>\s*<span class="pv-alert-icon">/);
  assert.match(html,/Aviso &lt;0&gt;/);
  assert.match(html,/0 de 7/);
  assert.equal(pv("alerts().find(a=>a.p==='saude').summary.icon"),'pill');
  pv('ui.allAlerts=true');
  assert.equal((pv("VIEWS['visao-geral']()").match(/class="pv-alert-row/g)||[]).length,10);
});

test('Plano sem pílula conserva os campos e o mínimo de hoje, com histórico anual editável', () => {
  const { pv } = loadApp('2026-12-20T12:00:00');
  pv(`hydrate({lib:{current:'b',books:[
    {id:'b',title:'Leitura atual',status:'lendo',page:115,pages:240,deadline:'2026-12-31'},
    {id:'a',title:'Primeiro',status:'lido',pages:96,end:'2026-02-05'},
    {id:'d',title:'Primeiro',status:'lido',pages:96,end:'2026-02-05'},
    {id:'c',title:'Último',status:'lido',pages:120,end:'2026-12-02'}
  ]}})`);
  const plan = pv('readingPlanCard(currentBook(),readingPlan(currentBook()),recentPace())');
  assert.doesNotMatch(plan,/pv-badge|class="pill/);
  assert.match(plan,/125 páginas restantes/);
  assert.match(plan,/mínimo de 11 páginas/);
  for(const f of ['page','pages','deadline'])assert.ok(plan.includes('data-field="'+f+'"'));
  const history=pv("readingSummary(readingYear(D.lib.books,'2026'),'2026')");
  assert.equal((history.match(/data-act="open-book"/g)||[]).length,2);
  assert.match(history,/331<\/b>/);
  assert.ok(history.indexOf('Último')<history.indexOf('Primeiro'));
  assert.match(history,/data-act="year" data-d="1"[^>]*disabled/);
  assert.match(pv("readingSummary(readingYear(D.lib.books,'2025'),'2025')"),/Nenhum livro concluído/);
});

test('Calendário começa na segunda, soma apenas os dias do mês e bloqueia o futuro', () => {
  const { pv } = loadApp('2026-12-20T12:00:00');
  pv(`hydrate({'log-2026':{days:{
    '2026-11-30':{h:{paginas:100}},'2026-12-01':{h:{paginas:2}},'2026-12-07':{h:{paginas:18}},
    '2026-12-14':{h:{paginas:25}},'2026-12-15':{h:{paginas:30}},'2026-12-21':{h:{paginas:99}}
  }}})`);
  const cal=pv("readCal(habit('paginas'),11)");
  assert.deepEqual([...cal.matchAll(/class="rc-total">.*?Total da semana no mês: <\/span>(.*?)<\/strong>/g)].map(m=>m[1]),['2','18','55','–','–']);
  assert.equal((cal.match(/class="rc-week"/g)||[]).length,5);
  assert.match(cal,/class="rc-label">Ter <\/span>1<\/span>/);
  assert.match(cal,/class="rc-label">Seg <\/span>7<\/span>/);
  assert.match(cal,/75<\/b>/);
  assert.equal((cal.match(/data-act="goto-day"/g)||[]).length,20);
  assert.equal((cal.match(/class="rc fut" disabled/g)||[]).length,11);
  assert.equal((cal.match(/class="rc hit"/g)||[]).length,3);
  pv("ui.readMonth='2026-03'");
  assert.equal((pv("readCal(habit('paginas'),0)").match(/class="rc-total"/g)||[]).length,6);
});

test('Menta e grafite mantém contraste nos dois temas, inclusive nos avisos e pontos da semana', () => {
  const css = fs.readFileSync(path.join(__dirname, '../app/palette.css'), 'utf8');
  assert.match(css, /--info:\s*var\(--muted\)/);
  assert.match(css, /--info-soft:\s*var\(--soft\)/);
  const pairs = [...css.matchAll(/--([\w-]+):\s*light-dark\((#[a-f\d]{6}),\s*(#[a-f\d]{6})\)/gi)];
  function luminance(hex) {
    const [r, g, b] = hex.match(/../g).map(v => {
      const x = parseInt(v, 16) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  for (const [i, theme] of ['claro', 'escuro'].entries()) {
    const values = Object.fromEntries(pairs.map(p => [p[1], luminance(p[i + 2].slice(1))]));
    function check(a, b, min = 4.5) {
      const ratio = (Math.max(values[a], values[b]) + 0.05) / (Math.min(values[a], values[b]) + 0.05);
      assert.ok(ratio >= min, theme + ' ' + a + '/' + b + ' = ' + ratio);
    }
    for (const bg of ['bg', 'side', 'surface', 'soft']) {
      for (const fg of ['ink', 'ink-2', 'muted', 'acc']) check(fg, bg);
      check('dot', bg, 3);
    }
    for (const status of ['acc', 'warn', 'crit']) check(status, status + '-soft');
    for (const bg of ['btn-start', 'acc', 'btn-end']) check('acc-ink', bg);
  }
});

test('Hoje e as abas identificam urgências, atenção e lembretes mesmo sem cor', () => {
  const { pv } = loadApp();
  pv('hydrate({});globalThis.exemplos=[];alerts=()=>exemplos');
  const today = () => pv("VIEWS['visao-geral']()");
  assert.match(today(), /pv-badge ok">Tudo em dia/);
  for (const [lv, title, badge] of [
    ['info', 'Lembrete', '1 lembrete'],
    ['warn', 'Atenção', '2 avisos'],
    ['crit', 'Urgente', '1 urgente']
  ]) {
    pv(`exemplos.unshift({lv:'${lv}',p:'saude',txt:'Teste'})`);
    const html = today();
    assert.ok(html.includes('pv-badge '+lv+'">'+badge));
    assert.ok(html.includes('data-status="'+lv+'" href="#saude"'));
    assert.ok(pv('alertList(exemplos,true)').includes('<small>'+title+'</small>'));
  }
  assert.equal(new Set(pv('Object.values(AL_ICON)')).size, 3);
});

test('Mensagens mantêm o estado explícito e a ação de desfazer', () => {
  const { pv } = loadApp();
  pv("globalThis.calls=[];toast=(msg,undo,level='info')=>calls.push([level,typeof undo==='function']);toastOk('OK',()=>{});toastWarn('Confira');toastError('Falhou');toast('Lembrete')");
  assert.deepEqual(plain(pv('calls')), [['ok',true],['warn',false],['crit',false],['info',false]]);
});

test('Hoje conclui na página 240, persiste e desfaz a conclusão se o total diário diminuir', () => {
  const {pv}=loadApp();
  pv(`hydrate({lib:{current:'b',books:[{id:'b',title:'Exemplo',status:'lendo',page:0,pages:240}]}});
      applyDay({dataset:{day:today(),k:'h.paginas'},value:'240'})`);
  assert.equal(pv('D.lib.books[0].status'),'lido');
  assert.equal(pv('D.lib.books[0].end'),'2026-03-15');
  assert.equal(pv('currentBook()'),null);
  assert.equal(pv("store.dirty.has('lib') && store.dirty.has('log-2026')"),true);
  assert.match(pv("bookModal('b')"),/value="lido" selected/);
  pv('hydrate(JSON.parse(JSON.stringify(D)))');
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"),240);
  pv("setHabitVal(today(),'paginas',239)");
  assert.equal(pv('currentBook().page'),239);
  assert.equal(pv('currentBook().end'),'');
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"),239);
  pv("setHabitVal(today(),'paginas',240)");
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"),240);
});

test('Leituras registra somente a diferença antes de encerrar o plano, inclusive ao corrigir no cadastro', () => {
  const {pv}=loadApp();
  pv(`hydrate({lib:{current:'b',books:[{id:'b',title:'Exemplo',status:'lendo',page:115,pages:240}]}});
      globalThis.changePage=v=>applyField({dataset:{ent:'book',id:'b',field:'page'},type:'number',min:'0',value:String(v)},true);
      changePage(240)`);
  assert.equal(pv('D.lib.books[0].status'),'lido');
  assert.equal(pv('dayGet(today()).h.paginas'),125);
  pv('changePage(239)');
  assert.equal(pv('dayGet(today()).h.paginas'),124);
  assert.equal(pv('currentBook().page'),239);
  pv('changePage(999)');
  assert.equal(pv('D.lib.books[0].page'),240);
  assert.equal(pv('dayGet(today()).h.paginas'),125);
  assert.equal(pv('D.lib.books[0].status'),'lido');
});

test('Hoje móvel conclui ao alcançar a última página e não repete o crédito', async () => {
  const {pv}=loadApp();
  pv("hydrate({lib:{books:[{id:'b',title:'Exemplo',status:'lendo',page:239,pages:240}]}})");
  desktop(pv);
  const cmd="__pvMobileToday({kind:'habit',date:today(),id:'paginas',bookId:'b',expected:0,value:1})";
  assert.ok((await pv(cmd)).state);
  assert.ok((await pv(cmd)).state);
  assert.equal(pv('D.lib.books[0].status'),'lido');
  assert.equal(pv('dayGet(today()).h.paginas'),1);
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"),240);
});

test('Livros antigos na última página usam a data registrada, sem inventar datas nem modificar conclusões manuais', () => {
  const {pv}=loadApp();
  pv(`hydrate({lib:{books:[
    {id:'a',title:'Antigo',status:'lendo',page:240,pages:240},
    {id:'b',status:'lendo',page:0,pages:0},
    {id:'c',status:'quero',page:240,pages:240},
    {id:'d',status:'lido',page:240,pages:240,end:'2024-03-10'}
  ]},'log-2025':{days:{'2025-12-31':{h:{paginas:20},pa:{book:'a',n:20}}}}})`);
  assert.equal(pv('D.lib.books[0].end'),'2025-12-31');
  assert.equal(pv("readingYear(D.lib.books,'2025').pages"),240);
  pv("setHabitVal(today(),'paginas',10)");
  assert.deepEqual(plain(pv('D.lib.books.map(b=>b.status)')),['lido','lendo','quero','lido']);
  assert.equal(pv('D.lib.books[3].end'),'2024-03-10');
});

test('editar o cartão depois de trocar a leitura só corrige as páginas do livro exibido', () => {
 const {pv}=loadApp();
 pv(`hydrate({lib:{current:'a',books:[{id:'a',status:'lendo',page:50,pages:100},{id:'b',status:'lendo',page:0,pages:240}]}});
 editBookPages(today(),'a',20);ACT['set-current']({dataset:{id:'b'}});editBookPages(today(),'b',4)`);
 assert.deepEqual(plain(pv('[...D.lib.books.map(b=>b.page),pageAllocation().total,pageAllocation().own]')),[70,4,24,4]);
 assert.equal(pv("editBookPages(today(),'a',0)"),false);
 pv("editBookPages(today(),'b',3);hydrate(JSON.parse(JSON.stringify(D)))");
 assert.deepEqual(plain(pv('[...D.lib.books.map(b=>b.page),pageAllocation().total,pageAllocation().own]')),[70,3,23,3]);
 assert.match(pv('readToday(readingPlan(currentBook()))'),/value="3"[^>]+data-reading="b"/);
 pv("editBookPages(today(),'b',240)");
 assert.equal(pv('D.lib.books[1].status'),'lido');
 assert.equal(pv('pageAllocation().total'),260);
});
test('o celular exige a identidade da leitura e mantém o total dos outros livros',async()=>{
 const {pv}=loadApp();
 pv(`hydrate({lib:{current:'a',books:[{id:'a',title:'Primeiro',status:'lendo',page:50,pages:100},{id:'b',title:'Segundo',status:'lendo',page:0,pages:300}]}})`);
 desktop(pv);
 const get=async()=> (await pv('__pvMobileToday(null)')).state.habits.find(h=>h.id==='paginas');
 assert.equal((await get()).book.id,'a');
 pv("ACT['set-current']({dataset:{id:'b'}})");
 const send=bookId=>pv(`__pvMobileToday({kind:'habit',id:'paginas',date:today(),value:4,expected:0,bookId:${JSON.stringify(bookId)}})`);
 for(const old of ['a',undefined,null])assert.equal((await send(old)).code,'outdated');
 assert.deepEqual(plain(pv('D.lib.books.map(b=>b.page)')),[50,0]);
 assert.ok((await send('b')).state);
 pv("ACT['set-current']({dataset:{id:'a'}})");
 assert.equal((await get()).value,0);assert.equal((await get()).total,4);
 assert.ok((await send('a')).state);
 assert.equal((await get()).total,8);
});
test('ao reabrir, cada ano conserva apenas as páginas correspondentes',()=>{
 const {pv,ctx}=loadApp('2026-12-31T12:00:00');
 pv(`hydrate({lib:{books:[{id:'a',title:'Livro',status:'lendo',pages:100,page:20}]}});
 setHabitVal(today(),'paginas',80);
 applyField({dataset:{ent:'book',id:'a',field:'status'},type:'select-one',value:'lendo'},true);
 applyField({dataset:{ent:'book',id:'a',field:'page'},type:'number',value:'11'},true)`);
 assert.equal(pv('D.lib.books[0].end'),'');
 ctx.__NOW+=86400000;
 pv("editBookPages(today(),'a',89)");
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),11);
 assert.equal(pv("readingYear(D.lib.books,'2027').pages"),89);
 assert.equal(pv('D.lib.books[0].end'),'2027-01-01');
});
test('metas e resumo anual aplicam a mesma regra sem apagar releituras',()=>{
 const {pv}=loadApp();
 pv(`hydrate({lib:{books:['2026-01-01','2026-01-01','2026-02-01'].map((end,i)=>({id:'b'+i,title:'Exemplo',author:'Autor',pages:96,status:'lido',end}))}})`);
 assert.equal(pv("metricValue('books','2026-01-01','2026-12-31')"),2);
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),192);
 assert.deepEqual(plain(pv("readingYear(D.lib.books,'2026').completed.map(b=>b.id)")),['b0','b2']);
 const shelf=pv('VIEWS.leituras()');
 assert.equal((shelf.match(/class="item year-cover"/g)||[]).length,2);
 assert.match(shelf,/Seu ano de leitura/);
 assert.doesNotMatch(shelf,/Revisar acervo/);
 assert.equal(pv('D.lib.books.length'),3);
});
test('cadastro de livro, filme e curso só entra na lista ao salvar',()=>{
 const {pv}=loadApp();pv('hydrate({})');
 for(const ent of ['book','media','course']){
  pv(`ACT['add-${ent}']();ui.newItem.data.title='Exemplo'`);
  assert.equal(pv(`ENT.${ent}.list().length`),0);
  pv('discardItem()');assert.equal(pv(`ENT.${ent}.list().length`),0);
  pv(`ACT['add-${ent}']();ui.newItem.data.title='Exemplo';saveItem()`);
  assert.equal(pv(`ENT.${ent}.list().length`),1);
 }
});
test('sugestão de mangá atualiza o título, o autor, a edição e a capa no rascunho',async()=>{
 const {pv,ctx}=loadApp();ctx.Blob=Blob;
 pv(`hydrate({});ACT['add-book']();ui.newItem.data.title='Ber';
 store.desktop={suggestTitles:async()=>({items:[]}),fetchCover:async()=>({bytes:new Uint8Array(),type:'image/png'}),bookDetails:async()=>({pages:230})};
 store.assets={upload:async()=>({id:'livro.jpg'})};resizeImage=async b=>b;
 ui.msug={ent:'book',id:ui.newItem.id,items:[{title:'Berserk 3',author:'Kentaro Miura',thumbUrl:'capa',appleId:'123'}]}`);
 assert.match(pv('bookModal(ui.newItem.id)'),/aria-controls="msug"/);
 await pv('msugPick(0)');await settle();
 assert.deepEqual(plain(pv('[ui.newItem.data.title,ui.newItem.data.author,ui.newItem.data.pages,ui.newItem.data.asset]')),['Berserk 3','Kentaro Miura',230,'livro.jpg']);
 pv('saveItem()');assert.equal(pv('D.lib.books[0].pages'),230);
});
test('sem data fica fora do ano e busca percorre toda a fila paginada',()=>{
 const {pv}=loadApp();pv(`hydrate({lib:{books:[{id:'b',status:'lido',pages:80,title:'Sem conclusão'}],media:[{id:'m',kind:'filme',status:'visto',title:'Sem data de exibição'},...Array.from({length:1000},(_,i)=>({id:'x'+i,kind:'filme',title:'Filme '+i,status:'quero'}))]}});ui.bookStatus='lido';ui.mediaStatus='visto'`);
 assert.doesNotMatch(pv("VIEWS.leituras()"),/Sem conclusão/);
 assert.doesNotMatch(pv("VIEWS['filmes-series']()"),/Sem data de exibição/);
 pv("ui.bookStatus=ui.mediaStatus='sem-data'");
 assert.match(pv("VIEWS.leituras()"),/Sem conclusão/);
 assert.match(pv("VIEWS['filmes-series']()"),/Sem data de exibição/);
 pv("ui.mediaStatus='quero'");
 assert.equal((pv("VIEWS['filmes-series']()").match(/data-act="open-media"/g)||[]).length,36);
 pv("ui.mediaSearch='Filme 999'");assert.match(pv("VIEWS['filmes-series']()"),/data-id="x999"/);
});
test('calendário usa horário local e lembrete da consulta, sem criar campos com quebras do título',()=>{
 const {pv}=loadApp();
 const text=pv(`careCalendar({id:'c',text:'Consulta, teste\\nRetorno',due:'2026-04-01',time:'14:30',advance:'60'})`);
 assert.match(text,/DTSTART:20260401T143000\r\n/);
 assert.match(text,/TRIGGER:-PT60M/);assert.match(text,/Consulta\\, teste\\nRetorno/);
});
test('prévia da restauração lista o que está ausente no backup sem alterar o acervo',()=>{
 const {pv}=loadApp();pv("hydrate({})");
 assert.match(pv("backupComparison({data:{docs:{lib:{books:[{asset:'a.jpg'}]}}}})"),/1 anexo ausente/);
 assert.equal(pv('D.lib.books.length'),0);
});

test('prévia do backup permite foco no título e mantém arquivos antigos sem data legíveis',()=>{
 const {pv}=loadApp();pv('hydrate({})');backup(pv);
 const preview=pv('backupModal');
 assert.match(preview(),/<h2 tabindex="-1">Conteúdo do backup<\/h2>/);
 assert.match(preview(),/b\.zip/);
 for(const date of [undefined,null,'sem data']){
  pv('ui.bk').data.exportedAt=date;
  assert.doesNotMatch(preview(),/Invalid Date|Gerado em/);
 }
 pv('ui.bk').data.exportedAt='2026-12-22T12:00:00Z';
 assert.match(preview(),/Gerado em 22\/12\/2026/);
});

test('comparação de backup identifica as colunas e a categoria de cada valor',()=>{
 const {pv}=loadApp();pv('hydrate({})');
 const html=pv("backupComparison({data:{docs:{lib:{books:[{},{}]}}}})");
 assert.match(html,/<table aria-label="[^"]+">/);
 assert.deepEqual([...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m=>m[1]),['Registros','Atuais','Backup']);
 assert.equal((html.match(/<th scope="row">/g)||[]).length,11);
 assert.match(html,/<th scope="row">Livros<\/th>\s*<td>[^]*?<\/span>0<\/td>\s*<td>[^]*?<\/span><strong>2<\/strong><\/td>/);
});

test('comparação mostra a data mais recente de cada origem em português e trata histórico vazio',()=>{
 const {pv}=loadApp();
 pv("hydrate({'log-2026':{days:{'2026-02-03':{},'2026-01-15':{}}}})");
 const compare=pv('backupComparison');
 const html=compare({data:{docs:{'log-2025':{days:{'2025-12-31':{}}}}}});
 assert.match(html,/Último dia[\s\S]*03\/02\/2026[\s\S]*31\/12\/2025/);
 assert.match(compare({data:{docs:{}}}),/Último dia[\s\S]*<strong>—<\/strong>/);
});

test('restauração pede foco na mensagem e cancelar conserva a prévia e os dados',async()=>{
 const {pv,ctx}=loadApp();pv('hydrate({})');backup(pv);
 const before=plain(pv('D')),preview=pv('ui.bk');
 let options;
 ctx.confirmBackup=async opts=>{options=opts;return false};
 pv('ask=confirmBackup');
 await pv('doRestore()');
 assert.equal(options.focusTitle,true);
 assert.equal(pv('ui.bk'),preview);
 assert.deepEqual(plain(pv('D')),before);
});

test('ajustes retroativos de páginas aplicam o total sem perguntar nem mostrar avisos',async()=>{
 const {pv,toasts}=loadApp('2026-12-28T12:00:00');
 pv("hydrate({lib:{current:'a',books:[{id:'a',title:'Berserk',start:'2026-12-20',status:'lendo',page:50,pages:240}]}});ui.date='2026-12-26';ask=()=>{throw Error('confirmação inesperada')}");
 await pv("editDayTotal(ui.date,2)");
 await pv("ACT['num-step']({dataset:{h:'paginas',date:ui.date,d:'1'}})");
 assert.deepEqual(plain(pv('[pageAllocation(ui.date).total,currentBook().page]')),[3,53]);
 await pv("editDayTotal(ui.date,43)");
 await pv("ACT['num-step']({dataset:{h:'paginas',date:ui.date,d:'-1'}})");
 assert.deepEqual(plain(pv('[pageAllocation(ui.date).total,currentBook().page]')),[42,92]);
 pv("editBookPages(ui.date,'a',50);hydrate(JSON.parse(JSON.stringify(D)))");
 assert.deepEqual(plain(pv('[pageAllocation(ui.date).total,currentBook().page]')),[50,100]);
 await pv("editDayTotal('2026-12-19',7)");
 assert.equal(pv('currentBook().page'),100);
 assert.equal(pv("dayGet('2026-12-19').h.paginas"),7);
 assert.equal(toasts.length,0);
});

test('a soma do detalhamento financeiro confere com o livre do mês',()=>{
 const {pv}=loadApp();
 pv(`hydrate({fin:{balance:500,incomes:[{id:'sal',name:'Renda',amount:200}],bills:[{id:'b',name:'Aluguel',amount:150}],invest:[{id:'i',name:'Reserva',monthly:30}]}})`);
 assert.equal(pv('finCalc(curM()).livre'),520);
 const html=pv('moneyBreakdown(curM(),finCalc(curM()))');
 for(const text of ['520,00','Saldo atual','Renda','Aluguel','Reserva'])assert.ok(html.includes(text),text);
});

test('ao trocar o livro antigo sem identificação dos créditos, as páginas ficam no primeiro livro',()=>{
 const {pv}=loadApp();
 pv(`hydrate({lib:{current:'a',books:[{id:'a',status:'lendo',page:70,pages:100},{id:'b',status:'lendo',page:0,pages:100}]},
 'log-2026':{days:{'2026-03-15':{h:{paginas:20}}}}});ACT['set-current']({dataset:{id:'b'}})`);
 assert.equal(pv('pageAllocation().own'),0);
 pv("editBookPages(today(),'b',4)");
 assert.deepEqual(plain(pv('pageAllocation().credits')),[{book:'a',n:20},{book:'b',n:4}]);
});

test('zerar pelo hábito reabre o livro sem confirmação',async()=>{
 const {pv}=loadApp();
 pv(`hydrate({lib:{books:[{id:'a',status:'lendo',page:0,pages:100}]}});setHabitVal(today(),'paginas',100);ask=()=>{throw Error('confirmação inesperada')}`);
 await pv("ACT['num-toggle']({dataset:{h:'paginas',date:today()}})");
 assert.equal(pv('D.lib.books[0].status'),'lendo');
 assert.equal(pv('pageAllocation().total'),0);
});

test('a releitura cria outra ficha e conserva a conclusão anterior',()=>{
 const {pv}=loadApp();
 pv(`hydrate({lib:{books:[{id:'a',title:'Obra',status:'lido',end:'2026-01-31',page:96,pages:96}]}});
 ACT.reread({dataset:{id:'a'}});saveItem()`);
 assert.equal(pv('D.lib.books[0].end'),'2026-01-31');
 assert.equal(pv('currentBook().page'),0);
 pv("editBookPages(today(),currentBook().id,96)");
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),192);
});

test('Trabalho mantém tarefas sem data, filtros e entregas no calendário e conserva os dados legados',()=>{
 const {pv}=loadApp();
 pv(`hydrate({});ui.workDay='2028-02-29';
 D.core.projects=[{id:'p',name:'Projeto A',client:'Contato antigo',status:'andamento',deadline:ui.workDay}];
 D.core.steps=[{id:'t',pillar:'trabalho',text:'Reunião',due:ui.workDay,project:'p'},
 {id:'s',pillar:'trabalho',text:'Planejamento sem prazo'},
 {id:'f',pillar:'trabalho',text:'Financeiro',due:'2028-03-01'}]`);
 const html=pv('workCalendar()');
 assert.match(html,/Reunião/);assert.match(html,/Entrega de Projeto A/);assert.match(html,/Planejamento sem prazo/);
 assert.doesNotMatch(html,/Financeiro|Contato antigo/);
 assert.equal((html.match(/data-act="work-date" data-date="2028-02/g)||[]).length,29);
 pv("ui.wf={t:'p',v:'p'}");
 assert.doesNotMatch(pv("workCalendar()"),/Planejamento sem prazo/);
 pv("ACT['work-new']({dataset:{date:ui.workDay}})");
 assert.equal(pv("ui.draft.project"),'p');assert.equal(pv('ui.draft.due'),'2028-02-29');
 pv("ui.draft.text='Primeira entrega';ACT['save-task']();ui.wf=null;ACT['work-month']({dataset:{d:'1'}})");
 assert.equal(pv('ui.workDay'),'2028-03-01');assert.match(pv('workCalendar()'),/Financeiro/);
 assert.equal(pv("D.core.steps.at(-1).due"),'2028-02-29');
 pv(`ACT['edit-project']({dataset:{id:'p'}});ui.draft.name='Projeto B';ACT['save-project']()`);
 assert.equal(pv("proj('p').client"),'Contato antigo');
 assert.doesNotMatch(pv('VIEWS.trabalho()'),/Projetos e clientes|Próximos dias|Novo número/);
});
test('Watchlist preserva séries em andamento e permite voltar pela situação',()=>{
 const {pv}=loadApp();
 pv("hydrate({lib:{media:[{id:'s',kind:'serie',title:'Série',status:'vendo',episode:3}]}})");
 assert.equal(pv('D.lib.media[0].status'),'quero');
 assert.equal(pv('D.lib.media[0].episode'),3);
 pv("ACT['media-done']({dataset:{id:'s'}})");
 assert.equal(pv('D.lib.media[0].status'),'visto');
 assert.equal(pv('D.lib.media[0].date'),pv('today()'));
 assert.doesNotMatch(pv("VIEWS['filmes-series']()"),/Vendo agora|Reabrir|Registrar episódio/);
 pv("applyField({dataset:{ent:'media',id:'s',field:'status'},value:'quero'},true)");
 assert.equal(pv('D.lib.media[0].date'),undefined);
});
test('Mês respeita fevereiro bissexto e mantém revisões anteriores',()=>{
 const {pv}=loadApp();
 const html=pv("hydrate({});ui.year=2024;ui.monthView='2024-02';D.core.reviews['2024-02-05']={good:'Revisão antiga'};VIEWS.semana()");
 assert.match(html,/2024-02-29/);
 assert.doesNotMatch(html,/2024-02-30/);
 assert.match(html,/Revisão antiga/);
});
test('Avaliações passadas ficam disponíveis no calendário e saem da agenda ativa',()=>{
 const {pv}=loadApp();
 pv("hydrate({});ui.examDay=addDays(today(),-1);D.edu.exams=[{id:'x',date:ui.examDay,kind:'prova',title:'Prova antiga'}]");
 assert.doesNotMatch(pv("agendaCard()"),/Prova antiga/);
 assert.match(pv("datedAgenda('exam')"),/Prova antiga/);
});
test('Hoje mantém a saudação e diferencia a data atual do dia selecionado',()=>{
 const {pv}=loadApp();
 pv("hydrate({});ui.date=addDays(today(),-1)");
 const html=pv("VIEWS['visao-geral']()");
 assert.ok(html.includes(pv('greetingTitle()'))&&html.includes(pv('dayTitle(today())'))&&html.includes(pv('dayTitle(ui.date)')));
 assert.match(html,/Registros de/);assert.match(html,/Voltar para hoje/);
 pv("ACT.day({dataset:{d:'0'}})");
 assert.equal(pv('ui.date'),pv('today()'));assert.doesNotMatch(pv("VIEWS['visao-geral']()"),/Voltar para hoje/);
});

test('Sono em Saúde calcula a média de 30 dias com noites completas e atribui a noite ao despertar',()=>{
 const {pv}=loadApp('2027-01-02T12:00:00');
 pv(`hydrate({'log-2026':{days:{
  '2026-12-03':{sleepStart:'20:00',sleepEnd:'08:00'},
  '2026-12-04':{sleepStart:'22:00',sleepEnd:'06:00'},
  '2026-12-29':{sleepStart:'07:00',sleepEnd:'07:00'},
  '2026-12-30':{sleepStart:'14:00',sleepEnd:'07:00'},
  '2026-12-31':{sleepStart:'23:00',sleepEnd:'04:30'}}},
 'log-2027':{days:{'2027-01-01':{sleepStart:'23:30'},'2027-01-02':{sleepStart:'23:30',sleepEnd:'06:30'}}}})`);
 const html=pv('healthSleep(refDay())');
 assert.equal((html.match(/data-act="health-night"/g)||[]).length,7);
 const bars=html.match(/<button [^>]*data-act="health-night"[^>]*>/g);
 for(const bar of bars){
  assert.doesNotMatch(bar,/aria-label=/);
  assert.match(bar,/aria-description="[^"]+, (sem registro completo|na meta|abaixo do mínimo|abaixo da meta)"/);
 }
 assert.match(html,/<b>6h50<\/b><span>Média por noite/);
 assert.match(html,/<b>2 de 3<\/b><span>Noites na meta/);
 assert.match(html,/<b>1<\/b><span>Abaixo do mínimo/);
 pv("ACT['health-week']({dataset:{d:'-1'}})");
 assert.equal(pv('sleepDate()'),'2026-12-26');
 pv("ACT['health-today']();ACT['health-day']({dataset:{d:'1'}})");
 assert.equal(pv('sleepDate()'),'2027-01-02');
});
test('Sono diferencia a noite vazia, a edição local e a confirmação da gravação',()=>{
 const {pv}=loadApp();
 pv('hydrate({})');
 const state=st=>pv(`nightSaveState(today(),'${st}').kind`);
 assert.equal(state('saved'),'empty');
 pv("Object.assign(dayMut(today()),{sleepStart:'22:00',sleepEnd:'06:00'})");
 assert.equal(state('saving'),'saving');
 assert.equal(state('error'),'error');
 assert.equal(state('saved'),'saved');
 pv("ui.sleepDrafts.set(today(),{base:sleepTimes(today()),sleepStart:'23:00',sleepEnd:'06:00'})");
 assert.equal(state('saved'),'draft');
 assert.equal(state('saving'),'draft');
 assert.equal(pv('sleepTimes(today()).sleepStart'),'22:00');
 pv('ui.sleepDrafts.delete(today())');
 assert.equal(state('saved'),'saved');
});
test('Sono em Saúde protege o dia selecionado e preserva os demais registros ao limpar ou desfazer',()=>{
 const {pv,ctx}=loadApp();
 pv(`hydrate({'log-2026':{days:{'2026-03-14':{h:{treino:1},note:'Lembrete'}}}});
  chooseSleepDate('2026-03-14');
  globalThis.form={dataset:{date:sleepDate(),start:'',end:''},elements:{sleepStart:{value:'23:15'},sleepEnd:{value:'06:25'}}};
  saveNight(form);`);
 assert.equal(pv("hm(sleepH(dayGet('2026-03-14')))"),'7h10');
 assert.equal(pv('dayGet(today())'),undefined);
 pv(`form.dataset.start='23:15';form.dataset.end='06:25';toast=(msg,undo)=>{globalThis.undo=undo};clearNight(form)`);
 assert.equal(pv("dayGet(sleepDate()).sleepStart"),undefined);
 assert.equal(pv("dayGet(sleepDate()).note"),'Lembrete');
 assert.equal(pv('dayGet(sleepDate()).h.treino'),1);
 ctx.undo();
 assert.equal(pv('dayGet(sleepDate()).sleepEnd'),'06:25');
 pv(`clearNight(form);dayMut(sleepDate()).sleepEnd='08:00';undo()`);
 assert.equal(pv('dayGet(sleepDate()).sleepEnd'),'08:00');
});
test('Sono rejeita intervalos inválidos e não sobrescreve uma edição concorrente do celular',async()=>{
 const {pv}=loadApp();
 pv(`hydrate({});globalThis.form={dataset:{date:today(),start:'',end:''},elements:{sleepStart:{value:'22:00'},sleepEnd:{value:'',setAttribute(k,v){this[k]=v}}},querySelector(){return {focus(){},scrollIntoView(){}}}}`);
 for(const end of ['','22:00','14:01','25:00','06:75']){
  pv(`form.elements.sleepEnd.value='${end}';saveNight(form)`);
  assert.equal(pv("form.elements.sleepEnd['aria-describedby']"),'night-summary');
  assert.equal(pv('dayGet(today())?.sleepEnd'),undefined);
 }
 desktop(pv);
 const out=await pv(`__pvMobileToday({kind:'sleep',date:today(),start:'22:00',end:'05:30',expectedStart:'',expectedEnd:''})`);
 assert.equal(out.state.sleep.minutes,450);
 pv("form.elements.sleepEnd.value='06:10';saveNight(form)");
 assert.equal(pv('dayGet(today()).sleepEnd'),'05:30');
 assert.match(pv("VIEWS['visao-geral']()"),/7h30/);
});

test('Mês só contabiliza dias com conteúdo, inclusive ao desfazer o último hábito',()=>{
 const {pv}=loadApp();
 pv("hydrate({});ui.year=2024;ui.monthView='2024-02'");
 const count=()=>pv("yearWall()").match(/data-m="2024-02"[^>]*><b>[^<]+<\/b><small>(\d+)\/29/)[1];
 assert.equal(count(),'0');
 pv("setHabitVal('2024-02-29','treino',1)");
 assert.equal(count(),'1');
 pv("setHabitVal('2024-02-29','treino',0)");
 assert.equal(count(),'0');
 assert.match(pv("yearWall()"),/data-date="2024-02-29" aria-label="[^"]*sem registro"/);
 pv("dayMut('2024-02-29').note='Leitura em dia';dayMut('2024-02-28').h.antigo=3");
 assert.equal(count(),'2');
 pv("dayMut('2024-02-29').mood=4;ui.wall='sleep'");
 assert.equal(count(),'2');
});
test('Mês ignora campos vazios e sono incompleto sem perder os registros válidos',()=>{
 const {pv}=loadApp();pv('hydrate({})');
 const count=pv('dayRecordCount');
 assert.equal(count({note:'  ',h:{a:false,b:0},moods:[],sleepEnd:'07:00'}),0);
 assert.equal(count({note:'ok',h:{a:true,b:2},mood:3,moods:[{v:3}],sleepStart:'23:00',sleepEnd:'07:00'}),5);
});

test('Watchlist vazia distingue vistos, filtros e cadastro vazio',()=>{
 const {pv}=loadApp();
 const view=()=>pv("VIEWS['filmes-series']()");
 pv("hydrate({})");
 assert.match(view(),/Você ainda não cadastrou filmes ou séries/);
 pv("D.lib.media=[{id:'f',title:'Filme de teste',kind:'filme',status:'quero'}];ui.mediaStatus='visto'");
 assert.match(view(),/Nenhum título marcado como visto em /);
 pv("ui.mediaStatus='quero';ACT['media-done']({dataset:{id:'f'}})");
 assert.match(view(),/Sua Watchlist está vazia\.[\s\S]*Ver vistos</);
 pv("ACT['media-history']({dataset:{v:'visto'}})");
 assert.match(view(),/Vistos em [0-9]+ \(1\)[\s\S]*Filme de teste/);
 pv("ui.mediaSearch='outra coisa'");
 assert.match(view(),/Nenhum título corresponde aos filtros atuais\.[\s\S]*Limpar filtros/);
 pv("ACT['media-clear']();delete D.lib.media[0].date;ui.mediaStatus='quero'");
 assert.match(view(),/Ver vistos sem data/);
 pv("ACT['media-history']({dataset:{v:'sem-data'}})");
 assert.match(view(),/Vistos sem data \(1\)/);
});


test('Hoje conclui o livro e desfaz sem duplicar os créditos de outra obra',async()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',title:'Teste',status:'lendo',pages:240,page:140},{id:'b',title:'Outro',status:'lendo',pages:90,page:3}]}});
 ask=toast=()=>{throw Error('aviso inesperado')};globalThis.undoBook=()=>ACT['undo-completion']()`);
 const finish="ACT['complete-book']({dataset:{id:'a',date:today()}})";
 assert.match(pv("VIEWS['visao-geral']()"),/Concluir livro/);
 await pv(finish);await pv(finish);
 assert.deepEqual(plain(pv("[D.lib.books[0].status,D.lib.books[0].page,dayGet(today()).h.paginas,currentBook().id,metricValue('books',today(),today())]")),['lido',240,100,'b',1]);
 pv("undoBook()");
 assert.deepEqual(plain(pv("[currentBook().page,dayGet(today()).h.paginas||0]")),[140,0]);
 await pv(finish);
 pv("editBookPages(today(),'b',10);hydrate(JSON.parse(JSON.stringify(D)))");
 assert.equal(pv('dayGet(today()).h.paginas'),110);
 assert.equal(pv("pageAllocation().own"),10);
});

test('Hoje mantém o foco no cartão de leitura ao concluir e desfazer',async()=>{
 const {pv,ctx}=loadApp('2026-12-28T12:00:00');
 pv("hydrate({lib:{current:'a',books:[{id:'a',status:'lendo',pages:240,page:140},{id:'b',status:'lendo',pages:100,page:1}]}});ask=toast=()=>{throw Error('aviso inesperado')};globalThis.undoBook=()=>ACT['undo-completion']()");
 const focused=[];
 ctx.document.querySelector=selector=>selector.startsWith('#main .hoje-pick-reading ')?{
  focus(){focused.push(selector)},getBoundingClientRect(){return {top:100,bottom:140}}
 }:null;
 const finish="ACT['complete-book']({dataset:{id:'a',date:today()}})";
 await pv(finish);
 pv('undoBook();D.lib.books.pop()');
 await pv(finish);
 pv("ui.date='2026-12-27';undoBook()");
 assert.deepEqual(focused,['#main .hoje-pick-reading .book-open','#main .hoje-pick-reading [data-act="complete-book"]','#main .hoje-pick-reading a[href="#leituras"]']);
});

test('Conclusão retroativa permite aproveitar as 43 páginas soltas, sem confirmação',async()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',title:'Teste',status:'lendo',pages:240,page:140}]},'log-2026':{days:{'2026-12-27':{h:{paginas:43}}}}});ui.date='2026-12-27'`);
 await pv("ACT['complete-book']({dataset:{id:'a',date:ui.date}})");
 assert.deepEqual(plain(pv("[D.lib.books[0].end,dayGet(ui.date).h.paginas,dayGet(ui.date).pa.n]")),['2026-12-27',100,100]);
 assert.ok(!pv('dayGet(today())?.h?.paginas'));
});

test('Corrigir o total de ontem atualiza o crédito e não ressuscita o livro anterior',async()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',title:'Teste',status:'lendo',pages:240,page:140},{id:'b',title:'Outro',status:'lendo',pages:100,page:0}]}});ui.date='2026-12-27'`);
 await pv("editDayTotal(ui.date,43)");
 assert.equal(pv("currentBook().page"),183);
 await pv("editDayTotal(ui.date,0)");
 pv("D.lib.current='b'");
 await pv("editDayTotal(ui.date,10)");
 assert.deepEqual(plain(pv("[D.lib.books[0].page,currentBook().page,dayGet(ui.date).pa.book]")),[140,10,'b']);
});

test('Recomendação alterna, registra uma vez, esgota a fila e exclui séries',()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{media:['a','b','c'].map(id=>({id,title:id,kind:id==='c'?'serie':'filme',status:'quero'}))}});Math.random=()=>0;todayMovie('2026-12-27');todayMovie(today())`);
 assert.equal(pv('ui.todayMovie.id'),'b');
 pv("ACT['today-watched']({dataset:{id:'b'}});todayMovie(today())");
 assert.equal(pv('ui.todayMovie.id'),'a');
 pv("ACT['today-watched']({dataset:{id:'a'}})");
 assert.match(pv("todayMovie(today())"),/Nenhum filme/);
 assert.equal(pv("metricValue('media',today(),today())"),2);
});

test('Metas respeitam o prazo, a data de conclusão e o pilar do hábito',()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv(`hydrate({lib:{media:[{id:'a',status:'visto',date:'2026-03-20'}]},edu:{courses:[{id:'a',status:'concluido',doneDate:'2026-03-20'}]},'tx-2026':{items:[{id:'1',date:'2026-03-01',amount:-100,cat:'Lazer'},{id:'2',date:'2026-03-12',amount:-30,cat:'Lazer'}]}});D.core.habits.push({id:'fin-h',type:'check',name:'FinanceiroTeste',pillar:'financas'})`);
 assert.deepEqual(plain(pv("['courses','media','fin:spent','fin:cat:Lazer'].map(k=>metricValue(k,'2026-03-10','2026-03-25'))")),[0,0,30,30]);
 assert.doesNotMatch(pv("VIEWS['visao-geral']()"),/FinanceiroTeste/);
 assert.ok(!pv("mobileTodayState(today()).habits.some(h=>h.id==='fin-h')"));
});

test('Editar e excluir pagamento concilia saldo e situação da fatura',async()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv(`hydrate({fin:{balance:1000,cards:[{id:'c',name:'Cartão',dueDay:5}]}});ui.draft={_k:'tx',_new:true,amount:'100',sign:'-',date:today(),cat:'Pagamento de fatura',payCard:'c',payInv:'2026-03'};finSave()`);
 assert.equal(pv('D.fin.balance'),900);
 pv("finDraft('tx',allTx()[0],false);ui.draft.amount='200';finSave();finDraft('tx',allTx()[0],false)");
 assert.equal(pv('D.fin.balance'),800);
 assert.equal(pv("D.fin.cards[0].paid['2026-03']"),'x');
 await pv("ACT['fin-del']()");
 assert.equal(pv('D.fin.balance'),1000);
 assert.ok(!pv("D.fin.cards[0].paid['2026-03']"));
});

test('Tempo detalhado define o mínimo, sem arredondar minutos a cada lançamento',()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv(`hydrate({edu:{sessions:[{id:'a',date:today(),min:60}]}});ui.draft={date:today(),dur:'20'};ACT['save-session']();setHabitVal(today(),'estudo',30);
 for(let n=0;n<10;n++){ui.draft={mode:'manual',date:today(),dur:'1'};ACT['save-entry']()}`);
 assert.equal(pv("dayGet(today()).h.estudo"),80);
 assert.equal(pv("dayMin(today())"),80);
 assert.equal(pv("dayHours(today())*60"),10);
 assert.equal(pv("hval(workH(),today())*60"),10);
});

test('Consulta não oculta aviso urgente e paletas antigas voltam a Menta sem mudar o modo',()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv(`hydrate({});D.core.steps=[1,2,3,4].map(id=>({id,due:today(),pillar:'saude',text:'Consulta'}))`);
 assert.equal(pv("todayNotices([{lv:'crit',p:'estudos',txt:'Prova'}])[0].txt"),'Prova');
 for(const id of ['menta','bosque','mare','ocaso']){
  pv("hydrate({core:{settings:{palette:'"+id+"',theme:'dark'}}})");
  assert.equal(pv("mobileTodayState(today()).palette"),'menta');
  assert.equal(pv("mobileTodayState(today()).theme"),'dark');
  assert.doesNotMatch(pv("VIEWS.ajustes()"),/set-palette/);
 }
});

test('Pagamentos, rendas e recebimentos editados não distorcem o saldo ao desmarcar',()=>{
 for(const [kind,action,list,sign] of [['bill','fin-pay','bills',-1],['income','fin-inc','incomes',1],['recv','fin-recv','recv',1]]){
  const {pv}=loadApp('2026-03-15T12:00:00');
  pv(`hydrate({fin:{balance:1000,${list}:[{id:'t',name:'Teste',amount:100,day:15,freq:'mensal',since:'2026-03'}]}});ui.finMonth=curM()`);
  const change="ACT['"+action+"']({dataset:{src:'bill',id:'t'}})";
  pv(change);
  assert.equal(pv('D.fin.balance'),1000+100*sign,kind);
  pv("finDraft('"+kind+"',D.fin."+list+"[0],false);ui.draft.amount='200';finSave()");
  assert.equal(pv('D.fin.balance'),1000+200*sign,kind);
  pv(change);
  assert.equal(pv('D.fin.balance'),1000,kind);
 }
});

test('Leitura não pode terminar antes da data inicial',async()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv("hydrate({lib:{current:'a',books:[{id:'a',title:'Teste',status:'lendo',start:today(),pages:240,page:140}]}});ui.date='2026-12-27'");
 await pv("ACT['complete-book']({dataset:{id:'a',date:ui.date}})");
 await pv('editDayTotal(ui.date,100)');
 assert.equal(pv('currentBook().page'),140);
 assert.equal(pv('dayGet(ui.date).h.paginas'),100);
 assert.equal(pv('dayGet(ui.date).pa'),null);
});

test('Excluir item anterior à conferência manual preserva o saldo informado',async()=>{
 for(const [kind,action,list] of [['bill','fin-pay','bills'],['income','fin-inc','incomes'],['recv','fin-recv','recv']]){
  const {pv}=loadApp('2026-03-15T12:00:00');
  pv(`hydrate({fin:{balance:1000,${list}:[{id:'t',name:'Teste',amount:100,day:15,freq:'mensal',since:'2026-03'}]}});ui.finMonth=curM();ACT['${action}']({dataset:{src:'bill',id:'t'}});D.fin.balance=500;D.fin.balanceEpoch=uid();finDraft('${kind}',D.fin.${list}[0],false)`);
  await pv("ACT['fin-del']()");
  assert.equal(pv('D.fin.balance'),500,kind);
 }
});

test('Ajustar uma compra de fatura paga e desmarcar a fatura restaura o saldo',()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv(`hydrate({fin:{balance:1000,cards:[{id:'c',name:'Teste',dueDay:25,closeDay:18}]},'tx-2026':{items:[{id:'t',manual:true,card:'c',date:today(),amount:-100,inv:'2026-03',cat:'Lazer'}]}});ui.finMonth=curM()`);
 const toggle="ACT['fin-pay']({dataset:{id:'c',src:'card'}})";
 pv(toggle);
 assert.equal(pv('D.fin.balance'),900);
 pv("finDraft('tx',allTx()[0],false);ui.draft.amount='200';finSave()");
 assert.equal(pv('D.fin.balance'),800);
 pv(toggle);
 assert.equal(pv('D.fin.balance'),1000);
});

test('um passo para trás no livro atual corrige hábito e livro sem mensagem',async()=>{
 const {pv,toasts}=loadApp('2026-03-15T12:00:00');
 pv("hydrate({lib:{current:'a',books:[{id:'a',title:'Livro',status:'lendo',page:50,pages:100}]}});editBookPages(today(),'a',5)");
 await pv("ACT['num-step']({dataset:{h:'paginas',date:today(),reading:'a',d:'-1'}})");
 await pv("ACT['num-step']({dataset:{h:'paginas',date:today(),d:'-1'}})");
 assert.deepEqual(plain(pv('[currentBook().page,pageAllocation().total]')),[53,3]);
 assert.equal(toasts.length,0);
});

test('Gráficos de horas acomodam os rótulos e recuperam a margem ao ampliar a janela',()=>{
 const {pv}=loadApp();
 const views=pv(`
  (()=>{
   let view='0 0 560 120';
   const box={x:-22.5,y:-7.5,height:28};
   const svg={dataset:{plotSize:'560 120'},getAttribute:()=>view,setAttribute:(_,v)=>{view=v},
    querySelectorAll:()=>[box,{x:70,y:114,height:20}].map(b=>({getBBox:()=>b}))};
   fitColumnLabels(svg);
   const narrow=view;
   fitColumnLabels(svg);
   const repeat=view;
   Object.assign(box,{x:12,y:8});
   fitColumnLabels(svg);
   return [narrow,repeat,view]
  })()
 `);
 assert.deepEqual(plain(views),['-27 -12 587 150','-27 -12 587 150','0 0 560 138']);
});

test('Estudos e Trabalho preservam o foco e oferecem Manter ao excluir registros',async()=>{
 for(const kind of ['session','entry']){
  const {pv,ctx}=loadApp('2026-12-28T12:00:00');
  pv("hydrate({edu:{sessions:[{id:'a',date:today(),min:60}]},work:{entries:[{id:'a',date:today(),min:60}]}});ask=async options=>{globalThis.dialog=options;return globalThis.confirmRemoval}");
  const button={dataset:{act:'del-'+kind,id:'a'}};
  ctx.button=button;
  const call="ACT[button.dataset.act](button)";
  const count=kind==='session'?'D.edu.sessions.length':'D.work.entries.length';
  await pv(call);
  assert.equal(pv('dialog.focusCancel'),true);
  assert.equal(pv(count),1);
  let focused=false;
  ctx.document.querySelectorAll=()=>ctx.rendered?[]:[button];
  pv('render=()=>{globalThis.rendered=true}');
  ctx.document.querySelector=s=>s.includes('add-'+kind)?{focus(){focused=true}}:null;
  ctx.confirmRemoval=true;
  await pv(call);
  assert.equal(pv(count),0);
  assert.ok(focused);
 }
});

test('Cronômetros mantêm o foco após iniciar, pausar, retomar e descartar',async()=>{
 const {pv,ctx}=loadApp('2026-12-28T12:00:00');
 pv('hydrate({});ask=async o=>{globalThis.confirmOptions=o;return true}');
 const focus=[];
 ctx.document.querySelector=s=>s.startsWith('#main [data-act=')?{
  focus(){focus.push(s)},closest(){return null},scrollIntoView(){}
 }:null;
 for(const [area,prefix,first] of [['edu','timer-','stop'],['work','wtimer-','pause']]){
  const trigger=action=>pv("ACT['"+prefix+action+"']({dataset:{}})");
  const check=action=>assert.equal(focus.at(-1),'#main [data-act="'+prefix+action+'"]');
  await trigger('start');check(first);
  if(area==='work'){
   await trigger('pause');check('resume');
   await trigger('resume');check('pause');
  }
  await trigger('cancel');check('start');
  assert.equal(pv('confirmOptions.focusCancel'),true);
  assert.equal(pv('D.'+area+'.timer'),null);
 }
});

test('tema e cronômetro do trabalho sobrevivem à gravação e à reabertura pelo adaptador desktop',async()=>{
 const {pv,ctx}=loadApp('2026-12-28T08:00:00');
 pv('hydrate({})');
 const disk={};
 desktop(pv,{writeDoc:(key,doc)=>{disk[key]=plain(doc);return {ok:true}}});
 pv("ACT['set-theme']({dataset:{t:'dark'}})");
 pv("ACT['wtimer-start']({dataset:{}})");
 ctx.__NOW+=45*60000;
 pv("ACT['wtimer-pause']()");
 ctx.__NOW+=30*60000;
 assert.deepEqual(plain(await ctx.__pvFlush()),{ok:true});
 assert.equal(disk.core.settings.theme,'dark');
 assert.equal(disk.work.timer.paused,undefined);
 assert.equal(disk.work.timer.pauseAt,ctx.__NOW-30*60000);

 pv('store.desktop.readAll=async()=>({docs:'+JSON.stringify(disk)+',bad:[]})');
 await pv('loadDesktop()');
 assert.equal(pv('D.core.settings.theme'),'dark');
 assert.equal(pv('D.work.timer.pauseAt'),ctx.__NOW-30*60000);
 assert.equal(pv('wWorkMin(D.work.timer)'),45);
 assert.equal(pv('wPauseMin(D.work.timer)'),30);
 pv("ACT['wtimer-resume']()");
 ctx.__NOW+=15*60000;
 pv("ACT['wtimer-stop']()");
 assert.equal(pv("ui.draft.brk"),'30');
 assert.equal(pv("wWorkMin(D.work.timer)"),60);
});

test('cfg-toggle preserva a configuração e avisa quando setConfig rejeita',async()=>{
 const {pv,toasts}=loadApp();
 pv('hydrate({})');
 const previous={folder:'C:/Painel',reminder:{on:false,time:'21:00'},autostart:false,autostartSupported:true};
 pv('store.cfg='+JSON.stringify(previous));
 desktop(pv);
 pv("store.desktop.setConfig=async()=>{throw Error('disco indisponível')}");
 await pv("ACT['cfg-toggle']({dataset:{k:'reminder'}})");
 assert.deepEqual(plain(pv('store.cfg')),previous);
 assert.ok(toasts.length>0,'avisa que a alteração não foi salva');
 assert.match(toasts.at(-1),/salv|config|pasta/i);
});

test('horário do lembrete volta ao valor salvo e avisa quando setConfig rejeita',async()=>{
 const {pv,toasts,listeners}=loadApp();
 pv('hydrate({})');
 pv("store.cfg={folder:'C:/Painel',reminder:{on:true,time:'21:00'},autostart:false}");
 desktop(pv);
 pv("store.desktop.setConfig=async()=>{throw Error('disco indisponível')}");
 const input={dataset:{cfg:'time'},value:'20:30'};
 const change=listeners.get('change').at(-1);
 await change({target:input});
 assert.equal(input.value,'21:00');
 assert.equal(pv('store.cfg.reminder.time'),'21:00');
 assert.ok(toasts.length>0,'avisa que a alteração não foi salva');
 assert.match(toasts.at(-1),/salv|config|pasta/i);
});

test('cronômetro usa os minutos decorridos mesmo ao cruzar dois limites de minuto',()=>{
 const {pv,ctx}=loadApp('2026-03-16T09:00:40');
 pv("hydrate({});ACT['wtimer-start']({dataset:{}})");
 ctx.__NOW+=80000;
 pv("ACT['wtimer-stop']();ACT['save-entry']()");
 assert.equal(pv('D.work.entries[0].min'),1);
});
test('expediente de 25 horas não é gravado como uma hora',()=>{
 const {pv,ctx}=loadApp('2026-03-16T09:00:00');
 pv("hydrate({});ACT['wtimer-start']({dataset:{}})");
 ctx.__NOW+=25*3600000;
 pv("ACT['wtimer-stop']();ACT['save-entry']()");
 assert.equal(pv('D.work.entries.length'),0);
 assert.ok(pv('D.work.timer'));
});
test('backup distingue ano bissexto, data impossível e texto livre',()=>{
 const {pv}=loadApp();
 for(const date of ['2026-02-29','2026-04-31','2026-13-01']){
  for(const doc of [{core:{projects:[{deadline:date}]}},{edu:{courses:[{doneDate:date}]}},{work:{entries:[{date}]}},{'tx-2026':{items:[{date}]}},{lib:{books:[{end:date}]}},{edu:{sessions:[{date}]}}])
   assert.equal(pv('validBackupDocs')({core:{},...doc}),false);
 }
 assert.equal(pv('validBackupDocs')({core:{steps:[{text:'2026-02-31',due:'2024-02-29'}]}}),true);
});

test('Hoje e Leituras atualizam diário, plano, ano e celular sem nenhum aviso',()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',title:'Teste',status:'lendo',pages:240,page:115,start:'2026-12-01'}]},
 'log-2026':{days:{'2026-12-28':{h:{paginas:15},pa:{book:'a',n:15}}}}});
 ask=toast=()=>{throw Error('aviso inesperado')};ui.date='2026-12-26'`);
 const year=()=>pv("readingYear(D.lib.books,'2026').pages");
 assert.equal(year(),115);
 for(const n of [2,3,2,43]){
  pv("editDayTotal(ui.date,"+n+")");
  assert.equal(year(),115+n);
  assert.equal(pv("currentBook().page"),115+n);
  assert.equal(pv("hval(habit('paginas'),ui.date)"),n);
 }
 pv("hydrate(JSON.parse(JSON.stringify(D)))");
 assert.equal(year(),158);
 assert.equal(pv("readingPlan(currentBook()).left"),82);
 assert.equal(pv("mobileTodayState(today()).habits.find(h=>h.id==='paginas').value"),15);
 assert.match(pv("VIEWS.leituras()"),/158<\/b>/);
 pv("applyField({dataset:{ent:'book',id:'a',field:'page'},type:'number',value:'159'},true)");
 assert.equal(year(),159);
 assert.equal(pv("pageAllocation().total"),16);
 pv("editBookPages(today(),'a',97)");
 assert.equal(year(),240);
 assert.equal(pv("metricValue('books',today(),today())"),1);
 pv("editDayTotal(today(),96)");
 assert.equal(year(),239);
 assert.equal(pv("currentBook().page"),239);
});

test('atingir o mínimo do segundo livro não apaga páginas do primeiro',()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',status:'lendo',pages:10,page:0},
 {id:'b',status:'lendo',pages:20,page:0,deadline:'2026-12-31'}]}});
 setHabitVal(today(),'paginas',10)`);
 assert.equal(pv("habitDone(habit('paginas'),today())"),false);
 for(const n of [5,0]){
  pv("ACT['num-toggle']({dataset:{h:'paginas',date:today()}})");
  assert.equal(pv("pageAllocation().own"),n);
  assert.equal(pv("pageAllocation().total"),10+n);
  assert.equal(pv("readingYear(D.lib.books,'2026').pages"),10+n);
  assert.equal(pv("D.lib.books[0].status"),'lido');
 }
});

test('corrigir a página retroativa desconta só a obra editada e não duplica o ano',()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{current:'a',books:[{id:'a',status:'lendo',start:'2026-12-01',page:43,pages:240},{id:'b',status:'lendo',page:7,pages:70}]},
 'log-2026':{days:{'2026-12-27':{h:{paginas:50},pa:{credits:[{book:'a',n:43},{book:'b',n:7}]}}}}});
 ask=toast=()=>{throw Error('aviso inesperado')};
 applyField({dataset:{ent:'book',id:'a',field:'page'},type:'number',value:'42'},true)`);
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),49);
 assert.equal(pv("pageAllocation('2026-12-27',D.lib.books[1]).own"),7);
 pv("editBookPages(today(),'a',1);hydrate(JSON.parse(JSON.stringify(D)))");
 assert.deepEqual(plain(pv("[currentBook().page,pageAllocation('2026-12-27').total,readingYear(D.lib.books,'2026').pages]")),[43,49,50]);
});

test('o crédito implícito sobrevive à meia-noite sem capturar dias antigos ou páginas avulsas',()=>{
 const {pv,ctx}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{books:[{id:'a',status:'lendo',page:70,pages:100}]},'log-2026':{days:{
 '2026-12-28':{h:{paginas:20}},'2026-12-27':{h:{paginas:3}},'2026-12-26':{h:{paginas:2},pa:null}}}})`);
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),75);
 ctx.__NOW+=86400000;
 pv("hydrate(JSON.parse(JSON.stringify(D)))");
 assert.equal(pv("readingYear(D.lib.books,'2026').pages"),75);
 assert.deepEqual(plain(pv("['2026-12-26','2026-12-27','2026-12-28'].map(dt=>pageAllocation(dt).own)")),[0,0,20]);
});

test('saldo sem início permanece no ano de referência após reabrir em janeiro',()=>{
 const {pv,ctx}=loadApp('2026-12-31T12:00:00');
 pv("hydrate({lib:{books:[{id:'a',status:'lendo',page:115,pages:240}]}})");
 ctx.__NOW+=86400000;
 pv("hydrate(JSON.parse(JSON.stringify(D)));editDayTotal(today(),1)");
 assert.deepEqual(plain(pv("['2026','2027'].map(y=>readingYear(D.lib.books,y).pages)")),[115,1]);
 assert.ok(!pv('currentBook().start'));
});

test('antes do início, vincular move as páginas avulsas uma vez sem aviso',()=>{
 const {pv}=loadApp('2026-12-28T12:00:00');
 pv(`hydrate({lib:{books:[{id:'a',status:'lendo',start:'2026-12-28',page:115,pages:240}]}});
 ask=toast=()=>{throw Error('aviso inesperado')};ui.date='2026-12-26';editDayTotal(ui.date,43)`);
 assert.equal(pv("currentBook().page"),115);
 assert.match(pv("VIEWS['visao-geral']()"),/Páginas avulsas/);
 pv("for(let i=0;i<2;i++)ACT['link-pages']({dataset:{id:'a',date:ui.date}})");
 assert.deepEqual(plain(pv("[currentBook().start,currentBook().page,pageAllocation(ui.date).own,readingYear(D.lib.books,'2026').pages]")),['2026-12-26',158,43,158]);
});

test('o planejamento mensal mantém cabeçalhos, áreas e valores em células separadas', () => {
  const { pv } = loadApp();
  pv('hydrate({})');
  const html = pv('monthPlan(monthDays(panelMonth()))');
  assert.match(html, /<table aria-label="Planejado e realizado no mês">/);
  assert.deepEqual([...html.matchAll(/<th scope="col">([^<]+)/g)].map(m => m[1]), ['Área', 'Meta estimada', 'Feito']);
  assert.deepEqual([...html.matchAll(/<th scope="row">([^<]+)/g)].map(m => m[1]), ['Estudos', 'Trabalho']);
  assert.equal((html.match(/<td>/g) || []).length, 4);
});

test('agenda de hábitos em todas as áreas, edição, cancelamento e restauração',async()=>{
 const {pv}=loadApp();
 pv('hydrate({})');
 for(const p of ['saude','estudos','trabalho','leituras','filmes-series','financas']){
  pv("ACT['add-habit']({dataset:{p:'"+p+"',kind:'"+(p==='trabalho'?'num':'check')+"'}});ui.draft.name='Teste'");
  const id=pv("ui.draft.id");
  assert.equal(pv("habitModal().split('data-act=\"habit-day\"').length-1"),7);
  pv("ACT['habit-all']()");
  await pv("ACT['save-habit']()");
  assert.ok(!pv("habit(ui.draft.id)"));
  pv("[1,3,5].forEach(n=>ACT['habit-day']({dataset:{n}}))");
  await pv("ACT['save-habit']()");
  pv("hydrate(JSON.parse(JSON.stringify(D)))");
  const h="habit('"+id+"')";
  assert.deepEqual(plain(pv(h+".weekdays")),[1,3,5]);
  pv("ACT['edit-habit']({dataset:{id:'"+id+"'}});changeSchedule(2);closeModal()");
  assert.deepEqual(plain(pv(h+".weekdays")),[1,3,5]);
  pv("ACT['edit-habit']({dataset:{id:'"+id+"'}});changeSchedule()");
  await pv("ACT['save-habit']()");
  assert.equal(pv(h+".weekdays"),undefined);
 }
});

test('segunda, quarta e sexta no check-in, nos avisos e na sequência',()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv("hydrate({});Object.assign(habit('treino'),{weekdays:[1,3,5],goal:5,per:'semana'});for(const d of ['09','11','13'])setHabitVal('2026-03-'+d,'treino',true)");
 for(const [date,expected] of [['09',true],['10',false],['11',true],['12',false],['13',true],['14',false],['15',false],['16',true]]){
  const d="'2026-03-"+date+"'";
  assert.equal(pv("todayHabits("+d+").includes(habit('treino'))"),expected);
  assert.equal(pv("mobileTodayState("+d+").habits.some(h=>h.id==='treino')"),expected);
 }
 assert.equal(pv("alerts().some(a=>a.summary?.id==='treino')"),false);
 assert.equal(pv("streak(habit('treino'))"),3);
 assert.equal(pv("streak(habit('treino'),'2026-03-16')"),3);
 assert.equal(pv("streak(habit('treino'),'2026-03-17')"),0);
 assert.equal(pv("weekCard(today(),[habit('treino')]).split(', descanso').length-1"),4);
 pv("setHabitVal('2026-03-11','treino',false)");
 assert.equal(pv("streak(habit('treino'))"),1);
 pv("Object.assign(habit('treino'),{base:8,baseThrough:'2026-03-12'})");
 assert.equal(pv("streak(habit('treino'))"),9);
});

test('agenda inválida de backup volta ao padrão diário e não trava a sequência',()=>{
 const {pv}=loadApp();
 pv("hydrate({});habit('treino').weekdays=[0,8,'2'];hydrate(JSON.parse(JSON.stringify(D)))");
 assert.equal(pv("habit('treino').weekdays"),undefined);
 assert.ok(pv("todayHabits().includes(habit('treino'))"));
 pv("habit('treino').weekdays=[7,7,1,8];hydrate(JSON.parse(JSON.stringify(D)))");
 assert.deepEqual(plain(pv("habit('treino').weekdays")),[1,7]);
});

test('editar a agenda não cobra o sábado passado nem apaga a sequência após restaurar',async()=>{
 const {pv}=loadApp('2026-03-15T12:00:00');
 pv("hydrate({});habit('treino').weekdays=[1,3,5];for(const d of ['09','11','13'])setHabitVal('2026-03-'+d,'treino',true)");
 const before=pv("JSON.stringify(D['log-2026'])");
 for(const day of [6,3,5]){
  pv("ACT['edit-habit']({dataset:{id:'treino'}});changeSchedule("+day+")");
  await pv("ACT['save-habit']()");
  pv("hydrate(JSON.parse(JSON.stringify(D)))");
  assert.equal(pv("streak(habit('treino'))"),3);
  assert.equal(pv("streak(habit('treino'),'2026-03-13')"),3);
  assert.equal(pv("habit('treino').scheduleHistory.length"),1);
  assert.equal(pv("todayHabits('2026-03-14').includes(habit('treino'))"),false);
  assert.equal(pv("todayHabits('2026-03-21').includes(habit('treino'))"),true);
  assert.equal(pv("JSON.stringify(D['log-2026'])"),before);
 }
 assert.equal(pv("streak(habit('treino'),'2026-03-17')"),0);
});

test('vigência atravessa o ano, volta a todos os dias e aceita várias edições',async()=>{
 const {pv,ctx}=loadApp('2025-12-31T12:00:00');
 pv("hydrate({});ACT['edit-habit']({dataset:{id:'treino'}});ui.draft.weekdays=[3,5]");
 await pv("ACT['save-habit']()");
 pv("setHabitVal('2025-12-31','treino',true)");
 ctx.__NOW+=2*86400000;
 pv("ACT['edit-habit']({dataset:{id:'treino'}});changeSchedule()");
 await pv("ACT['save-habit']()");
 pv("hydrate(JSON.parse(JSON.stringify(D)))");
 assert.equal(pv("scheduled(habit('treino'),'2025-12-30')"),true);
 assert.equal(pv("scheduled(habit('treino'),'2026-01-01')"),false);
 assert.equal(pv("scheduled(habit('treino'),'2026-01-03')"),true);
 assert.equal(pv("streak(habit('treino'))"),1);
 pv("ACT['edit-habit']({dataset:{id:'treino'}});ui.draft.weekdays=[3,5]");
 await pv("ACT['save-habit']()");
 assert.equal(pv("habit('treino').scheduleHistory.length"),1);
});

test('metas diárias usam datas reais de estudo e trabalho, inclusive finais de semana',()=>{
 const {pv}=loadApp();
 pv("hydrate({});Object.assign(ensureStudyHabit(),{per:'dia',goal:30});Object.assign(ensureWorkHabit(),{per:'dia',goal:4})");
 assert.equal(pv("weekGoalMin()"),210);
 assert.equal(pv("weekExpected()"),20);
 pv("studyH().weekdays=[1,3,5];workH().weekdays=[1,6,7]");
 assert.equal(pv("weekGoalMin()"),90);
 assert.equal(pv("weekExpected()"),12);
 assert.equal(pv("dailyPlan(studyH(),monthDays('2026-03'))"),390);
 assert.equal(pv("dailyPlan(workH(),monthDays('2026-03'))"),56);
 assert.match(pv("monthPlan(monthDays('2026-03'))"),/6h30/);
 assert.match(pv("monthPlan(monthDays('2026-03'))"),/56h/);
 pv("studyH().scheduleHistory=[{until:'2026-03-12',weekdays:[2]}];workH().scheduleHistory=[{until:'2026-03-12'}]");
 assert.equal(pv("weekGoalMin()"),60);
 assert.equal(pv("weekExpected()"),20);
 pv("studyH().per=workH().per='semana'");
 assert.equal(pv("weekGoalMin()"),30);
 assert.equal(pv("weekExpected()"),4);
});

test('Saúde respeita descanso em quantidades e marcações, inclusive se uma ação antiga chegar depois',()=>{
 const {pv,ctx}=loadApp();
 pv("hydrate({});D.core.habits=['check','num'].map(type=>({id:type,type,name:type,pillar:'saude',weekdays:[1,3,5],per:'dia',goal:1}));setHabitVal('2026-03-13','check',true)");
 const before=pv("JSON.stringify(D['log-2026'])");
 const screen=pv("VIEWS.saude()");
 assert.equal(screen.split('Descanso hoje').length-1,2);
 assert.doesNotMatch(screen,/Marcar hoje|data-act="num-step"|class="pv-segbar"/);
 const click="ACT['toggle-habit']({dataset:{h:'check',date:today()}});ACT['num-step']({dataset:{h:'num',d:1,date:today()}})";
 pv(click);
 assert.equal(pv("JSON.stringify(D['log-2026'])"),before);
 ctx.__NOW+=86400000;
 assert.match(pv("VIEWS.saude()"),/Marcar hoje/);
 pv(click);
 assert.equal(pv("hval(habit('check'),today())"),1);
 assert.equal(pv("hval(habit('num'),today())"),1);
});

test('Vida financeira explica a agenda sem prometer check-in, inclusive na troca de pilar e reativação',async()=>{
 const {pv,toasts}=loadApp();
 pv("hydrate({});ACT['add-habit']({dataset:{p:'saude'}});ui.draft.name='Poupar';ui.draft.weekdays=[7]");
 assert.match(pv('habitModal()'),/Aparece em Hoje só nos dias escolhidos/);
 pv("ui.draft.pillar='financas'");
 const id=pv('ui.draft.id');
 for(const paused of [true,false]){
  pv("ui.draft.off="+paused);
  const form=pv("habitModal()");
  assert.match(form,/Hábitos de Vida financeira não aparecem em Hoje/);
  assert.match(form,/aria-label="Hábito ativo"/);
  assert.doesNotMatch(form,/Aparece no check-in|Aparece em Hoje|Aparece diariamente/);
 }
 await pv("ACT['save-habit']()");
 const b="({dataset:{id:'"+id+"'}})";
 pv("ACT['edit-habit']"+b);
 assert.match(pv('habitModal()'),/Constância do mês/);
 pv("closeModal();ACT['habit-onoff']"+b+";ACT['habit-onoff']"+b);
 assert.doesNotMatch(toasts.slice(-2).join(' '),/check-in/);
 assert.match(pv("VIEWS.ajustes()"),/Fora de Hoje/);
 assert.match(pv("VIEWS.semana()"),/Poupar/);
 assert.doesNotMatch(pv("VIEWS['visao-geral']()"),/Poupar/);
 assert.equal(pv("mobileTodayState(today()).habits.some(h=>h.name==='Poupar')"),false);
});
