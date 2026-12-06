<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="marca/assinatura-fundo-escuro.svg">
    <img src="marca/assinatura.svg" alt="Painel da Vida" width="420">
  </picture>
</p>

<p align="center">
  Hábitos, sono, humor, estudos, trabalho, finanças, leituras, filmes e séries num só painel para Windows.<br>
  Seus dados ficam numa pasta sua, em arquivos que você pode abrir, copiar e levar para onde quiser.
</p>

<p align="center">
  <a href="https://github.com/eusouored/painel-da-vida/releases/latest"><img alt="Última versão" src="https://img.shields.io/github/v/release/eusouored/painel-da-vida?label=vers%C3%A3o&color=0b866a"></a>
  <a href="https://github.com/eusouored/painel-da-vida/actions/workflows/ci.yml"><img alt="Verificações" src="https://img.shields.io/github/actions/workflow/status/eusouored/painel-da-vida/ci.yml?branch=main&label=verifica%C3%A7%C3%B5es"></a>
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-0b866a"></a>
  <img alt="Windows 10 e 11, 64 bits" src="https://img.shields.io/badge/Windows-10%20%7C%2011%20(64%20bits)-2da07b">
  <img alt="Feito com Electron" src="https://img.shields.io/badge/Electron-33-47848f">
</p>

<p align="center">
  <a href="https://github.com/eusouored/painel-da-vida/releases/latest"><b>Baixar para Windows</b></a>
  ·
  <a href="#recursos">Recursos</a>
  ·
  <a href="#seus-dados-e-privacidade">Privacidade</a>
  ·
  <a href="#desenvolvimento">Desenvolvimento</a>
  ·
  <a href="CHANGELOG.md">Novidades</a>
</p>

<p align="center">
  <img src="docs/capturas/hoje-claro.png" alt="Tela Hoje do Painel da Vida: sono, hábitos do dia, humor, dinheiro livre no mês e próximos passos" width="900">
</p>

## Por que existe

Aplicativos de hábitos, finanças e estudos costumam viver separados, cada um com a sua conta e o seu servidor. O Painel da Vida junta o dia a dia num lugar só e deixa os dados com você: nada de cadastro, nada de nuvem própria. Se a pasta escolhida estiver no Google Drive ou no OneDrive, os dados acompanham você entre computadores.

## Recursos

| Área | O que dá para fazer |
|---|---|
| **Hoje** | Check-in do dia: sono, hábitos, humor com nota por momento, páginas lidas, dinheiro livre no mês, próximos passos e avisos. |
| **Semana** | Revisão da semana, sono e humor das últimas semanas e constância de cada hábito. |
| **Estudos** | Cursos e matérias, sessões com cronômetro, provas (inclusive as que se repetem), revisões espaçadas e desempenho. |
| **Trabalho** | Horas por duração ou por horário, tarefas com prazo, projetos e metas de horas. |
| **Vida financeira** | Salário, contas fixas, cartões com parcelas, extrato importado, reserva, dívidas e quanto sobra por dia. |
| **Leituras** | Estante com busca e filtros, plano de leitura com páginas por dia e o seu ano de leitura. |
| **Filmes e séries** | Fila, episódios assistidos e capas buscadas automaticamente. |
| **Saúde** | Semana de sono, metas de treino e lazer. |

Além disso:

- **Tema claro e escuro**, que segue o Windows ou fica fixo.
- **Lembrete do check-in** pelas notificações do Windows, no horário que você escolher.
- **Backup completo em .zip** e restauração em dois cliques, com cópia automática antes de restaurar.
- **Feito para ser usado só com o teclado**: atalhos `Ctrl+1` a `Ctrl+9` para as áreas e foco visível em tudo.
- **Acessível**: sem violações nas verificações automáticas (axe), nos dois temas e em janelas estreitas.

<table>
  <tr>
    <td><img src="docs/capturas/hoje-escuro.png" alt="Tela Hoje no tema escuro"></td>
    <td><img src="docs/capturas/estudos.png" alt="Tela Estudos com matérias, provas e tempo de estudo"></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/financas.png" alt="Tela Vida financeira com o mês, contas e cartões"></td>
    <td><img src="docs/capturas/leituras.png" alt="Tela Leituras no tema escuro, com a estante e o plano de leitura"></td>
  </tr>
</table>

<sub>As capturas usam dados fictícios de demonstração.</sub>

## Instalar

