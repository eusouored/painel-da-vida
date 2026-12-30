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
  <img alt="Feito com Electron" src="https://img.shields.io/badge/Electron-45-47848f">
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
  <img src="docs/capturas/hoje-claro.png" alt="Tela Hoje do Painel da Vida: sono, hábitos, humor, avisos, leitura e recomendação de filme" width="900">
</p>

## Por que existe

Aplicativos de hábitos, finanças e estudos costumam viver separados, cada um com a sua conta e o seu servidor. O Painel da Vida junta o dia a dia num lugar só e deixa os dados com você: nada de cadastro, nada de nuvem própria. Se a pasta escolhida estiver no Google Drive ou no OneDrive, os dados acompanham você entre computadores.

## Recursos

| Área | O que dá para fazer |
|---|---|
| **Hoje** | Check-in do dia: sono, hábitos, humor com nota por momento, páginas por livro, avisos, agenda de cuidados e um filme da fila. |
| **Semana** | Revisão da semana, tempo planejado e realizado, reagendamento de pendências, sono, humor e constância de cada hábito. |
| **Estudos** | Cursos e matérias, sessões com cronômetro, provas (inclusive as que se repetem), revisões espaçadas e desempenho. |
| **Trabalho** | Horas por duração ou por horário, tarefas com prazo, projetos e metas de horas. |
| **Vida financeira** | Salário, contas fixas, cartões com parcelas, extrato importado, reserva, dívidas e quanto sobra por dia. |
| **Leituras** | Livros e mangás com sugestões e prévias de capa, plano de leitura, releituras e resumo anual em capas. |
| **Filmes e séries** | Fila, episódios assistidos e capas buscadas automaticamente. |
| **Saúde** | Semana de sono, metas, cuidados, lembretes individuais e exportação para calendário. |
| **Ajustes e backup** | Aparência, hábitos, pasta pessoal e comparação com os dados do backup antes de restaurar. |

Em **Saúde**, abra o nome de um cuidado para alterar a data, o horário e a antecedência do lembrete. As notificações locais exigem que o aplicativo esteja aberto ou na bandeja. Também é possível exportar o evento em formato de calendário (.ics).

Em **Leituras**, o cartão mostra as páginas de hoje do livro escolhido. O total diário inclui todos os livros. Para registrar outra leitura de uma obra já concluída, use **Começar releitura** e salve a nova ficha. Alterar a situação da ficha existente para **Lendo** serve para corrigir uma conclusão.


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

Para atualizar, basta abrir o instalador da versão nova: ele reconhece a versão instalada e troca só o programa. Para usar sem instalar, extraia do ZIP a pasta `Painel da Vida <versão> - Portátil` e abra `Painel da Vida.exe` dentro dela.

Cada versão traz o arquivo `SHA256SUMS.txt`. Para conferir o download no PowerShell:

```powershell
Get-FileHash .\Painel-da-Vida-Instalador-1.1.0.exe -Algorithm SHA256
```

## Seus dados e privacidade

- **Tudo fica na pasta que você escolher**, em arquivos JSON legíveis (`core.json`, `fin.json`, `log-2026.json` e outros). Nada é enviado para servidores do projeto, porque eles não existem.
- **As buscas e as sugestões a partir de duas letras enviam o termo pesquisado** ao Apple Books, Google Livros e Open Library para livros. A busca de mangás também usa MyAnimeList (Jikan) e Kitsu. Para filmes e séries, as buscas e sugestões usam JustWatch, IMDb e TVmaze. Para animes, usam MyAnimeList (Jikan), Kitsu, AniList e JustWatch.
- **O Painel usa códigos dos catálogos para completar os resultados.** Durante a pesquisa, consulta o código de algumas edições no Apple Books para obter idioma e número de páginas. Também consulta esse código ao selecionar um resultado do Apple Books se ainda não tiver obtido os detalhes. Na Open Library, usa o código da obra para consultar suas edições.
- **O Painel baixa capas e pôsteres pelos endereços fornecidos pelos catálogos.** Cada imagem vem de um endereço conhecido por HTTPS, tem limite de tamanho, precisa ser JPG, PNG ou WebP e é redesenhada antes de ser salva. Quando o antivírus do Windows está disponível, o Painel também o usa para verificar a imagem.
- **Proteção contra perda**: os dados ficam em `Painel da Vida/dados/` e, antes de sobrescrever um arquivo, o painel guarda uma cópia do dia em `dados/copias/`. Se o mesmo arquivo for alterado em outro computador ao mesmo tempo, o painel guarda a versão deste computador em `dados/copias/` como cópia de conflito, abre a versão mais nova e avisa.
- **O [acesso pelo celular](docs/ACESSO-MOVEL.md) é opcional.** Quando configurado, o Hoje usa a conta do Tailscale indicada no computador para consultar e registrar hábitos e sono.
- **Sem telemetria**, sem anúncios e sem conta própria do Painel.

Detalhes técnicos em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Desenvolvimento

Requisitos: [Node.js](https://nodejs.org) 22.12 ou mais novo (exigido pelo Electron 45) e Python 3.

```sh
git clone https://github.com/eusouored/painel-da-vida.git
cd painel-da-vida
npm install
npm start            # abre o aplicativo em modo de desenvolvimento
npm run check        # verificações rápidas (sintaxe, CSS, versão, notas, caminhos pessoais, partes do electron-builder)
npm test             # todos os testes: capas, processo principal, interface e acesso móvel local
npm run build:win    # gera o instalador do Windows em dist/
```

O instalador é gerado em Linux, sem Wine: o `electron-builder` monta a pasta do aplicativo, o `afterPack.js` aplica ícone, versão e travas de segurança ao executável, e o NSIS empacota tudo com o `installer.nsi`.

### Organização

```
app/                 interface (HTML, CSS e JavaScript, sem framework)
  app.js             telas, integração e gravação
  reading.js         regras de conclusão, créditos de páginas e contagem de leituras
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
