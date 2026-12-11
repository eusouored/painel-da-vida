'use strict';
// Busca de capas e pôsteres. Só roda quando a pessoa pede, envia apenas o nome buscado e confere cada imagem:
// endereço conhecido e com https, tamanho máximo, assinatura de arquivo de imagem, antivírus do Windows e,
// na janela, a imagem é redesenhada antes de ser guardada.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const enc = encodeURIComponent;
const ANILIST = 'query($q:String){Page(perPage:15){media(search:$q,type:ANIME,isAdult:false){title{romaji english}seasonYear format coverImage{large extraLarge}}}}';
const JUSTWATCH = 'query($c:Country!,$l:Language!,$f:TitleFilter){popularTitles(country:$c,first:15,filter:$f){edges{node{objectType content(country:$c,language:$l){title originalReleaseYear posterUrl}}}}}';
const justwatch = (q, types) => ({ url: 'https://apis.justwatch.com/graphql', body: JSON.stringify({ query: JUSTWATCH, variables: { c: 'BR', l: 'pt', f: { searchQuery: q, objectTypes: types } } }) });
const API = {
  // Livros: Apple Books do Brasil (edições nacionais), Google Books (duas páginas gerais e uma só em português)
  // e Open Library (obras; depois as edições das duas obras mais relevantes, que trazem capas de edições diferentes).
  livro: q => [`https://itunes.apple.com/search?term=${enc(q)}&country=br&media=ebook&entity=ebook&limit=50`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc(q)}&maxResults=40&printType=books`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc(q)}&maxResults=40&startIndex=40&printType=books`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc('intitle:"' + q.replace(/"/g, '') + '"')}&maxResults=40&printType=books&langRestrict=pt`,
    `https://openlibrary.org/search.json?q=${enc(q)}&limit=20&fields=key,title,author_name,first_publish_year,cover_i`],
  // Filmes: JustWatch (nomes como saíram no Brasil) e IMDb (entende o nome em português ou no original).
  // A loja do Apple TV deixou de devolver filmes e séries na busca pública, por isso saiu.
  filme: q => [justwatch(q, ['MOVIE']), `https://v3.sg.media-imdb.com/suggestion/titles/x/${enc(q)}.json`],
  // Séries: JustWatch, TVmaze e IMDb.
  serie: q => [justwatch(q, ['SHOW']), `https://api.tvmaze.com/search/shows?q=${enc(q)}`,
    `https://v3.sg.media-imdb.com/suggestion/titles/x/${enc(q)}.json`],
  // Animes: MyAnimeList (pela Jikan), Kitsu (traz o nome em português quando existe), AniList e JustWatch.
  anime: q => [`https://api.jikan.moe/v4/anime?q=${enc(q)}&limit=15&sfw=true`,
    `https://kitsu.io/api/edge/anime?filter%5Btext%5D=${enc(q)}&page%5Blimit%5D=15`,
    { url: 'https://graphql.anilist.co', body: JSON.stringify({ query: ANILIST, variables: { q } }) }, justwatch(q, ['MOVIE', 'SHOW'])]
};
const API_HOST = /^(www\.googleapis\.com|openlibrary\.org|itunes\.apple\.com|api\.tvmaze\.com|api\.jikan\.moe|v3\.sg\.media-imdb\.com|kitsu\.io|kitsu\.app|graphql\.anilist\.co|apis\.justwatch\.com)$/i;
const IMG_HOST = /^(books\.google\.com|books\.googleusercontent\.com|covers\.openlibrary\.org|archive\.org|ia\d+\.us\.archive\.org|is\d+-ssl\.mzstatic\.com|static\.tvmaze\.com|cdn\.myanimelist\.net|m\.media-amazon\.com|media\.kitsu\.app|media\.kitsu\.io|s4\.anilist\.co|images\.justwatch\.com|a\.ltrbxd\.com)$/i;
const MAX_JSON = 3e6, MAX_THUMB = 1.5e6, MAX_FULL = 8e6;

function magic(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const https = u => String(u || '').replace(/^http:\/\//i, 'https://');
const cut = (s, n = 120) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const IMDB_KIND = { filme: { movie: 'Filme', tvMovie: 'Filme de TV' }, serie: { tvSeries: 'Série', tvMiniSeries: 'Minissérie' } };
const imdbSize = (u, w) => /\._V1_[^/]*\.jpg$/i.test(u) ? u.replace(/\._V1_[^/]*\.jpg$/i, `._V1_SX${w}.jpg`) : u;
function parse(url, j, kind) {
  const out = [];
  if (/googleapis\.com/.test(url)) for (const it of (j && j.items) || []) {
    const v = it.volumeInfo || {}, il = v.imageLinks || {}, th = il.thumbnail || il.smallThumbnail;
    if (!th) continue; const t = https(th).replace(/&edge=curl/, '');
    out.push({ title: cut(v.title), sub: cut([(v.authors || []).slice(0, 2).join(', '), (v.publishedDate || '').slice(0, 4)].filter(Boolean).join(', ')), thumbUrl: t, full: t.replace(/zoom=\d/, 'zoom=3') });
  }
  if (/openlibrary\.org/.test(url)) for (const d of (j && j.docs) || []) {
    if (!d.cover_i || !/^\d+$/.test(String(d.cover_i))) continue;
    out.push({ title: cut(d.title), sub: cut([(d.author_name || []).slice(0, 2).join(', '), d.first_publish_year].filter(Boolean).join(', ')), thumbUrl: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`, full: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`, work: /^\/works\/OL\d+W$/.test(d.key || '') ? d.key : '' });
  }
  if (/openlibrary\.org\/works\/OL\d+W\/editions\.json/.test(url)) for (const e of (j && j.entries) || []) {
    const id = (e.covers || []).find(c => /^\d+$/.test(String(c)) && +c > 0); if (!id) continue;
    out.push({ title: cut(e.title), sub: cut([(e.publishers || [])[0], String(e.publish_date || '').match(/\d{4}/)?.[0]].filter(Boolean).join(', ')), thumbUrl: `https://covers.openlibrary.org/b/id/${id}-M.jpg`, full: `https://covers.openlibrary.org/b/id/${id}-L.jpg` });
  }
  if (/itunes\.apple\.com/.test(url)) for (const r of (j && j.results) || []) {
    const a = r.artworkUrl100; if (!a) continue;
    const book = r.kind === 'ebook' || /media=ebook/.test(url);
    out.push({ title: cut(r.trackName || r.collectionName), sub: cut((book ? [r.artistName, (r.releaseDate || '').slice(0, 4)] : [(r.releaseDate || '').slice(0, 4), r.primaryGenreName]).filter(Boolean).join(', ')), thumbUrl: https(a).replace(/\/\d+x\d+bb\.(jpg|png)$/, '/200x300bb.jpg'), full: https(a).replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x900bb.jpg') });
  }
  if (/tvmaze\.com/.test(url)) for (const x of Array.isArray(j) ? j : []) {
    const s = x.show || {}, im = s.image || {}; if (!im.medium) continue;
    out.push({ title: cut(s.name), sub: cut([(s.premiered || '').slice(0, 4), (s.network && s.network.name) || (s.webChannel && s.webChannel.name) || ''].filter(Boolean).join(', ')), thumbUrl: https(im.medium), full: https(im.original || im.medium), kind: 'serie', year: (s.premiered || '').slice(0, 4) });
  }
  if (/jikan\.moe/.test(url)) for (const a of (j && j.data) || []) {
    const im = (a.images && a.images.jpg) || {}; if (!im.image_url) continue;
    out.push({ title: cut(a.title_english || a.title), sub: cut([a.year || '', a.type || ''].filter(Boolean).join(', ')), thumbUrl: https(im.image_url), full: https(im.large_image_url || im.image_url), kind: 'anime', year: String(a.year || '') });
  }
  if (/media-imdb\.com/.test(url)) for (const d of (j && j.d) || []) {
    const ok = IMDB_KIND[kind] || Object.assign({}, IMDB_KIND.filme, IMDB_KIND.serie), im = d.i && d.i.imageUrl;
    if (!im || !ok[d.qid]) continue;
    out.push({ title: cut(d.l), sub: cut([d.y, ok[d.qid]].filter(Boolean).join(', ')), thumbUrl: imdbSize(https(im), 300), full: imdbSize(https(im), 900), kind: IMDB_KIND.filme[d.qid] ? 'filme' : 'serie', year: String(d.y || '') });
  }
  if (/kitsu\.(io|app)/.test(url)) for (const a of (j && j.data) || []) {
    const at = a.attributes || {}, im = at.posterImage || {}, t = at.titles || {}; if (!im.small && !im.medium) continue;
    out.push({ title: cut(t.pt_br || t.en || at.canonicalTitle || t.en_jp), sub: cut([(at.startDate || '').slice(0, 4), at.subtype || ''].filter(Boolean).join(', ')), thumbUrl: https(im.small || im.medium), full: https(im.large || im.original || im.medium || im.small), kind: 'anime', year: (at.startDate || '').slice(0, 4) });
  }
  if (/anilist\.co/.test(url)) for (const m of (j && j.data && j.data.Page && j.data.Page.media) || []) {
    const c = m.coverImage || {}, t = m.title || {}; if (!c.large) continue;
    out.push({ title: cut(t.english || t.romaji), sub: cut([m.seasonYear || '', m.format || ''].filter(Boolean).join(', ')), thumbUrl: https(c.large), full: https(c.extraLarge || c.large), kind: 'anime', year: String(m.seasonYear || '') });
  }
  if (/justwatch\.com/.test(url)) for (const e of (j && j.data && j.data.popularTitles && j.data.popularTitles.edges) || []) {
    const n = e.node || {}, c = n.content || {}, m = /^\/poster\/(\d+)\/\{profile\}\/([a-z0-9-]+)\.\{format\}$/.exec(c.posterUrl || ''); if (!m) continue;
    const img = size => `https://images.justwatch.com/poster/${m[1]}/${size}/${m[2]}.jpg`;
    out.push({ title: cut(c.title), sub: cut([c.originalReleaseYear || '', n.objectType === 'SHOW' ? 'Série' : n.objectType === 'MOVIE' ? 'Filme' : ''].filter(Boolean).join(', ')), thumbUrl: img('s276'), full: img('s718'), kind: n.objectType === 'SHOW' ? 'serie' : 'filme', year: String(c.originalReleaseYear || '') });
  }
  return out;
}

// Baixa com limite de tamanho e conferindo cada redirecionamento: só https e só endereços conhecidos.
function getBytes(net, url, max, hostRe, opt = {}) {
  return new Promise((resolve, reject) => {
    let u; try { u = new URL(url); } catch (e) { reject(new Error('host')); return; }
    const okUrl = x => (x.protocol === 'https:' || (opt.http && x.protocol === 'http:')) && hostRe.test(x.hostname);
    if (!okUrl(u)) { reject(new Error('host')); return; }
    let done = false, hops = 0, req = null;
    const fail = e => { if (done) return; done = true; clearTimeout(tm); try { req && req.abort(); } catch (_) { /* já encerrado */ } reject(e); };
    const tm = setTimeout(() => fail(new Error('tempo')), opt.timeout || 20000);
    req = net.request({ url: u.href, method: opt.body ? 'POST' : 'GET', redirect: 'manual', useSessionCookies: false, credentials: 'omit' });
    req.setHeader('User-Agent', 'PainelDaVida/1.0 (aplicativo pessoal)');
    if (opt.body) { req.setHeader('Content-Type', 'application/json'); req.setHeader('Accept', 'application/json'); }
    req.on('redirect', (code, method, to) => {
      let n; try { n = new URL(to, u); } catch (e) { fail(new Error('host')); return; }
      if (++hops > 4 || !okUrl(n)) { fail(new Error('host')); return; }
      req.followRedirect();
    });
    req.on('response', res => {
      if (res.statusCode < 200 || res.statusCode >= 300) { const e = new Error('http'); e.status = res.statusCode; fail(e); return; }
      const len = +String(res.headers['content-length'] || 0); if (len > max) { fail(new Error('grande')); return; }
      const chunks = []; let n = 0;
      res.on('data', c => { if (done) return; n += c.length; if (n > max) { fail(new Error('grande')); return; } chunks.push(c); });
      res.on('end', () => { if (done) return; done = true; clearTimeout(tm); resolve(Buffer.concat(chunks)); });
      res.on('error', () => fail(new Error('rede')));
    });
    req.on('error', () => fail(new Error('rede')));
    if (opt.body) req.write(opt.body);
    req.end();
  });
}

// Antivírus do Windows (Microsoft Defender) pela linha de comando: 0 = limpo, 2 = ameaça encontrada.
function defenderScan(target) {
  return new Promise(res => {
    if (process.platform !== 'win32') { res('indisponivel'); return; }
    const exe = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Defender', 'MpCmdRun.exe');
    if (!fs.existsSync(exe)) { res('indisponivel'); return; }
    execFile(exe, ['-Scan', '-ScanType', '3', '-File', target, '-DisableRemediation'], { windowsHide: true, timeout: 90000 }, err => {
      const code = err ? (typeof err.code === 'number' ? err.code : -1) : 0;
      res(code === 0 ? 'ok' : code === 2 ? 'ameaca' : 'indisponivel');
    });
  });
}

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'painel-capas-'));

async function search(net, q, kind, opt = {}) {
  let items;
  q = cut(q); if (!q || !API[kind]) return { error: 'busca' };
  const urls = API[kind](q);
  // Todas as fontes ao mesmo tempo; depois os resultados são intercalados para variar as edições.
  const lists = await Promise.all(urls.map(async x => {
    const u = typeof x === 'string' ? x : x.url, o = typeof x === 'string' ? opt : Object.assign({}, opt, { body: x.body });
    try { return parse(u, JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, o)).toString('utf8')), kind); } catch (e) { return null; }
  }));
  if (lists.every(l => l === null)) return { error: 'rede' };
  if (kind === 'livro') { // segunda etapa: edições das duas obras mais relevantes da Open Library
    const works = [...new Set(lists.flat().filter(x => x && x.work).map(x => x.work))].slice(0, 2);
    const eds = await Promise.all(works.map(async w => { const u = `https://openlibrary.org${w}/editions.json?limit=40`;
      try { return parse(u, JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, opt)).toString('utf8'))); } catch (e) { return null; } }));
    lists.push(...eds.filter(Boolean));
  }
  const pool = lists.map(l => (l || []).slice()), mixed = [];
  while (pool.some(l => l.length)) for (const l of pool) if (l.length) mixed.push(l.shift());
  const seen = new Set(); items = mixed.filter(x => x.title && !seen.has(x.thumbUrl) && seen.add(x.thumbUrl)).slice(0, kind === 'livro' ? 60 : 36);
  const dir = tmpDir(); let blocked = 0, scan = 'indisponivel';
  try {
    const one = async (x, i) => {
      let b; try { b = await getBytes(net, x.thumbUrl, MAX_THUMB, IMG_HOST, opt); } catch (e) { if (e.message === 'host' || e.message === 'grande') blocked++; return null; }
      const type = magic(b); if (!type) { blocked++; return null; }
      const f = path.join(dir, i + '.img'); fs.writeFileSync(f, b); return { i, b, type, f };
    };
    const got = new Array(items.length); let next = 0;
    await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => { while (next < items.length) { const i = next++; got[i] = await one(items[i], i); } }));
    const ok = got.filter(Boolean);
    if (ok.length) {
      scan = await (opt.scan || defenderScan)(dir);
      if (scan === 'ameaca') { for (const g of ok) if ((await (opt.scan || defenderScan)(g.f)) !== 'ok') g.bad = true; scan = 'ok'; }
      for (const g of ok) if (!fs.existsSync(g.f)) g.bad = true; // o antivírus em tempo real pode ter apagado o arquivo
    }
    const res = ok.filter(g => !g.bad);
    blocked += ok.length - res.length;
    return { items: res.map(g => ({ title: items[g.i].title, sub: items[g.i].sub, thumb: new Uint8Array(g.b), type: g.type, full: items[g.i].full, thumbUrl: items[g.i].thumbUrl })), scan, blocked };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// Sugestões enquanto a pessoa digita o nome de um filme, série ou anime. Só texto (nome, ano e tipo),