1. Baixe `Painel-da-Vida-Instalador-<versão>.exe` na [página da última versão](https://github.com/eusouored/painel-da-vida/releases/latest).
2. Abra o instalador. Como o aplicativo não tem assinatura digital paga, o Windows pode mostrar "O Windows protegeu o computador". Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. Na primeira abertura, escolha a pasta onde os seus dados vão ficar.

Para atualizar, basta abrir o instalador da versão nova: ele reconhece a versão instalada e troca só o programa. Também há um `.zip` portátil, para usar sem instalar.

Cada versão traz o arquivo `SHA256SUMS.txt`. Para conferir o download no PowerShell:

```powershell
Get-FileHash .\Painel-da-Vida-Instalador-1.1.0.exe -Algorithm SHA256
```

## Seus dados e privacidade

- **Tudo fica na pasta que você escolher**, em arquivos JSON legíveis (`core.json`, `fin.json`, `log-2026.json` e outros). Nada é enviado para servidores do projeto, porque eles não existem.
- **A única conexão com a internet** é a busca de capas e pôsteres, feita só quando você pede (ou, em filmes e séries, enquanto digita o nome, para sugerir títulos) e enviando apenas o título pesquisado: livros no Apple Books, Google Livros e Open Library; filmes e séries no JustWatch, IMDb e TVmaze; animes no MyAnimeList (Jikan), Kitsu, AniList e JustWatch.
- **Cada imagem baixada é conferida** antes de aparecer: só vem de endereços conhecidos e por https, tem limite de tamanho, precisa ser de fato JPG, PNG ou WebP, passa pelo antivírus do Windows (Microsoft Defender) e é redesenhada pelo painel antes de ser guardada, o que descarta qualquer conteúdo escondido no arquivo.
- **Proteção contra perda**: os dados ficam em `Painel da Vida/dados/` e, antes de sobrescrever um arquivo, o painel guarda uma cópia do dia em `dados/copias/`. Se o mesmo arquivo for alterado em outro computador ao mesmo tempo, o painel guarda a versão deste computador em `dados/copias/` como cópia de conflito, abre a versão mais nova e avisa.
- **Sem telemetria**, sem anúncios e sem conta.

Detalhes técnicos em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Desenvolvimento

Requisitos: [Node.js](https://nodejs.org) 22.12 ou mais novo (exigido pelo Electron 45) e Python 3.

```sh
git clone https://github.com/eusouored/painel-da-vida.git
cd painel-da-vida
npm install
npm start            # abre o aplicativo em modo de desenvolvimento
npm run check        # verificações rápidas (sintaxe, CSS, versão, notas, caminhos pessoais, partes do electron-builder)
npm test             # todos os testes: busca de capas, processo principal e interface (sem internet)
npm run build:win    # gera o instalador do Windows em dist/
```

O instalador é gerado em Linux, sem Wine: o `electron-builder` monta a pasta do aplicativo, o `afterPack.js` aplica ícone, versão e travas de segurança ao executável, e o NSIS empacota tudo com o `installer.nsi`.

### Organização

```
app/                 interface (HTML, CSS e JavaScript, sem framework)
  app.js             telas, regras e gravação
  index.html         estrutura, estilos e tokens de cor
main.js              processo principal do Electron: pasta de dados, janelas, bandeja e lembrete
preload.js           ponte segura entre a interface e o sistema de arquivos
covers.js            busca de capas e pôsteres, com as verificações de segurança
installer.nsi        instalador do Windows
marca/               logo, símbolo e ícones em SVG
docs/                arquitetura, notas de versão e capturas
scripts/             verificações e utilitários de build
test/                testes automáticos
```

### Publicar uma versão

1. Atualize `version` no `package.json`.
2. Escreva `docs/notas-de-versao/<versão>.md` e registre a versão no `CHANGELOG.md`.
3. Crie e envie a tag: `git tag v<versão> && git push origin v<versão>`.

O GitHub Actions gera o instalador, o `.zip` portátil e o `SHA256SUMS.txt`, e publica tudo na página de versões com as notas.

## Contribuir

Sugestões e correções são bem-vindas. Leia o [guia de contribuição](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md). Para relatar uma falha de segurança, siga a [política de segurança](SECURITY.md), sem abrir issue pública.

## Licença

O Painel da Vida é distribuído sob a [licença MIT](LICENSE): você pode usar, modificar e redistribuir, inclusive comercialmente, desde que mantenha o aviso de autoria.

O código de terceiros (Electron, JSZip e a fonte [Onest](https://fonts.google.com/specimen/Onest)) continua com as próprias licenças, listadas em [`LICENCAS.txt`](LICENCAS.txt).
