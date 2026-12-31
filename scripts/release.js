'use strict';

// Só a última etapa de uma nova tag pode criar uma release. A consulta é repetida
// depois do build porque outra pessoa pode ter publicado a versão nesse intervalo.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { version } = require('../package.json');

function release(phase, env, gh) {
  const tag = `v${version}`;
  const manual = env.GITHUB_EVENT_NAME === 'workflow_dispatch';
  const push = env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === `refs/tags/${tag}`;
  if (!['plan', 'publish'].includes(phase) || (!push && !(manual && phase === 'plan'))) {
    throw new Error(`Publicação permitida apenas para a tag ${tag}.`);
  }

  // Listar também detecta rascunhos quando o token tem acesso de escrita.
  // Uma falha da API deve interromper o fluxo, nunca autorizar a publicação.
  const repo = env.GITHUB_REPOSITORY;
  const tags = gh('api', `repos/${repo}/releases?per_page=100`, '--paginate', '--jq', '.[].tag_name');
  if (tags.split(/\r?\n/).includes(tag)) {
    return { publish: false, message: `${tag} já existe. A versão e os arquivos foram preservados.` };
  }
  if (manual) return { publish: false, message: `Simulação de ${tag}. Nenhuma publicação visível encontrada.` };
  if (phase === 'plan') return { publish: true, message: `Preparar os arquivos de ${tag}.` };

  const sha = gh('api', `repos/${repo}/commits/${tag}`, '--jq', '.sha').trim();
  if (!sha || sha !== env.GITHUB_SHA) throw new Error(`O destino da tag ${tag} mudou.`);

  // "create" falha em caso de conflito. Nunca editar nem substituir anexos.
  gh('release', 'create', tag, '--repo', repo, '--verify-tag',
    '--title', `Painel da Vida ${version}`, '--notes-file', `docs/notas-de-versao/${version}.md`,
    `saida/Painel-da-Vida-Instalador-${version}.exe`,
    `saida/Painel-da-Vida-${version}-Windows-portatil.zip`, 'saida/SHA256SUMS.txt');
  return { publish: true, message: `${tag} publicada com o instalador, o ZIP e os hashes.` };
}

if (require.main === module) {
  const [phase] = process.argv.slice(2);
  const result = release(phase, process.env, (...args) => execFileSync('gh', args, { encoding: 'utf8' }));
  console.log(result.message);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, result.message + '\n');
  if (phase === 'plan' && process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `publicar=${result.publish}\nversao=${version}\n`);
  }
}

module.exports = { release };
