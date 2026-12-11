'use strict';
// Letterboxd: lê o feed RSS público do diário de um perfil (letterboxd.com/<usuário>/rss/).
// Envia só o nome de usuário, nunca senha. O Letterboxd não tem API aberta; o feed traz as entradas mais
// recentes do diário (cerca de 50), com nota, data em que o filme foi visto e o identificador do TMDB.
const { getBytes } = require('./covers');

const HOST = /^letterboxd\.com$/i;
const MAX_RSS = 3e6;

// Aceita "usuario", "@usuario" ou o endereço do perfil. Devolve '' se não parecer um nome do Letterboxd.
function userOf(raw) {
  let s = String(raw || '').trim();
  const m = s.match(/letterboxd\.com\/([^/?#\s]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, '');
  return /^[A-Za-z0-9_]{2,30}$/.test(s) ? s : '';
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s) {
  return String(s || '')
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
      return ENT[e.toLowerCase()] ?? all;
    }).trim();
}
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };

// Uma entrada por filme registrado no diário. Listas e outras entradas sem filme ficam de fora.
function parseRss(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const it = m[1], title = tag(it, 'letterboxd:filmTitle');
    if (!title) continue;
    const link = tag(it, 'link'), guid = tag(it, 'guid');
    const slug = (link.match(/letterboxd\.com\/[^/]+\/film\/([a-z0-9-]+)/i) || [])[1] || '';
    const year = +tag(it, 'letterboxd:filmYear') || 0;
    const r = parseFloat(tag(it, 'letterboxd:memberRating'));
    const date = tag(it, 'letterboxd:watchedDate');
    const tmdb = tag(it, 'tmdb:movieId');
    const desc = tag(it, 'description');
    const poster = (desc.match(/<img[^>]+src="(https:\/\/a\.ltrbxd\.com\/[^"]+)"/i) || [])[1] || '';
    out.push({
      guid: guid.slice(0, 120) || link.slice(0, 200),
      title: title.slice(0, 200),
      year: year > 1800 && year < 3000 ? year : 0,
      rating: r > 0 && r <= 5 ? Math.round(r * 2) / 2 : 0,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
      rewatch: /^yes$/i.test(tag(it, 'letterboxd:rewatch')),
      slug: slug.slice(0, 120),
      tmdb: /^\d{1,10}$/.test(tmdb) ? tmdb : '',
      poster: poster.slice(0, 500)
    });
  }
  return out;
}

async function fetchDiary(net, raw, opt = {}) {
  const user = userOf(raw);
  if (!user) return { error: 'usuario' };
  let b;
  try { b = await (opt.get || getBytes)(net, `https://letterboxd.com/${user}/rss/`, MAX_RSS, HOST, { timeout: 20000 }); }
  catch (e) {
    // 404: perfil inexistente ou privado. Outros códigos (403, 429, 503): o site recusou a leitura automática.
    if (e.message === 'http') return { error: e.status === 404 ? 'perfil' : 'recusado', status: e.status || 0 };
    return { error: e.message === 'tempo' ? 'tempo' : 'rede' };
  }
  const text = b.toString('utf8');
  if (!/<rss\b/i.test(text)) return { error: 'recusado', status: 200 };
  return { user, items: parseRss(text) };
}

// Pôster do feed em tamanho maior (o feed traz 230×345); o original fica de reserva.
function bigPoster(u) {
  return String(u || '').replace(/-0-\d+-0-\d+-crop/, '-0-600-0-900-crop');
}

module.exports = { userOf, parseRss, fetchDiary, bigPoster, decode };
