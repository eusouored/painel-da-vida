'use strict';
// Busca de capas e pôsteres. Consulta o termo da busca e usa códigos dos catálogos para completar os dados.
// Cada imagem passa pelas seguintes verificações:
// endereço conhecido e com https, tamanho máximo, assinatura de arquivo de imagem, antivírus do Windows e,
// na janela, a imagem é redesenhada antes de ser guardada.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');

const enc = encodeURIComponent;
const ANILIST = 'query($q:String){Page(perPage:15){media(search:$q,type:ANIME,isAdult:false){title{romaji english}seasonYear format coverImage{large extraLarge}}}}';
const JUSTWATCH = 'query($c:Country!,$l:Language!,$f:TitleFilter){popularTitles(country:$c,first:15,filter:$f){edges{node{objectType content(country:$c,language:$l){title originalReleaseYear posterUrl runtime shortDescription}}}}}';
const justwatch = (q, types) => ({ url: 'https://apis.justwatch.com/graphql', body: JSON.stringify({ query: JUSTWATCH, variables: { c: 'BR', l: 'pt-BR', f: { searchQuery: q, objectTypes: types } } }) });
const API = {
  // Livros: Apple Books do Brasil (edições nacionais), Google Books (duas páginas gerais e uma só em português)
  // e Open Library (obras; depois as edições das duas obras mais relevantes, que trazem capas de edições diferentes).
  livro: q => [`https://itunes.apple.com/search?term=${enc(q)}&country=br&media=ebook&entity=ebook&limit=50`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc(q)}&maxResults=40&printType=books`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc(q)}&maxResults=40&startIndex=40&printType=books`,
    `https://www.googleapis.com/books/v1/volumes?q=${enc('intitle:"' + q.replace(/"/g, '') + '"')}&maxResults=40&printType=books&langRestrict=pt`,
    `https://openlibrary.org/search.json?q=${enc(q)}&limit=20&fields=key,title,author_name,first_publish_year,cover_i,language&lang=pt`],
  manga: q => [...API.livro(q),
    `https://kitsu.app/api/edge/manga?filter%5Btext%5D=${enc(q)}&page%5Blimit%5D=20`,
    `https://api.jikan.moe/v4/manga?q=${enc(q)}&limit=25&sfw=true`],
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
const APPLE_BOOKS_HOST = /^books\.apple\.com$/i;
const API_HOST = /^(www\.googleapis\.com|openlibrary\.org|itunes\.apple\.com|api\.tvmaze\.com|api\.jikan\.moe|v3\.sg\.media-imdb\.com|kitsu\.io|kitsu\.app|graphql\.anilist\.co|apis\.justwatch\.com)$/i;
const IMG_HOST = /^(books\.google\.com|books\.googleusercontent\.com|covers\.openlibrary\.org|archive\.org|ia\d+\.us\.archive\.org|is\d+-ssl\.mzstatic\.com|static\.tvmaze\.com|cdn\.myanimelist\.net|m\.media-amazon\.com|media\.kitsu\.app|media\.kitsu\.io|s4\.anilist\.co|images\.justwatch\.com)$/i;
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
const positiveInt = v => Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined;
const isPortuguese = code => /^(pt(?:[-_]br|[-_]pt)?|por)$/i.test(code || '');
const IMDB_KIND = { filme: { movie: 'Filme', tvMovie: 'Filme de TV' }, serie: { tvSeries: 'Série', tvMiniSeries: 'Minissérie' } };
const imdbSize = (u, w) => /\._V1_[^/]*\.jpg$/i.test(u) ? u.replace(/\._V1_[^/]*\.jpg$/i, `._V1_SX${w}.jpg`) : u;
const openLibraryCover = id => ({
  thumbUrl: id ? `https://covers.openlibrary.org/b/id/${id}-M.jpg` : '',
  full: id ? `https://covers.openlibrary.org/b/id/${id}-L.jpg` : ''
});
function parse(url, j, kind) {
  const out = [];
  if (/googleapis\.com/.test(url)) for (const it of (j && j.items) || []) {
    const v = it.volumeInfo || {}, il = v.imageLinks || {}, th = il.thumbnail || il.smallThumbnail;
    if (!th && !positiveInt(v.pageCount) && !v.authors?.length) continue;
    const t = https(th).replace(/&edge=curl/, ''), author = cut((v.authors || []).join(', '));
    out.push({ title: cut(v.title), author, pages: positiveInt(v.pageCount), portuguese: isPortuguese(v.language),
      sub: cut([author, (v.publishedDate || '').slice(0, 4)].filter(Boolean).join(', ')), thumbUrl: t, full: t.replace(/zoom=\d/, 'zoom=3') });
  }
  if (/openlibrary\.org/.test(url)) for (const d of (j && j.docs) || []) {
    const id = positiveInt(d.cover_i), author = cut((d.author_name || []).join(', '));
    if (!id && !author && !d.key) continue;
    out.push({ title: cut(d.title), author, portuguese: d.language?.length === 1 && isPortuguese(d.language[0]),
      sub: cut([author, d.first_publish_year].filter(Boolean).join(', ')), ...openLibraryCover(id),
      work: /^\/works\/OL\d+W$/.test(d.key || '') ? d.key : '' });
  }
  if (/openlibrary\.org\/works\/OL\d+W\/editions\.json/.test(url)) for (const e of (j && j.entries) || []) {
    const id = (e.covers || []).find(positiveInt), pages = positiveInt(e.number_of_pages);
    if (!id && !pages) continue;
    out.push({ title: cut(e.title), pages, portuguese: (e.languages || []).some(l => isPortuguese(l.key?.split('/').pop())),
      sub: cut([(e.publishers || [])[0], String(e.publish_date || '').match(/\d{4}/)?.[0]].filter(Boolean).join(', ')), ...openLibraryCover(id) });
  }
  if (/itunes\.apple\.com/.test(url)) for (const r of (j && j.results) || []) {
    const a = r.artworkUrl100; if (!a) continue;
    const book = r.kind === 'ebook' || /media=ebook/.test(url);
    out.push({ title: cut(r.trackName || r.collectionName), author: cut(r.artistName), pages: positiveInt(r.pageCount), portuguese: isPortuguese(r.language), appleId: book && /^\d{1,18}$/.test(String(r.trackId)) ? String(r.trackId) : undefined, sub: cut((book ? [r.artistName, (r.releaseDate || '').slice(0, 4)] : [(r.releaseDate || '').slice(0, 4), r.primaryGenreName]).filter(Boolean).join(', ')), thumbUrl: https(a).replace(/\/\d+x\d+bb\.(jpg|png)$/, '/200x300bb.jpg'), full: https(a).replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x900bb.jpg') });
  }
  if (/tvmaze\.com/.test(url)) for (const x of Array.isArray(j) ? j : []) {
    const s = x.show || {}, im = s.image || {}; if (!im.medium) continue;
    out.push({ title: cut(s.name), sub: cut([(s.premiered || '').slice(0, 4), (s.network && s.network.name) || (s.webChannel && s.webChannel.name) || ''].filter(Boolean).join(', ')), thumbUrl: https(im.medium), full: https(im.original || im.medium), kind: 'serie', year: (s.premiered || '').slice(0, 4) });
  }
  if (/jikan\.moe/.test(url)) for (const a of (j && j.data) || []) {
    const im = (a.images && a.images.jpg) || {}; if (!im.image_url) continue;
    if (kind === 'manga') {
      const author = cut((a.authors || []).map(x => x.name).filter(Boolean).join(', '));
      const pt = (a.titles || []).find(x => /^portugu[eê]s(?:e)?$/i.test(x.type));
      out.push({ title: cut(pt?.title || a.title_english || a.title), author, portuguese: !!pt,
        sub: cut([author, 'MyAnimeList'].filter(Boolean).join(' · ')), thumbUrl: https(im.image_url), full: https(im.large_image_url || im.image_url) });
      continue;
    }
    out.push({ title: cut(a.title_english || a.title), sub: cut([a.year || '', a.type || ''].filter(Boolean).join(', ')), thumbUrl: https(im.image_url), full: https(im.large_image_url || im.image_url), kind: 'anime', year: String(a.year || '') });
  }
  if (/media-imdb\.com/.test(url)) for (const d of (j && j.d) || []) {
    const ok = IMDB_KIND[kind] || Object.assign({}, IMDB_KIND.filme, IMDB_KIND.serie), im = d.i && d.i.imageUrl;
    if (!im || !ok[d.qid]) continue;
    out.push({ title: cut(d.l), sub: cut([d.y, ok[d.qid]].filter(Boolean).join(', ')), thumbUrl: imdbSize(https(im), 300), full: imdbSize(https(im), 900), kind: IMDB_KIND.filme[d.qid] ? 'filme' : 'serie', year: String(d.y || '') });
  }
  if (/kitsu\.(io|app)/.test(url)) for (const a of (j && j.data) || []) {
    const at = a.attributes || {}, im = at.posterImage || {}, t = at.titles || {}; if (!im.small && !im.medium) continue;
    if (kind === 'manga') {
      const localized = t.pt_br || t.pt_pt || t.pt;
      out.push({ title: cut(localized || at.canonicalTitle || t.en || t.en_jp), portuguese: !!localized, sub: 'Kitsu',
        thumbUrl: https(im.small || im.medium), full: https(im.large || im.original || im.medium || im.small) });
      continue;
    }
    out.push({ title: cut(t.pt_br || t.en || at.canonicalTitle || t.en_jp), sub: cut([(at.startDate || '').slice(0, 4), at.subtype || ''].filter(Boolean).join(', ')), thumbUrl: https(im.small || im.medium), full: https(im.large || im.original || im.medium || im.small), kind: 'anime', year: (at.startDate || '').slice(0, 4) });
  }
  if (/anilist\.co/.test(url)) for (const m of (j && j.data && j.data.Page && j.data.Page.media) || []) {
    const c = m.coverImage || {}, t = m.title || {}; if (!c.large) continue;
    out.push({ title: cut(t.english || t.romaji), sub: cut([m.seasonYear || '', m.format || ''].filter(Boolean).join(', ')), thumbUrl: https(c.large), full: https(c.extraLarge || c.large), kind: 'anime', year: String(m.seasonYear || '') });
  }
  if (/justwatch\.com/.test(url)) for (const e of (j && j.data && j.data.popularTitles && j.data.popularTitles.edges) || []) {
    const n = e.node || {}, c = n.content || {}, m = /^\/poster\/(\d+)\/\{profile\}\/([a-z0-9-]+)\.\{format\}$/.exec(c.posterUrl || '');
    if (!m && (kind !== 'midia' || c.posterUrl)) continue;
    const img = size => m ? `https://images.justwatch.com/poster/${m[1]}/${size}/${m[2]}.jpg` : '';
    out.push({ title: cut(c.title), synopsis: typeof c.shortDescription === 'string' ? cut(c.shortDescription, 1600) : undefined,
      runtime: n.objectType === 'MOVIE' ? positiveInt(c.runtime) : undefined, sub: cut([c.originalReleaseYear || '', n.objectType === 'SHOW' ? 'Série' : n.objectType === 'MOVIE' ? 'Filme' : ''].filter(Boolean).join(', ')), thumbUrl: img('s276'), full: img('s718'), kind: n.objectType === 'SHOW' ? 'serie' : 'filme', year: String(c.originalReleaseYear || '') });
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
    const finish = () => { done = true; clearTimeout(tm); opt.signal?.removeEventListener('abort', cancel); };
    const fail = e => { if (done) return; finish(); try { req && req.abort(); } catch (_) { /* já encerrado */ } reject(e); };
    const cancel = () => fail(new Error('cancelado'));
    const tm = setTimeout(() => fail(new Error('tempo')), opt.timeout || 20000);
    if (opt.signal?.aborted) return cancel();
    opt.signal?.addEventListener('abort', cancel, { once: true });
    try {
      req = net.request({ url: u.href, method: opt.body ? 'POST' : 'GET', redirect: 'manual', useSessionCookies: false, credentials: 'omit' });
      req.setHeader('User-Agent', 'PainelDaVida/1.0 (aplicativo pessoal)');
      if (opt.body) { req.setHeader('Content-Type', 'application/json'); req.setHeader('Accept', 'application/json'); }
      req.on('redirect', (code, method, to) => {
        if (done) return;
        let n; try { n = new URL(to, u); } catch (e) { fail(new Error('host')); return; }
        if (++hops > 4 || !okUrl(n)) { fail(new Error('host')); return; }
        u = n;
        req.followRedirect();
      });
      req.on('response', res => {
        if (res.statusCode < 200 || res.statusCode >= 300) { fail(new Error('http')); return; }
        const len = +String(res.headers['content-length'] || 0); if (len > max) { fail(new Error('grande')); return; }
        const chunks = []; let n = 0;
        res.on('data', c => { if (done) return; n += c.length; if (n > max) { fail(new Error('grande')); return; } chunks.push(c); });
        res.on('end', () => { if (done) return; finish(); resolve(Buffer.concat(chunks)); });
        res.on('error', () => fail(new Error('rede')));
      });
      req.on('error', () => fail(new Error('rede')));
      if (opt.body) req.write(opt.body);
      req.end();
    } catch (e) { fail(e); }
  });
}

// Compartilha apenas respostas prontas. Cada busca mantém seu próprio cancelamento.
const appleDetailsCache = new WeakMap();
async function appleBookDetails(net, id, opt = {}) {
  if (opt.signal?.aborted || typeof id !== 'string' || !/^\d{1,18}$/.test(id)) return {};
  let cache = appleDetailsCache.get(net);
  if (!cache) { cache = new Map(); appleDetailsCache.set(net, cache); }
  const now = Date.now(), hit = cache.get(id);
  if (hit && hit.until > now) return { ...hit.value };
  if (hit) cache.delete(id);
  try {
    const html = (await getBytes(net, `https://books.apple.com/br/book/id${id}`, MAX_JSON, APPLE_BOOKS_HOST, { timeout: 5000, ...opt })).toString('utf8');
    for (const match of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      let book;
      try { book = JSON.parse(match[1]); } catch (e) { continue; }
      if (book?.['@type'] !== 'Book') continue;
      const pages = positiveInt(book.numberOfPages);
      const value = { ...(pages ? { pages } : {}), portuguese: isPortuguese(book.inLanguage), appleChecked: true };
      if (opt.signal?.aborted) return {};
      cache.set(id, { value: { ...value }, until: Date.now() + 5 * 60 * 1000 });
      while (cache.size > 128) cache.delete(cache.keys().next().value);
      return value;
    }
  } catch (e) { /* A pesquisa continua com os dados disponíveis. */ }
  return {};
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
  const requests = urls.map(async x => {
    const u = typeof x === 'string' ? x : x.url;
    const o = typeof x === 'string' ? { ...(kind === 'manga' ? { timeout: 6000 } : {}), ...opt } : { ...opt, body: x.body };
    try { return parse(u, JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, o)).toString('utf8')), kind); } catch (e) { return null; }
  });
  const reading = kind === 'livro' || kind === 'manga';
  // Cada catálogo pode enriquecer seus resultados enquanto os demais respondem.
  const editions = reading ? requests.map(async (request, index) => {
    const rows = await request;
    if (!rows || opt.signal?.aborted) return [];
    if (index === 0) {
      await Promise.all(rows.slice(0, 6).map(async item => {
        if (item.appleId) Object.assign(item, await appleBookDetails(net, item.appleId, opt));
      }));
    }
    const works = new Map();
    for (const x of rows) if (x.work && !works.has(x.work)) works.set(x.work, x.author);
    return Promise.all([...works].slice(0, 2).map(async ([work, author]) => {
      const u = `https://openlibrary.org${work}/editions.json?limit=40`;
      try { return parse(u, JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, opt)).toString('utf8'))).map(x => ({ ...x, author })); }
      catch { return null; }
    }));
  }) : [];
  const lists = await Promise.all(requests);
  if (lists.every(l => l === null)) return { error: 'rede' };
  lists.push(...(await Promise.all(editions)).flat().filter(Boolean));
  const pool = lists.map(l => (l || []).slice()), mixed = [];
  while (pool.some(l => l.length)) for (const l of pool) if (l.length) mixed.push(l.shift());
  if (reading) mixed.sort((a, b) => Number(!!b.portuguese) - Number(!!a.portuguese));
  const seen = new Set();
  items = mixed.filter(x => {
    const key = x.thumbUrl || JSON.stringify([x.title, x.author, x.pages, x.kind, x.year]);
    return x.title && !seen.has(key) && seen.add(key);
  }).slice(0, reading ? 60 : 36);
  // A lista curta compartilha a ordenação e a validação de capas da busca completa.
  if (reading && opt.suggestions) {
    if (!items.length && lists.includes(null)) return { error: 'parcial' };
    return { items: items.slice(0, kind === 'manga' ? 24 : 8) };
  }
  const { images, scan, blocked } = await scanThumbnails(net, items.map(x => x.thumbUrl), opt);
  return { items: items.flatMap((x, i) => {
    const image = images.get(i);
    if (x.thumbUrl && !image) return [];
    return [{ title: x.title, sub: x.sub, author: x.author, pages: x.pages, kind: x.kind, runtime: x.runtime,
      synopsis: x.synopsis, full: x.full, thumbUrl: x.thumbUrl, appleId: x.appleId, appleChecked: x.appleChecked, ...image }];
  }), scan, blocked };
}

