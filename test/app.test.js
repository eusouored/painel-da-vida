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
  // Temporizadores: ficam na fila até o teste rodar (run) ou, com auto ligado, disparam sozinhos e avançam o relógio.
  const timers = new Map(); let seq = 0;
  const ctx = {
    console,
    document: { documentElement: el(), addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: el, body: el(), activeElement: null, hidden: false },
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
  vm.runInContext(patched, ctx, { filename: 'app.js' });
  const pv = ctx.__pv;
  // Sem tela: desenho, modais e avisos viram registros.
  const toasts = []; ctx.__toasts = toasts;
  pv('render=()=>{};drawModal=()=>{};applyTheme=()=>{};openModal=(fn)=>{modalFn=fn};closeModal=()=>{modalFn=null;ui.draft=null};toast=m=>{__toasts.push(m)};ask=async()=>true');
  const runTimers = () => { for (const id of [...timers.keys()]) fire(id); };
  return { pv, ctx, toasts, timers, runTimers };
}
const settle = () => new Promise(r => setImmediate(r));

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

test('restaurar backup: apaga as partes que sumiram sem nova cópia e avisa a que não saiu', async () => {
  const { pv, toasts } = loadApp(); pv('hydrate')({ 'log-2026': { days: {} }, 'tx-2025': { items: [] } });
  const log = desktop(pv, { deleteDoc: k => k === 'tx-2025' ? { deleted: false, error: 'EBUSY' } : { deleted: true } }); backup(pv);
  await pv('doRestore')();
  assert.deepEqual(log, ['snapshot antes da restauração', 'delete log-2026 {"skipSnapshot":true}', 'delete tx-2025 {"skipSnapshot":true}']);
  assert.equal(pv('D').core.settings.sleepGoal, 9); assert.equal(pv('D')['log-2026'], undefined);
  assert.match(toasts.at(-1), /^Backup restaurado\. Não consegui apagar da pasta de dados: extratos de 2025\./);
});

// ---------- outras correções ----------
test('sugestão "guardar dinheiro": cria o objetivo e abre o editor dele', () => {
  const { pv, ctx } = loadApp(); pv('hydrate')({});
  const ws = pv('weekStart')(pv('refDay')());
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

test('filmes: estrelas no pôster dão nota, e nota em título da fila marca como visto hoje', () => {
  const { pv } = loadApp('2026-03-16T10:00:00');
  pv('hydrate')({ lib: { media: [
    { id: 'q1', title: 'Na fila', kind: 'filme', status: 'quero' },
    { id: 'v1', title: 'Visto', kind: 'filme', status: 'visto', date: '2026-02-01', rating: 3 },
  ] } });
  pv("ACT['media-rate']({dataset:{id:'q1',v:'4'}})");
  let q = plain(pv("D.lib.media.find(m=>m.id==='q1')"));
  assert.equal(q.status, 'visto'); assert.equal(q.rating, 4); assert.equal(q.date, '2026-03-16');
  pv("ACT['media-rate']({dataset:{id:'v1',v:'5'}})");
  let v = plain(pv("D.lib.media.find(m=>m.id==='v1')"));
  assert.equal(v.rating, 5); assert.equal(v.date, '2026-02-01');
  pv("ACT['media-rate']({dataset:{id:'v1',v:'0'}})");
  v = plain(pv("D.lib.media.find(m=>m.id==='v1')"));
  assert.equal(v.rating, undefined); assert.equal(v.status, 'visto');
});

test('Letterboxd: o feed entra como vistos sem duplicar e respeita o que já foi lido', () => {
  const { pv } = loadApp('2026-12-10T10:00:00');
  pv('hydrate')({ lib: { media: [{ id: 'q1', title: 'Filme A & Cia', kind: 'filme', status: 'quero' }] } });
  const items = [
    { guid: 'g2', title: 'Filme B', year: 1962, rating: 0, date: '2026-12-05', slug: 'filme-b', tmdb: '', poster: '' },
    { guid: 'g1', title: 'Filme A & Cia', year: 2014, rating: 3.5, date: '2026-12-01', slug: 'filme-a', tmdb: '244786', poster: '' },
  ];
  const r = plain(pv('lbApply')(items));
  assert.equal(r.added, 1); assert.equal(r.updated, 1);
  const a = plain(pv("D.lib.media.find(m=>m.id==='q1')"));
  assert.equal(a.status, 'visto'); assert.equal(a.rating, 3.5); assert.equal(a.tmdb, '244786'); assert.equal(a.date, '2026-12-01');
  // De novo: nada muda, mesmo que o filme tenha sido apagado aqui.
  pv("D.lib.media=D.lib.media.filter(m=>m.title!=='Filme B')");
  const r2 = plain(pv('lbApply')(items));
  assert.equal(r2.added + r2.updated, 0);
  assert.equal(plain(pv('D.lib.media')).length, 1);
});

test('Letterboxd: a exportação traz vistos, notas e a lista quero ver', () => {
  const { pv } = loadApp('2026-12-10T10:00:00');
  pv('hydrate')({ lib: { media: [{ id: 'x', title: 'Já Tenho', kind: 'filme', status: 'visto', date: '2026-01-01' }] } });
  const r = plain(pv('lbImportCsv')({
    watched: 'Date,Name,Year,Letterboxd URI\n2025-03-01,Já Tenho,2001,https://boxd.it/a\n2025-04-02,"Vírgula, A",1999,https://boxd.it/b\n',
    diary: 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-05-03,"Vírgula, A",1999,https://boxd.it/c,4.5,,,2025-05-01\n',
    ratings: 'Date,Name,Year,Letterboxd URI,Rating\n2025-05-03,Já Tenho,2001,https://boxd.it/a,3\n',
    watchlist: 'Date,Name,Year,Letterboxd URI\n2025-06-01,Quero Este,2020,https://boxd.it/d\n2025-06-01,Já Tenho,2001,https://boxd.it/a\n',
  }));
  assert.equal(r.seen, 1); assert.equal(r.want, 1); assert.equal(r.rated, 2);
  const M = plain(pv('D.lib.media'));
  assert.equal(M.length, 3);
  const v = M.find(m => m.title === 'Vírgula, A');
  assert.equal(v.status, 'visto'); assert.equal(v.date, '2025-05-01'); assert.equal(v.rating, 4.5); assert.equal(v.year, 1999);
  const j = M.find(m => m.title === 'Já Tenho');
  assert.equal(j.date, '2026-01-01'); assert.equal(j.rating, 3);
  assert.equal(M.find(m => m.title === 'Quero Este').status, 'quero');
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
