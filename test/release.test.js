'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { release } = require('../scripts/release');
const { version } = require('../package.json');

const tag = 'v' + version;
const env = {
  GITHUB_REPOSITORY: 'exemplo/painel',
  GITHUB_EVENT_NAME: 'push',
  GITHUB_REF: 'refs/tags/' + tag,
  GITHUB_SHA: 'a'.repeat(40)
};

// A simulação nunca usa o executável gh nem a rede.
function github(tags = [], sha = env.GITHUB_SHA) {
  const writes = [];
  function gh(...args) {
    if (args[0] !== 'api') return writes.push(args);
    if (args[1].endsWith('/commits/' + tag)) return sha + '\n';
    assert.equal(args[1], 'repos/exemplo/painel/releases?per_page=100');
    assert.ok(args.includes('--paginate'));
    return tags.join('\n');
  }
  return { gh, writes };
}

test('uma release existente encerra o fluxo com sucesso antes do build', () => {
  const { gh, writes } = github(['v0.1.0', tag]);
  assert.equal(release('plan', env, gh).publish, false);
  assert.deepEqual(writes, []);
});

test('uma versão publicada durante o build também fica intacta', () => {
  const tags = [];
  const { gh, writes } = github(tags);
  assert.equal(release('plan', env, gh).publish, true);
  tags.push(tag);
  assert.equal(release('publish', env, gh).publish, false);
  assert.deepEqual(writes, []);
});

test('execução manual só consulta, mesmo quando ainda não há release', () => {
  const manual = { ...env, GITHUB_EVENT_NAME: 'workflow_dispatch' };
  const { gh, writes } = github();
  assert.equal(release('plan', manual, gh).publish, false);
  assert.throws(() => release('publish', manual, gh), /permitida apenas/);
  assert.deepEqual(writes, []);
});

test('falha de consulta, tag divergente ou movida impedem publicação', () => {
  const { gh, writes } = github([], 'b'.repeat(40));
  for (const phase of ['plan', 'publish']) {
    assert.throws(() => release(phase, env, () => { throw Error('API indisponível'); }), /API indisponível/);
    assert.throws(() => release(phase, { ...env, GITHUB_REF: 'refs/tags/v0.0.0-invalida' }, gh), /permitida apenas/);
  }
  assert.throws(() => release('publish', env, gh), /mudou/);
  assert.deepEqual(writes, []);
});

test('uma tag nova gera uma única criação com os três arquivos e as notas da versão', () => {
  const { gh, writes } = github([tag + '0']);
  assert.equal(release('plan', env, gh).publish, true);
  assert.equal(release('publish', env, gh).publish, true);
  assert.deepEqual(writes, [[
    'release', 'create', tag, '--repo', env.GITHUB_REPOSITORY, '--verify-tag',
    '--title', 'Painel da Vida ' + version, '--notes-file', `docs/notas-de-versao/${version}.md`,
    `saida/Painel-da-Vida-Instalador-${version}.exe`,
    `saida/Painel-da-Vida-${version}-Windows-portatil.zip`, 'saida/SHA256SUMS.txt'
  ]]);
});
