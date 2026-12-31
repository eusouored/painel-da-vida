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
  <a href="#instalação-e-atualização">Instalação</a>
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

## Instalação e atualização

Abra a [última versão para Windows 64 bits](https://github.com/eusouored/painel-da-vida/releases/latest) e escolha uma opção.

| Arquivo | Como usar |
|---|---|
| **Instalador** · `.exe` | Abra o arquivo para instalar ou atualizar o Painel. Na primeira abertura, escolha onde guardar os dados. A atualização mantém essa pasta. |
| **Portátil** · `.zip` | Extraia todo o ZIP em uma pasta e abra `Painel da Vida.exe`. Para atualizar, extraia em outra pasta e continue usando a mesma pasta de dados. |
| **SHA256SUMS.txt** | Contém os hashes do instalador e do ZIP. Use o valor correspondente ao arquivo que baixou. |

O instalador não tem assinatura digital. Para conferir o arquivo, abra o PowerShell na pasta de download e substitua o nome do exemplo pelo nome do seu arquivo.

```powershell
Get-FileHash -LiteralPath './Painel-da-Vida-Instalador-2.2.2.exe' -Algorithm SHA256
```

Compare o resultado com a linha correspondente em `SHA256SUMS.txt`. Se os valores forem diferentes, descarte o download.

Você também pode [configurar o acesso pelo celular](docs/ACESSO-MOVEL.md) para registrar hábitos e sono pela sua rede privada.

## Recursos

| Área | O que dá para fazer |
|---|---|
| **Hoje** | Hábitos do dia, sono, humor, páginas lidas, avisos, cuidados e recomendação de filme. |
| **Mês** | Calendário, tempo planejado e realizado, sono, humor e constância dos hábitos. |
| **Estudos** | Provas e entregas, cursos, matérias, aplicativos e registro do tempo de estudo. |
| **Trabalho** | Horas por duração ou por horário, tarefas com prazo, projetos e metas de horas. |
| **Vida financeira** | Salário, contas fixas, cartões com parcelas, extrato importado, reserva, dívidas e quanto sobra por dia. |
| **Leituras** | Livros e mangás com sugestões e prévias de capa, plano de leitura, releituras e resumo anual em capas. |
| **Filmes e séries** | Watchlist, histórico de títulos vistos, metas e busca com prévia do pôster. |
| **Saúde** | Semana de sono, metas, cuidados, lembretes individuais e exportação para calendário. |
| **Ajustes e backup** | Aparência, hábitos, pasta pessoal e comparação com os dados do backup antes de restaurar. |

Em **Saúde**, abra o nome de um cuidado para alterar a data, o horário e a antecedência do lembrete. As notificações locais exigem que o aplicativo esteja aberto ou na bandeja. Também é possível exportar o evento em formato de calendário (.ics).

Em **Leituras**, o cartão mostra as páginas de hoje do livro escolhido. O total diário inclui todos os livros. Para registrar outra leitura de uma obra já concluída, use **Começar releitura** e salve a nova ficha. Alterar a situação da ficha existente para **Lendo** serve para corrigir uma conclusão.

Você pode alternar entre os temas claro e escuro, usar os atalhos `Ctrl+1` a `Ctrl+9` e ativar lembretes pelo Windows. O Painel respeita a preferência de movimento reduzido.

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

Use [Node.js](https://nodejs.org) 22.12 ou mais recente. O empacotamento do instalador é feito no Linux com Python 3 e o NSIS.

```sh
git clone https://github.com/eusouored/painel-da-vida.git
cd painel-da-vida
npm ci
npm start
```

| Comando | Função |
|---|---|
| `npm run check` | Confere sintaxe, estilos, versão, notas e caminhos pessoais. |
| `npm test` | Executa os testes funcionais e de publicação. |
| `npm run test:motion` | Testa o movimento no Electron com dados fictícios. |
| `npm run build:motion` | Gera `app/motion.js` a partir de `scripts/motion.mjs`. |
| `npm run build:win` | Gera o instalador e a pasta do aplicativo em `dist/`. |

### Onde encontrar o código

| Área | Arquivos |
|---|---|
| Interface para Windows | [app/](app/) e [guia de movimento](docs/MOVIMENTO.md) |
| Acesso pelo celular | [mobile/](mobile/) e [configuração](docs/ACESSO-MOVEL.md) |
| Dados, janelas e integrações | [main.js](main.js), [preload.js](preload.js) e [covers.js](covers.js) |
| Verificações e testes | [scripts/](scripts/) e [test/](test/) |
| Instalação e publicação | [installer.nsi](installer.nsi), [fluxos do GitHub](.github/workflows/) e [guia de publicação](docs/PUBLICACAO.md) |

## Contribuir

Sugestões e correções são bem-vindas. Leia o [guia de contribuição](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md). Para relatar uma falha de segurança, siga a [política de segurança](SECURITY.md), sem abrir issue pública.

## Licença

O Painel da Vida é distribuído sob a [licença MIT](LICENSE): você pode usar, modificar e redistribuir, inclusive comercialmente, desde que mantenha o aviso de autoria.

As licenças de terceiros estão em [LICENCAS.txt](LICENCAS.txt) e no cabeçalho do [arquivo de animações](app/motion.js).
