// Leitura do feed do Letterboxd, sem rede: o feed de exemplo é fictício.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const lb = require('../letterboxd');

const RSS = `<?xml version="1.0" encoding="utf-8"?><rss version="2.0" xmlns:letterboxd="https://letterboxd.com" xmlns:tmdb="https://themoviedb.org"><channel><title>Letterboxd - Exemplo</title>
<item><title>Filme A, 2014 - ★★★½</title><link>https://letterboxd.com/exemplo/film/filme-a/</link><guid isPermaLink="false">letterboxd-review-111</guid>
<letterboxd:watchedDate>2026-12-01</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch><letterboxd:filmTitle>Filme A &amp; Cia</letterboxd:filmTitle><letterboxd:filmYear>2014</letterboxd:filmYear><letterboxd:memberRating>3.5</letterboxd:memberRating><tmdb:movieId>244786</tmdb:movieId>
<description><![CDATA[ <p><img src="https://a.ltrbxd.com/resized/film-poster/1/1/1/111-filme-a-0-230-0-345-crop.jpg?v=1"/></p> ]]></description></item>
<item><title>Lista</title><link>https://letterboxd.com/exemplo/list/x/</link><guid>letterboxd-list-9</guid></item>
<item><title>Filme B</title><link>https://letterboxd.com/exemplo/film/filme-b/1/</link><guid>letterboxd-watch-222</guid><letterboxd:watchedDate>2026-12-05</letterboxd:watchedDate><letterboxd:rewatch>Yes</letterboxd:rewatch><letterboxd:filmTitle>Filme B</letterboxd:filmTitle><letterboxd:filmYear>1962</letterboxd:filmYear></item>
</channel></rss>`;

test('nome de usuário: aceita nome, @nome e endereço do perfil', () => {
  assert.equal(lb.userOf('exemplo'), 'exemplo');
  assert.equal(lb.userOf('@exemplo_1'), 'exemplo_1');
  assert.equal(lb.userOf('https://letterboxd.com/exemplo/films/'), 'exemplo');
  assert.equal(lb.userOf('exemplo/../x'), '');
  assert.equal(lb.userOf('a b'), '');
});

test('feed: traz só filmes, com nota, data, ano, tmdb e pôster', () => {
  const it = lb.parseRss(RSS);
  assert.equal(it.length, 2);
  assert.deepEqual(it[0], { guid: 'letterboxd-review-111', title: 'Filme A & Cia', year: 2014, rating: 3.5, date: '2026-12-01', rewatch: false, slug: 'filme-a', tmdb: '244786', poster: 'https://a.ltrbxd.com/resized/film-poster/1/1/1/111-filme-a-0-230-0-345-crop.jpg?v=1' });
  assert.equal(it[1].rewatch, true); assert.equal(it[1].rating, 0); assert.equal(it[1].slug, 'filme-b');
  assert.equal(lb.bigPoster(it[0].poster), 'https://a.ltrbxd.com/resized/film-poster/1/1/1/111-filme-a-0-600-0-900-crop.jpg?v=1');
});

test('busca: só letterboxd.com, e erros viram mensagens conhecidas', async () => {
  let asked = null;
  const ok = await lb.fetchDiary(null, 'exemplo', { get: async (net, url, max, host) => { asked = { url, host }; return Buffer.from(RSS); } });
  assert.equal(asked.url, 'https://letterboxd.com/exemplo/rss/');
  assert.ok(asked.host.test('letterboxd.com') && !asked.host.test('evil.com'));
  assert.equal(ok.items.length, 2);
  assert.deepEqual(await lb.fetchDiary(null, 'a b'), { error: 'usuario' });
  const http = st => async () => { const e = new Error('http'); e.status = st; throw e; };
  assert.deepEqual(await lb.fetchDiary(null, 'x1', { get: http(404) }), { error: 'perfil', status: 404 });
  assert.deepEqual(await lb.fetchDiary(null, 'x1', { get: http(403) }), { error: 'recusado', status: 403 });
  assert.deepEqual(await lb.fetchDiary(null, 'x1', { get: async () => Buffer.from('<html>Just a moment...</html>') }), { error: 'recusado', status: 200 });
  assert.deepEqual(await lb.fetchDiary(null, 'x1', { get: async () => { throw new Error('tempo'); } }), { error: 'tempo' });
});
