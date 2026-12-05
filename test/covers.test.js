// Testes da busca de capas sem internet: um "net" falso responde como os serviços reais.
const assert = require('assert');
const { EventEmitter } = require('events');
const C = require('../covers');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 2)]);
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

function fakeNet(routes) {
  const log = [];
  return { log, request({ url }) {
    const req = new EventEmitter(); let cur = url, aborted = false, sent = '';
    req.setHeader = () => {}; req.abort = () => { aborted = true; }; req.write = b => { sent += b; };
    const step = () => {
      log.push(sent ? cur + ' POST ' + sent : cur); const r = routes[cur];
      if (!r) { req.emit('error', new Error('net')); return; }
      if (r.redirect) { req.followRedirect = () => { cur = new URL(r.redirect, cur).href; setImmediate(step); }; req.emit('redirect', 302, 'GET', r.redirect); return; }
      const res = new EventEmitter(); res.statusCode = r.status || 200; res.headers = r.headers || {};
      req.emit('response', res); if (aborted) return;
      const body = Buffer.isBuffer(r.body) ? r.body : Buffer.from(JSON.stringify(r.body));
      for (let i = 0; i < body.length && !aborted; i += 16) res.emit('data', body.subarray(i, i + 16));
      if (!aborted) res.emit('end');
    };
    req.end = () => setImmediate(step);
    return req;
  } };
}