async function scanThumbnails(net, urls, opt = {}) {
  if (!urls.some(Boolean)) return { images: new Map(), blocked: 0, scan: 'indisponivel' };
  const dir = tmpDir(); let blocked = 0, scan = 'indisponivel';
  try {
    const one = async (url, i) => {
      if (!url) return null;
      let b; try { b = await getBytes(net, url, MAX_THUMB, IMG_HOST, opt); } catch (e) { if (e.message === 'host' || e.message === 'grande') blocked++; return null; }
      const type = magic(b); if (!type) { blocked++; return null; }
      const f = path.join(dir, i + '.img'); fs.writeFileSync(f, b); return { i, b, type, f };
    };
    const got = new Array(urls.length); let next = 0;
    await Promise.all(Array.from({ length: Math.min(8, urls.length) }, async () => { while (next < urls.length) { const i = next++; got[i] = await one(urls[i], i); } }));
    opt.signal?.throwIfAborted();
    const ok = got.filter(Boolean);
    if (ok.length) {
      scan = await (opt.scan || defenderScan)(dir);
      opt.signal?.throwIfAborted();
      if (scan === 'ameaca') { for (const g of ok) if ((await (opt.scan || defenderScan)(g.f)) !== 'ok') g.bad = true; scan = 'ok'; }
      for (const g of ok) if (!fs.existsSync(g.f)) g.bad = true; // o antivírus em tempo real pode ter apagado o arquivo
    }
    const images = new Map(ok.filter(g => !g.bad).map(g => [g.i, { thumb: new Uint8Array(g.b), type: g.type }]));
    blocked += ok.length - images.size;
    return { images, scan, blocked };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

async function previews(net, urls, opt = {}) {
  const { images } = await scanThumbnails(net, urls, { timeout: 5000, ...opt });
  return urls.map((_, i) => images.get(i) || null);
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
  if (kind === 'livro' || kind === 'manga') return search(net, q, kind, { timeout: kind === 'manga' ? 3000 : 4500, ...opt, suggestions: true });
  const lists = await Promise.all(SUG[k](q).map(async x => {
    const u = typeof x === 'string' ? x : x.url, o = typeof x === 'string' ? opt : Object.assign({}, opt, { body: x.body });
    try {
      const json = JSON.parse((await getBytes(net, u, MAX_JSON, API_HOST, o)).toString('utf8'));
      const rows = json?.data?.popularTitles?.edges ?? json?.data?.Page?.media ?? json?.d ?? json?.data;
      if (!Array.isArray(rows)) return null;
      const items = parse(u, json, 'midia');
      return !items.length && json.errors?.length ? null : items;
    } catch (e) { return null; }
  }));
  if (lists.every(l => l === null)) return { error: 'rede' };
  // O JustWatch vem primeiro (nomes como saíram no Brasil); das outras fontes entra só o que ele não trouxe.
  const out = [], names = new Set(), slots = new Set();
  lists.forEach((l, n) => { for (const x of l || []) {
    if (k === 'anime') x.kind = 'anime';
    const nk = normT(x.title) + '|' + x.year, sk = x.kind + '|' + x.year;
    if (!x.title || names.has(nk) || (n > 0 && slots.has(sk) && k !== 'anime')) continue;
    names.add(nk); if (n === 0) slots.add(sk);
    out.push({ title: x.title, year: x.year || '', kind: x.kind || '', runtime: x.runtime, synopsis: x.synopsis, full: x.full, thumbUrl: x.thumbUrl });
  } });
  if (!out.length && lists.includes(null)) return { error: 'parcial' };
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

module.exports = { API, appleBookDetails, search, suggest, previews, scanBytes, fetchCover, parse, magic, getBytes, API_HOST, IMG_HOST };