// para responder rápido; o pôster da sugestão escolhida vem depois por fetchCover, com todas as verificações.
const SUG = {
  midia: q => [justwatch(q, ['MOVIE', 'SHOW']), `https://v3.sg.media-imdb.com/suggestion/titles/x/${enc(q)}.json`],
  anime: q => [justwatch(q, ['MOVIE', 'SHOW']), { url: 'https://graphql.anilist.co', body: JSON.stringify({ query: ANILIST, variables: { q } }) },
    `https://kitsu.io/api/edge/anime?filter%5Btext%5D=${enc(q)}&page%5Blimit%5D=10`]
};
const normT = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function suggest(net, q, kind, opt = {}) {
  q = cut(q, 80); const k = kind === 'anime' ? 'anime' : 'midia';
  if (q.length < 2) return { items: [] };
  const lists = await Promise.all(SUG[k](q).map(async x => {
    const u = typeof x === 'string' ? x : x.url, o = typeof x === 'string' ? opt : Object.assign({}, opt, { body: x.body });
    try { return parse(u, JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, o)).toString('utf8')), 'midia'); } catch (e) { return null; }
  }));
  if (lists.every(l => l === null)) return { error: 'rede' };
  // O JustWatch vem primeiro (nomes como saíram no Brasil); das outras fontes entra só o que ele não trouxe.
  const out = [], names = new Set(), slots = new Set();
  lists.forEach((l, n) => { for (const x of l || []) {
    if (k === 'anime') x.kind = 'anime';
    const nk = normT(x.title) + '|' + x.year, sk = x.kind + '|' + x.year;
    if (!x.title || names.has(nk) || (n > 0 && slots.has(sk) && k !== 'anime')) continue;
    names.add(nk); if (n === 0) slots.add(sk);
    out.push({ title: x.title, year: x.year || '', kind: x.kind || '', full: x.full, thumbUrl: x.thumbUrl });
  } });
  return { items: out.slice(0, 8) };
}

