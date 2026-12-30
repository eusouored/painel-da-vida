'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const { once } = require('node:events');
const { test } = require('node:test');
const { createMobileServer } = require('../mobile/server');

test('concluir o livro preserva rascunhos e atualiza a referência da próxima gravação', async () => {
  const element = () => ({
    children: [], dataset: {},
    append(...items) { this.children.push(...items); },
    replaceChildren() { this.children = []; },
    addEventListener(type, fn) { this[type] = fn; },
    setAttribute(key,value) { this[key]=value; }
  });
  const elements = {};
  const get = id => elements[id] ||= element();
  get('sleep').elements = { start: {}, end: {} };
  const state = (book, value) => ({
    palette:'ocaso', theme:'dark', date: '2026-12-21', sleep: { start: '', end: '', minutes: null },
    habits: [{ id: 'paginas', type: 'number', value, book },
      { id: 'estudo', type: 'number', value: 0, name: 'Estudo' }]
  });
  const commands = [];
  const initial = state({ id: 'A', title: 'Livro A', page: 239, pages: 240 }, 9);
  const document = { documentElement:element(), createElement: element, getElementById: get, querySelectorAll: () => [] };
  require('node:vm').runInNewContext(fs.readFileSync(require.resolve('../mobile/today.js'), 'utf8'), {
    document, AbortSignal, fetch: async (_, options) => {
      if (options.body) commands.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ state: commands.length ? state(null, 14) : initial }) };
    }
  });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  await tick();
  assert.equal(document.documentElement['data-palette'],'menta');
  assert.equal(document.documentElement['data-theme'],'dark');
  const field = i => get('habits').children[i].children[0].children[0].children[1];
  const submit = () => get('habits').children[0].children[0].submit({ preventDefault() {} });
  get('sleep').elements.start.value = '23:30';
  field(1).value = '45';
  Object.assign(field(0), { value: '10', valueAsNumber: 10 });
  submit();
  await tick();
  assert.equal(get('sleep').elements.start.value, '23:30');
  assert.equal(field(1).value, '45');
  assert.equal(Number(field(0).value), 14);
  assert.equal(get('habits').children[0].children[0].children[0].children[0].textContent, 'Total de páginas hoje');
  Object.assign(field(0), { value: '15', valueAsNumber: 15 });
  submit();
  await tick();
  assert.deepEqual(commands.map(c => [c.bookId, c.expected, c.value]), [['A', 9, 10], [null, 14, 15]]);
});

test('Hoje móvel permite apenas a conta configurada; escrita exige a origem HTTPS', async t => {
  const origin = 'https://painel.exemplo.ts.net';
  const login = 'pessoa@example.test';
  const calls = [];
  const server = createMobileServer({ origin, login }, command => {
    calls.push(command);
    return command?.date === '2000-01-01' ? { code: 'outdated' } : { state: { habits: [] } };
  });
  t.after(() => server.close());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const auth = { 'Tailscale-User-Login': login };
  const json = { 'Content-Type': 'application/json', Origin: origin, ...auth };
  const request = (url, { headers = {}, body, method = body === undefined ? 'GET' : 'POST' } = {}) =>
    new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port, path: url, method, headers }, res => {
        let data = '';
        res.setEncoding('utf8').on('data', chunk => { data += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, body: data, headers: res.headers }));
      });
      req.on('error', reject);
      req.end(body);
    });
  assert.equal((await request('/')).status, 403);
  assert.equal((await request('/api/hoje', { headers: { 'Tailscale-User-Login': 'outra@example.test' } })).status, 403);
  assert.equal((await request('/api/hoje', { headers: auth, body: '{"kind":"sleep"}' })).status, 403);
  assert.equal((await request('/api/hoje', { headers: { ...json, Origin: 'https://outra.ts.net' }, body: '{}' })).status, 403);
  assert.equal((await request('/api/hoje', { headers: json, body: '{"kind":"export"}' })).status, 400);
  assert.equal((await request('/api/hoje', { headers: json, body: 'x'.repeat(4500) })).status, 413);
  assert.equal((await request('/api/hoje', { headers: json, method: 'OPTIONS' })).status, 405);
  assert.equal((await request('/dados/core.json', { headers: auth })).status, 404);
  assert.deepEqual(calls, []);

  const page = await request('/', { headers: auth });
  assert.equal(page.status, 200);
  assert.match(page.body, /Painel da Vida/);
  assert.match(page.body, /href="\/palette\.css"/);
  const palette = await request('/palette.css', { headers: auth });
  assert.equal(palette.status, 200);
  assert.match(palette.headers['content-type'], /^text\/css/);
  assert.equal(palette.body, fs.readFileSync(require.resolve('../app/palette.css'), 'utf8'));
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.equal((await request('/api/hoje', { headers: auth })).status, 200);
  assert.equal((await request('/api/hoje', { headers: json, body: '{"kind":"sleep","date":"2000-01-01"}' })).status, 409);
  const save = { kind: 'habit', date: '2026-12-16', id: 'treino', expected: false, value: true };
  assert.equal((await request('/api/hoje', { headers: json, body: JSON.stringify(save) })).status, 200);
  assert.deepEqual(calls, [null, { kind: 'sleep', date: '2000-01-01' }, save]);
});

test('configuração do Hoje móvel recusa origem HTTP ou login vazio', () => {
  assert.throws(() => createMobileServer({ origin: 'http://painel.exemplo.ts.net', login: 'pessoa@example.test' }));
  assert.throws(() => createMobileServer({ origin: 'https://painel.exemplo.ts.net', login: '' }));
});

test('Hoje móvel bloqueia ações simultâneas e libera os botões após demora ou falha', async () => {
  const vm = require('node:vm');
  const refresh = { addEventListener(_, fn) { this.click = fn; } };
  const status = { dataset: {} };
  const content = { setAttribute(key, value) { this[key] = value; } };
  const other = { addEventListener() {} };
  const requests = [];
  const document = {
    getElementById: id => ({ refresh, status, content })[id] || other,
    querySelectorAll: () => [refresh, other]
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../mobile/today.js'), 'utf8'), {
    document, AbortSignal, fetch: () => new Promise((_, reject) => requests.push(reject))
  });
  assert.equal(refresh.disabled, true);
  assert.equal(other.disabled, true);
  assert.equal(content['aria-busy'], 'true');
  assert.equal(status.dataset.status, 'info');
  await refresh.click();
  assert.equal(status.dataset.status, 'warn');
  assert.equal(requests.length, 1);
  requests[0](new DOMException('timeout', 'TimeoutError'));
  await new Promise(resolve => setImmediate(resolve));
  assert.match(status.textContent, /Atualizar/);
  assert.equal(status.dataset.status, 'crit');
  assert.equal(refresh.disabled, false);
  const retry = refresh.click();
  assert.equal(status.dataset.status, 'info');
  requests[1](new Error('Indisponível'));
  await retry;
  assert.equal(status.textContent, 'Indisponível');
  assert.equal(other.disabled, false);
  assert.equal(content['aria-busy'], 'false');
});