(async () => {
  // 1. leitura das respostas de cada serviço
  const gb = { items: [{ volumeInfo: { title: 'Torto Arado', authors: ['Itamar Vieira Junior'], publishedDate: '2019-08-01', imageLinks: { thumbnail: 'http://books.google.com/books/content?id=A1&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api' } } }, { volumeInfo: { title: 'Sem capa' } }] };
  const ol = { docs: [{ title: 'Torto arado', author_name: ['Itamar'], first_publish_year: 2019, cover_i: 123 }, { title: 'x', cover_i: 'javascript:1' }] };
  let p = C.parse('https://www.googleapis.com/books/v1/volumes?q=x', gb);
  assert.strictEqual(p.length, 1); assert.ok(p[0].thumbUrl.startsWith('https://books.google.com/') && !p[0].thumbUrl.includes('edge=curl')); assert.ok(p[0].full.includes('zoom=3'));
  p = C.parse('https://openlibrary.org/search.json?q=x', ol); assert.strictEqual(p.length, 1); assert.strictEqual(p[0].full, 'https://covers.openlibrary.org/b/id/123-L.jpg');
  p = C.parse('https://itunes.apple.com/search?term=x', { results: [{ trackName: 'Duna', releaseDate: '2021-10-21T00:00:00Z', primaryGenreName: 'Ficção', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/Video/abc/source/100x100bb.jpg' }] });
  assert.ok(p[0].full.endsWith('/600x900bb.jpg') && p[0].sub === '2021, Ficção');
  p = C.parse('https://api.tvmaze.com/search/shows?q=x', [{ show: { name: 'Ruptura', premiered: '2022-02-18', webChannel: { name: 'Apple TV+' }, image: { medium: 'http://static.tvmaze.com/m.jpg', original: 'https://static.tvmaze.com/o.jpg' } } }]);
  assert.strictEqual(p[0].thumbUrl, 'https://static.tvmaze.com/m.jpg');
  p = C.parse('https://api.jikan.moe/v4/anime?q=x', { data: [{ title: 'Sousou no Frieren', title_english: 'Frieren', year: 2023, type: 'TV', images: { jpg: { image_url: 'https://cdn.myanimelist.net/a.jpg', large_image_url: 'https://cdn.myanimelist.net/l.jpg' } } }] });
  assert.strictEqual(p[0].title, 'Frieren');
  assert.strictEqual(C.magic(PNG), 'image/png'); assert.strictEqual(C.magic(JPG), 'image/jpeg'); assert.strictEqual(C.magic(HTML), null);
  console.log('ok: leitura dos serviços e assinatura das imagens');

  // 2. busca de livro: uma capa boa, uma que não é imagem, uma que redireciona para um endereço desconhecido
  const q = 'torto arado';
  const routes = {
    [C.API.livro(q)[0]]: { body: { results: [{ kind: 'ebook', trackName: 'Edição brasileira', artistName: 'Itamar Vieira Junior', releaseDate: '2019-08-01T07:00:00Z', artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg' }] } },
    'https://is1-ssl.mzstatic.com/image/thumb/a/200x300bb.jpg': { body: JPG },
    [C.API.livro(q)[1]]: { body: { items: [
      { volumeInfo: { title: 'Boa', imageLinks: { thumbnail: 'https://books.google.com/books/content?id=1&zoom=1' } } },
      { volumeInfo: { title: 'Página HTML', imageLinks: { thumbnail: 'https://books.google.com/books/content?id=2&zoom=1' } } },
      { volumeInfo: { title: 'Desvio', imageLinks: { thumbnail: 'https://books.google.com/books/content?id=3&zoom=1' } } }] } },
    [C.API.livro(q)[4]]: { body: { docs: [{ title: 'Via redirecionamento', cover_i: 7 }] } },
    'https://books.google.com/books/content?id=1&zoom=1': { body: PNG },
    'https://books.google.com/books/content?id=2&zoom=1': { body: HTML },
    'https://books.google.com/books/content?id=3&zoom=1': { redirect: 'https://evil.example.com/x.png' },
    'https://covers.openlibrary.org/b/id/7-M.jpg': { redirect: 'https://ia800100.us.archive.org/view/7-M.jpg' },
    'https://ia800100.us.archive.org/view/7-M.jpg': { body: JPG }
  };
  const net = fakeNet(routes);
  let r = await C.search(net, q, 'livro', { scan: async () => 'ok' });
  assert.deepStrictEqual(r.items.map(x => x.title), ['Edição brasileira', 'Boa', 'Via redirecionamento'], 'fontes intercaladas');
  assert.strictEqual(r.items[0].sub, 'Itamar Vieira Junior, 2019'); assert.ok(r.items[0].full.endsWith('/600x900bb.jpg'));
  assert.strictEqual(r.blocked, 2); assert.strictEqual(r.scan, 'ok');
  assert.ok(!net.log.some(u => u.includes('evil.example.com')), 'nunca baixa de endereço desconhecido');
  console.log('ok: busca bloqueia arquivo que não é imagem e desvio para endereço desconhecido');

  // 3. antivírus encontra problema em uma das miniaturas
  r = await C.search(fakeNet(routes), q, 'livro', { scan: async f => f.endsWith('0.img') ? 'ameaca' : (/\.img$/.test(f) ? 'ok' : 'ameaca') });
  assert.deepStrictEqual(r.items.map(x => x.title), ['Boa', 'Via redirecionamento']); assert.strictEqual(r.blocked, 3);
  console.log('ok: miniatura apontada pelo antivírus fica de fora');
  // 3b. imagem colada pela pessoa
  assert.strictEqual((await C.scanBytes(new Uint8Array(JPG), { scan: async () => 'ok' })).scan, 'ok');
  assert.strictEqual((await C.scanBytes(new Uint8Array(HTML), { scan: async () => 'ok' })).error, 'tipo');
  assert.strictEqual((await C.scanBytes(new Uint8Array(PNG), { scan: async () => 'ameaca' })).error, 'malware');
  console.log('ok: imagem colada passa pela mesma checagem');
  // 3c. edições diferentes do mesmo livro pela Open Library, e limite de 60 opções
  { const q2 = 'Otelo', L = C.API.livro(q2), R = {};
    R[L[4]] = { body: { docs: [{ key: '/works/OL1W', title: 'Otelo', author_name: ['William Shakespeare'], cover_i: 10 }, { key: 'javascript:x', title: 'Ruim', cover_i: 11 }] } };
    R['https://openlibrary.org/works/OL1W/editions.json?limit=40'] = { body: { entries: [{ title: 'Otelo', publishers: ['Penguin-Companhia'], publish_date: '2017', covers: [20] }, { title: 'Otelo', covers: [-1] }, { title: 'Othello', publishers: ['Folger'], publish_date: 'May 1993', covers: [21, 22] }] } };
    const G = []; for (let k = 0; k < 40; k++) G.push({ volumeInfo: { title: 'Ed ' + k, imageLinks: { thumbnail: 'http://books.google.com/books/content?id=' + k + '&zoom=1' } } });
    R[L[1]] = { body: { items: G } }; R[L[2]] = { body: { items: G.map((g, k) => ({ volumeInfo: { title: 'Ed2 ' + k, imageLinks: { thumbnail: 'http://books.google.com/books/content?id=p' + k + '&zoom=1' } } })) } };
    for (const id of [10, 11, 20, 21]) R['https://covers.openlibrary.org/b/id/' + id + '-M.jpg'] = { body: JPG };
    const net2 = { request(o) { const u = typeof o === 'string' ? o : o.url; const hit = R[u] || (u.startsWith('https://books.google.com/') ? { body: JPG } : null); return fakeNet(hit ? { [u]: hit } : {}).request(o); } };
    const r2 = await C.search(net2, q2, 'livro', { scan: async () => 'ok' });
    const titles = r2.items.map(x => x.title + '|' + x.sub);
    assert.ok(titles.includes('Otelo|Penguin-Companhia, 2017'), 'edição brasileira da Open Library entra');
    assert.ok(titles.includes('Othello|Folger, 1993'), 'outra edição entra');
    assert.strictEqual(r2.items.length, 60, 'até 60 opções de capa');
  }
  console.log('ok: edições da Open Library e até 60 capas');

  // 4. imagem final: antivírus, desvio, tamanho
  const fr = { 'https://static.tvmaze.com/o.jpg': { body: JPG }, 'https://static.tvmaze.com/big.jpg': { headers: { 'content-length': '99999999' }, body: JPG }, 'https://static.tvmaze.com/r.jpg': { redirect: 'http://static.tvmaze.com/o.jpg' } };
  r = await C.fetchCover(fakeNet(fr), 'https://static.tvmaze.com/o.jpg', '', { scan: async () => 'ok' }); assert.strictEqual(r.type, 'image/jpeg'); assert.strictEqual(r.scan, 'ok');
  r = await C.fetchCover(fakeNet(fr), 'https://static.tvmaze.com/o.jpg', '', { scan: async () => 'ameaca' }); assert.strictEqual(r.error, 'malware');
  r = await C.fetchCover(fakeNet(fr), 'https://static.tvmaze.com/big.jpg', '', { scan: async () => 'ok' }); assert.strictEqual(r.error, 'grande');
  r = await C.fetchCover(fakeNet(fr), 'https://static.tvmaze.com/r.jpg', '', { scan: async () => 'ok' }); assert.strictEqual(r.error, 'bloqueado');
  r = await C.fetchCover(fakeNet(fr), 'https://evil.example.com/a.jpg', 'https://static.tvmaze.com/o.jpg', { scan: async () => 'ok' }); assert.strictEqual(r.type, 'image/jpeg');
  r = await C.fetchCover(fakeNet(fr), 'file:///C:/Windows/win.ini', '', { scan: async () => 'ok' }); assert.strictEqual(r.error, 'bloqueado');
  console.log('ok: imagem final passa pelo antivírus, limite de tamanho e só https');
  // 5. fontes novas de filmes, séries e animes
  const imdb = { d: [
    { l: 'Cidade de Deus', qid: 'movie', y: 2002, i: { imageUrl: 'https://m.media-amazon.com/images/M/abc@._V1_.jpg' } },
    { l: 'Cidade de Deus: A Luta Não Para', qid: 'tvSeries', y: 2024, i: { imageUrl: 'https://m.media-amazon.com/images/M/def@._V1_.jpg' } },
    { l: 'Making of', qid: 'video', y: 2003, i: { imageUrl: 'https://m.media-amazon.com/images/M/ghi@._V1_.jpg' } },
    { l: 'Fernando Meirelles', s: 'Diretor' }, { l: 'Sem pôster', qid: 'movie', y: 2023 }] };
  p = C.parse(C.API.filme('x')[1], imdb, 'filme');
  assert.deepStrictEqual(p.map(x => x.title), ['Cidade de Deus'], 'IMDb: só filmes com pôster na busca de filme');
  assert.strictEqual(p[0].sub, '2002, Filme'); assert.ok(p[0].thumbUrl.endsWith('._V1_SX300.jpg') && p[0].full.endsWith('._V1_SX900.jpg'));
  p = C.parse(C.API.serie('x')[2], imdb, 'serie'); assert.deepStrictEqual(p.map(x => x.sub), ['2024, Série'], 'IMDb: só séries na busca de série');
  const kitsu = { data: [{ attributes: { canonicalTitle: 'Sousou no Frieren', titles: { en: 'Frieren: Beyond Journey’s End', pt_br: 'Frieren e a Jornada para o Além' }, startDate: '2023-09-29', subtype: 'TV', posterImage: { small: 'https://media.kitsu.app/anime/1/small.jpeg', large: 'https://media.kitsu.app/anime/1/large.jpeg' } } }, { attributes: { canonicalTitle: 'Sem pôster' } }] };
  p = C.parse(C.API.anime('x')[1], kitsu, 'anime'); assert.strictEqual(p.length, 1); assert.strictEqual(p[0].title, 'Frieren e a Jornada para o Além', 'Kitsu: nome em português'); assert.strictEqual(p[0].sub, '2023, TV');
  const anilist = { data: { Page: { media: [{ title: { romaji: 'Sousou no Frieren', english: null }, seasonYear: 2023, format: 'TV', coverImage: { large: 'https://s4.anilist.co/m.jpg', extraLarge: 'https://s4.anilist.co/l.jpg' } }, { title: { romaji: 'x' }, coverImage: {} }] } } };
  p = C.parse('https://graphql.anilist.co', anilist, 'anime'); assert.strictEqual(p.length, 1); assert.strictEqual(p[0].title, 'Sousou no Frieren'); assert.strictEqual(p[0].full, 'https://s4.anilist.co/l.jpg');
  console.log('ok: leitura de IMDb, Kitsu e AniList');

  // 6. busca de anime nas três fontes, com a AniList por POST, e as mesmas checagens dos livros
  { const q3 = 'frieren', A = C.API.anime(q3), R = {};
    R[A[0]] = { body: { data: [{ title: 'Sousou no Frieren', year: 2023, type: 'TV', images: { jpg: { image_url: 'https://cdn.myanimelist.net/a.jpg', large_image_url: 'https://cdn.myanimelist.net/l.jpg' } } }] } };
    R[A[1]] = { body: { data: [{ attributes: { canonicalTitle: 'Frieren', titles: { pt_br: 'Frieren e a Jornada para o Além' }, posterImage: { small: 'https://media.kitsu.app/s.jpeg', large: 'https://media.kitsu.app/l.jpeg' } } }, { attributes: { canonicalTitle: 'Falso', posterImage: { small: 'https://media.kitsu.app/falso.jpeg' } } }] } };
    R[new URL(A[2].url).href] = { body: anilist };
    R['https://cdn.myanimelist.net/a.jpg'] = { body: JPG }; R['https://media.kitsu.app/s.jpeg'] = { body: PNG };
    R['https://media.kitsu.app/falso.jpeg'] = { body: HTML }; R['https://s4.anilist.co/m.jpg'] = { redirect: 'https://evil.example.com/m.jpg' };
    const net3 = fakeNet(R);
    const r3 = await C.search(net3, q3, 'anime', { scan: async () => 'ok' });
    assert.deepStrictEqual(r3.items.map(x => x.title), ['Sousou no Frieren', 'Frieren e a Jornada para o Além']);
    assert.strictEqual(r3.blocked, 2, 'arquivo que não é imagem e desvio de endereço ficam de fora');
    const post = net3.log.find(u => u.startsWith('https://graphql.anilist.co/ POST '));
    assert.ok(post && JSON.parse(post.split(' POST ')[1]).variables.q === q3, 'AniList recebe só o nome buscado');
    assert.ok(!net3.log.some(u => u.includes('evil.example.com')));
    const r4 = await C.search(fakeNet(R), q3, 'anime', { scan: async f => /\.img$/.test(f) && f.endsWith('1.img') ? 'ameaca' : (/\.img$/.test(f) ? 'ok' : 'ameaca') });
    assert.deepStrictEqual(r4.items.map(x => x.title), ['Sousou no Frieren'], 'pôster apontado pelo antivírus fica de fora');
  }
  const jw = { data: { popularTitles: { edges: [
    { node: { objectType: 'MOVIE', content: { title: 'Cidade de Deus', originalReleaseYear: 2002, posterUrl: '/poster/8707498/{profile}/cidade-de-deus.{format}' } } },
    { node: { objectType: 'MOVIE', content: { title: 'Desvio', posterUrl: '//evil.example.com/{profile}/x.{format}' } } },
    { node: { objectType: 'SHOW', content: { title: 'Sem pôster', posterUrl: null } } }] } } };
  p = C.parse('https://apis.justwatch.com/graphql', jw, 'filme');
  assert.strictEqual(p.length, 1, 'JustWatch: endereço de pôster fora do padrão é ignorado');
  assert.strictEqual(p[0].thumbUrl, 'https://images.justwatch.com/poster/8707498/s276/cidade-de-deus.jpg'); assert.strictEqual(p[0].sub, '2002, Filme');
  { const q4 = 'cidade de deus', F = C.API.filme(q4), R = {};
    assert.ok(JSON.parse(F[0].body).variables.f.searchQuery === q4 && JSON.parse(F[0].body).variables.f.objectTypes[0] === 'MOVIE');
    R[F[0].url] = { body: jw }; R['https://images.justwatch.com/poster/8707498/s276/cidade-de-deus.jpg'] = { body: JPG };
    R[F[1]] = { body: imdb }; R['https://m.media-amazon.com/images/M/abc@._V1_SX300.jpg'] = { body: JPG };
    const r5 = await C.search(fakeNet(R), q4, 'filme', { scan: async () => 'ok' });
    assert.deepStrictEqual(r5.items.map(x => x.title + '|' + x.sub), ['Cidade de Deus|2002, Filme', 'Cidade de Deus|2002, Filme'], 'JustWatch e IMDb intercalados');
    delete R[F[0].url];
    const r6 = await C.search(fakeNet(R), q4, 'filme', { scan: async () => 'ok' });
    assert.strictEqual(r6.items.length, 1, 'uma fonte fora do ar não derruba a busca');
    r = await C.fetchCover(fakeNet({ 'https://m.media-amazon.com/images/M/abc@._V1_SX900.jpg': { body: JPG } }), r5.items[1].full, '', { scan: async () => 'ameaca' });
    assert.strictEqual(r.error, 'malware');
  }
  console.log('ok: filmes, séries e animes com as mesmas checagens das capas de livro');
  // 7. sugestões enquanto digita: só o texto, sem baixar nenhuma imagem
  { const q5 = 'interestelar', R = {}, jwS = { data: { popularTitles: { edges: [
      { node: { objectType: 'MOVIE', content: { title: 'Interestelar', originalReleaseYear: 2014, posterUrl: '/poster/1/{profile}/interstellar.{format}' } } },
      { node: { objectType: 'SHOW', content: { title: 'Interestelar: a série', originalReleaseYear: 2030, posterUrl: '/poster/2/{profile}/x.{format}' } } }] } } };
    R['https://apis.justwatch.com/graphql'] = { body: jwS };
    R['https://v3.sg.media-imdb.com/suggestion/titles/x/' + encodeURIComponent(q5) + '.json'] = { body: { d: [
      { l: 'Interstellar', qid: 'movie', y: 2014, i: { imageUrl: 'https://m.media-amazon.com/images/M/i@._V1_.jpg' } },
      { l: 'The Science of Interstellar', qid: 'movie', y: 2015, i: { imageUrl: 'https://m.media-amazon.com/images/M/s@._V1_.jpg' } }] } };
    const n5 = fakeNet(R), s5 = await C.suggest(n5, q5, 'midia');
    assert.deepStrictEqual(s5.items.map(x => [x.title, x.year, x.kind]), [['Interestelar', '2014', 'filme'], ['Interestelar: a série', '2030', 'serie'], ['The Science of Interstellar', '2015', 'filme']], 'nome do JustWatch primeiro, sem repetir o mesmo filme do IMDb');
    assert.ok(n5.log.every(u => /justwatch|media-imdb\.com\/suggestion/.test(u)), 'nenhuma imagem é baixada nas sugestões');
    assert.ok(s5.items[0].full.startsWith('https://images.justwatch.com/'));
    assert.deepStrictEqual((await C.suggest(fakeNet({}), 'a', 'midia')).items, [], 'menos de duas letras não busca');
    assert.strictEqual((await C.suggest(fakeNet({}), q5, 'midia')).error, 'rede');
    const R6 = {}; R6['https://apis.justwatch.com/graphql'] = { body: jwS };
    const s6 = await C.suggest(fakeNet(R6), q5, 'anime'); assert.ok(s6.items.every(x => x.kind === 'anime'), 'na busca de anime tudo vira anime');
  }
  console.log('ok: sugestões de títulos enquanto digita');
  console.log('TODOS OS TESTES PASSARAM');
})().catch(e => { console.error('FALHOU', e); process.exit(1); });