async function fetchCover(net, full, fallback, opt = {}) {
  let last = 'rede';
  for (const u of [full, fallback].filter(Boolean)) {
    let b; try { b = await getBytes(net, u, MAX_FULL, IMG_HOST, opt); } catch (e) { last = e.message === 'grande' ? 'grande' : e.message === 'host' ? 'bloqueado' : 'rede'; continue; }
    const type = magic(b); if (!type) { last = 'tipo'; continue; }
    const dir = tmpDir(), f = path.join(dir, 'capa.img');
    try {
      fs.writeFileSync(f, b);
      const scan = await (opt.scan || defenderScan)(f);
      if (scan === 'ameaca' || !fs.existsSync(f)) return { error: 'malware' };
      return { bytes: new Uint8Array(b), type, scan };
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  return { error: last };
}

// Imagem que a pessoa colou ou arrastou (por exemplo, copiada do Skoob): mesma checagem das capas baixadas.
async function scanBytes(buf, opt = {}) {
  const b = Buffer.from(buf || []); if (b.length > MAX_FULL) return { error: 'grande' };
  if (!magic(b)) return { error: 'tipo' };
  const dir = tmpDir(), f = path.join(dir, 'capa.img');
  try { fs.writeFileSync(f, b); const scan = await (opt.scan || defenderScan)(f); if (scan === 'ameaca' || !fs.existsSync(f)) return { error: 'malware' }; return { scan }; }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

module.exports = { API, search, suggest, scanBytes, fetchCover, parse, magic, getBytes, API_HOST, IMG_HOST };
