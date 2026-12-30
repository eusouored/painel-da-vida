'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 37291;
const MAX_BODY = 4096;
const FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/palette.css', ['../app/palette.css', 'text/css; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/today.js', ['today.js', 'text/javascript; charset=utf-8']]
]);
const STATUS = { invalid: 400, outdated: 409, unavailable: 503 };

function validateConfig(config) {
  const { origin, login } = config || {};
  if (typeof origin !== 'string' || !/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(origin) ||
      typeof login !== 'string' || !/^[!-~]{1,254}$/.test(login)) {
    throw new Error('Informe o endereço HTTPS do Serve e o login do Tailscale em mobile.json.');
  }
  return { origin, login };
}

async function readCommand(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return { status: 415 };
  if (Number(req.headers['content-length']) > MAX_BODY) return { status: 413 };
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > MAX_BODY) { req.resume(); return { status: 413 }; }
    chunks.push(chunk);
  }
  let command;
  try { command = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { return { status: 400 }; }
  if (!command || typeof command !== 'object' || Array.isArray(command) ||
      !['habit', 'sleep'].includes(command.kind)) return { status: 400 };
  return { command };
}

function createMobileServer(config, act) {
  const { origin, login } = validateConfig(config);
  const assets = new Map([...FILES].map(([url, [name, type]]) =>
    [url, { type, body: fs.readFileSync(path.join(__dirname, name)) }]));

  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    const reply = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };

    // Serve remove cabeçalhos de identidade recebidos e injeta o login verificado.
    if (req.socket.remoteAddress !== '127.0.0.1' || req.headers['tailscale-user-login'] !== login) {
      return reply(403, { error: 'Acesso reservado à conta configurada para o Painel.' });
    }
    const asset = assets.get(req.url);
    if (asset && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': asset.type });
      return res.end(asset.body);
    }
    if (req.url !== '/api/hoje') return reply(404, { error: 'Página indisponível.' });
    if (!['GET', 'POST'].includes(req.method)) return reply(405, { error: 'Método não permitido.' });
    let command = null;
    if (req.method === 'POST') {
      if (req.headers.origin !== origin) return reply(403, { error: 'Origem da alteração inválida.' });
      const body = await readCommand(req);
      if (body.status) return reply(body.status, { error: 'Registro inválido.' });
      command = body.command;
    }
    const result = await act(command);
    return reply(result.state ? 200 : STATUS[result.code] || 503, result);
  }

  return http.createServer({ requestTimeout: 20000, headersTimeout: 10000, maxHeaderSize: 8192 }, (req, res) => {
    handle(req, res).catch(() => {
      if (res.destroyed || res.headersSent) return res.destroy();
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'O Painel está indisponível no computador.' }));
    });
  });
}

module.exports = { PORT, createMobileServer };
