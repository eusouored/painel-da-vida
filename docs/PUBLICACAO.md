# Publicar o Painel da Vida

Use um único caminho por versão. Se os arquivos já passaram pelo teste de atualização no Windows, publique esses mesmos arquivos. Se só houver o código, deixe o GitHub Actions montar os pacotes.

## Antes de publicar

1. Atualize a versão em `package.json` e `package-lock.json`. Inclua as notas em `docs/notas-de-versao/<versão>.md` e a entrada no [histórico](../CHANGELOG.md).
2. Rode `npm run check`, `npm test` e `npm run test:motion`. Confira a atualização e a desinstalação em um perfil isolado.
3. Envie o código e aguarde as [verificações da branch principal](https://github.com/eusouored/painel-da-vida/actions/workflows/ci.yml). Anote o SHA completo do commit aprovado.

## Com instalador e ZIP validados

1. Em [Releases](https://github.com/eusouored/painel-da-vida/releases), prepare um rascunho com a tag `v<versão>` apontando para o commit aprovado. Crie a tag junto com a publicação. Enviar uma tag avulsa antes disso pode iniciar uma compilação automática.
2. Anexe o instalador, o arquivo portátil e o manifesto. Use os nomes abaixo e substitua `<versão>` pelo número da versão.

   | Arquivo | Conteúdo |
   |---|---|
   | `Painel-da-Vida-Instalador-<versão>.exe` | Instalador Windows x64 |
   | `Painel-da-Vida-<versão>-Windows-portatil.zip` | Aplicativo portátil |
   | `SHA256SUMS.txt` | Uma linha por download, com o hash SHA-256, dois espaços e o nome do arquivo |

3. Confira os hashes dos anexos com os dos pacotes testados e publique o rascunho. Se o GitHub disparar o fluxo da tag, ele reconhece a versão publicada e encerra a verificação com sucesso.

## Com compilação automática

Crie a tag no commit aprovado e envie apenas essa tag. O exemplo usa Bash e pressupõe que o checkout local esteja no commit aprovado.

```sh
versao=$(node -p "require('./package.json').version")
git tag "v$versao" HEAD && git push origin "refs/tags/v$versao"
```

O [fluxo de publicação](../.github/workflows/release.yml) confere a tag e procura a versão no GitHub. Se ela ainda não existir, o fluxo executa os testes, monta os pacotes e confere os hashes. Antes de publicar, consulta novamente as versões, inclusive rascunhos visíveis ao token de escrita, e verifica se a tag ainda aponta para o mesmo commit. O fluxo só pode criar uma nova release.

## Conferir sem publicar

Em **Actions → Publicar versão → Run workflow**, selecione `main`. Essa execução consulta a versão de `package.json`. O resumo informa se a versão está publicada. A etapa que gera e envia arquivos fica desativada.

Se a API falhar, confira os registros da execução e as permissões antes de tentar de novo. Se houver um rascunho incompleto, revise os anexos desse rascunho. Para corrigir um binário já publicado, use uma nova versão e preserve a anterior.

Depois de publicar, baixe os três arquivos pelos links públicos e compare os hashes com `SHA256SUMS.txt`. Em uma publicação manual, compare também com os hashes da validação local.
