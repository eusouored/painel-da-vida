# Arquitetura

O Painel da Vida é um aplicativo Electron sem servidor. A interface é HTML, CSS e JavaScript puros, sem framework nem etapa de compilação. Os dados ficam em arquivos JSON numa pasta escolhida pelo usuário.

```
┌──────────────────────────── processo de interface (sandbox) ────────────────────────────┐
│ app/index.html + app/app.js                                                             │
│  estado em memória (D) → render() gera o HTML de cada tela → ações por data-act         │
│  touch('fin') marca uma parte como alterada → flush grava em lote                       │
└───────────────────────────────┬─────────────────────────────────────────────────────────┘
                                │ window.painel (contextBridge, preload.js)
┌───────────────────────────────┴──────────────── processo principal (main.js) ───────────┐
│ pasta de dados · leitura e gravação atômica · detecção de conflito · cópias de segurança │
│ observação da pasta · lembrete do check-in · bandeja · busca de capas (covers.js)       │
│ diário do Letterboxd pelo feed público (letterboxd.js, canal lb:diary)                  │
└───────────────────────────────┬─────────────────────────────────────────────────────────┘
                                │
          <pasta escolhida>/Painel da Vida/dados/*.json  ·  arquivos/
```

## Dados

A pasta do painel é `<pasta escolhida>/Painel da Vida/` (se a pasta escolhida já se chama `Painel da Vida` ou já é uma pasta do painel, ela é usada como está). Ela tem um arquivo de marcação, `painel-da-vida.json`, e duas subpastas:

```
Painel da Vida/
  painel-da-vida.json          marca a pasta como do painel
  dados/                       os dados, um arquivo por parte
    core.json, fin.json, log-2026.json, ...
    copias/                    cópias diárias e cópias de conflito
      momentos/                retratos tirados antes de restaurar ou apagar
  arquivos/                    capas e certificados
```

Cada parte do painel é um arquivo em `dados/`:

| Arquivo | Conteúdo |
|---|---|
| `core.json` | ajustes, hábitos, metas, próximos passos, projetos e revisões |
| `log-AAAA.json` | check-ins de cada dia do ano: sono, humor, hábitos e notas |
| `edu.json` | cursos, matérias, sessões de estudo, provas e revisões |
| `work.json` | horas de trabalho e cronômetro do expediente (`timer`: início, pausas acumuladas em `paused` e pausa aberta em `pauseAt`; cada lançamento por horário guarda os minutos de pausa em `brk`) |
| `fin.json` | renda, contas, cartões, reserva, dívidas e orçamento |
| `tx-AAAA.json` | lançamentos do extrato do ano |

Lançamentos importados guardam o identificador da transação (`fitid`) e, quando o OFX informa, a conta de origem (`acct`, banco/conta); um duplicado só é eliminado sozinho quando os dois coincidem na mesma conta. Pagamentos de fatura no extrato guardam o cartão e a fatura que quitam (`payCard`, `payInv`): reduzem o saldo, mas não entram no gasto quando a fatura tem compras lançadas.
| `lib.json` | livros, filmes e séries; `lbSeen` guarda os registros do Letterboxd já aplicados (até 800) |

Capas e certificados ficam em `arquivos/`, com nomes aleatórios, e são servidos à interface pelo protocolo interno `arquivo://`. As cópias de segurança ficam em `dados/copias/`.

Separar por ano mantém os arquivos pequenos e faz com que uma edição do dia não reescreva o histórico inteiro.

## Gravação

- **Atômica**: grava num arquivo temporário e renomeia, para nunca deixar um JSON pela metade.
- **Detecção de conflito**: o processo principal guarda a data de modificação de cada arquivo que a interface conhece. Se o arquivo mudou no disco desde então (por exemplo, editado em outro computador e sincronizado pelo Drive), a gravação é recusada. A data é conferida de novo logo antes de trocar o arquivo, para pegar uma versão que chegue no meio da gravação.
- **Cópia de conflito**: quando uma gravação esbarra numa mudança de outro computador, a versão desta janela é guardada como `dados/copias/<parte> (conflito AAAA-MM-DD HH-MM-SS).json` (as 20 mais recentes de cada parte) antes de a interface abrir a versão mais nova e avisar o usuário. Nada do que foi digitado se perde: dá para comparar e refazer a partir dessa cópia.
- **Cópias diárias**: antes de sobrescrever, guarda uma cópia por dia de cada arquivo em `dados/copias/<parte> (AAAA-MM-DD).json` (as 10 mais recentes de cada parte).
- **Retratos (momentos)**: ficam em `dados/copias/momentos/<motivo> AAAA-MM-DD HHhMMmSS/` (os 5 mais recentes). Antes de apagar uma parte, o retrato guarda só aquela parte. Antes de restaurar um backup, o painel tira primeiro um retrato completo, com todas as partes; se esse retrato falhar, a restauração não acontece, e as partes que a restauração apaga não geram retratos próprios (para não empurrar o retrato completo para fora do rodízio).
- **Mudanças de fora**: a pasta é observada; quando outro computador altera um arquivo, a interface recarrega só aquela parte.
- **Ao fechar e ao sair**: a interface grava em lote cerca de 0,7 s depois de cada alteração, e grava na hora o que estiver pendente quando a janela perde o foco ou fica escondida (`blur` e `visibilitychange`). Fechar a janela só a esconde na bandeja. Ao sair de vez (menu da bandeja), o processo principal pede à interface que termine as gravações pendentes e espera até 15 s antes de encerrar.
- **Ao sair ou desligar o Windows**: o Windows avisa a janela com `query-session-end` (o painel já pede a gravação do que estiver pendente; o desligamento ainda pode ser cancelado, então a janela continua indo para a bandeja) e depois com `session-end` (pede a gravação de novo e deixa a janela fechar de vez). O painel não segura o encerramento, e o Windows pode fechar o processo antes de a gravação terminar. Por isso a proteção real nesse caso são as gravações feitas antes, ao perder o foco e ao esconder a janela.


## Leitura e validação

Ao abrir, cada arquivo passa por `hydrate()` em `app/app.js`, que aceita só as chaves conhecidas, corrige identificadores duplicados, datas e números inválidos e completa campos que faltam. Um arquivo ilegível não derruba o painel: ele é marcado e preservado como está, e a interface avisa e oferece restaurar um backup.

## Segurança

- Interface com `contextIsolation`, `sandbox` e sem `nodeIntegration`. O acesso a arquivos passa só pela ponte do `preload.js`, com nomes de arquivo validados por expressão regular.
- Política de conteúdo (CSP) restrita: nenhum script externo nem `eval`.
- Navegação e abertura de janelas bloqueadas, exceto links externos, que vão para o navegador padrão.
- Executável com as travas do Electron (fuses): sem `RunAsNode`, sem variáveis de ambiente do Node, carregando o app só de dentro do `app.asar`, com verificação de integridade.

## Interface

- Cada tela é uma função em `VIEWS` que devolve HTML. Cliques chamam `ACT[data-act]`, que altera o estado e chama `render()`.
- Cores, espaçamentos e tipos ficam em variáveis CSS no topo de `app/index.html`, com valores próprios para o tema escuro.
- Os cartões de algumas páginas ficam em duas colunas sem vãos (`mz()` e `masonry()`): a altura de cada cartão vira um número de linhas de 4 px, recalculado quando ele muda de tamanho. A ordem segue a do código, sem reordenar.
- Cantos concêntricos: o raio de um bloco dentro de um cartão é o raio do cartão menos o espaçamento interno (`--r-in = --r − --pad`).
- Letterboxd: `core.settings.lb` guarda o usuário, a sincronização automática (a cada 6 horas) e a última leitura. O processo principal baixa só `letterboxd.com/<usuário>/rss/` e pôsteres de `a.ltrbxd.com`; a interface cruza cada registro com a biblioteca pelo TMDB, pelo endereço do filme ou por título e ano. A exportação em .zip ou .csv do Letterboxd também é aceita.
- Movimento só em `transform`, `opacity`, cor e sombra; com "reduzir movimento" ativo, as animações viram mudanças de cor e opacidade.

## Testes

- `npm run check` (`scripts/check.js`, só Node): sintaxe de todo o JavaScript, chaves do CSS de `app/index.html` (sem contar comentários e textos), versão igual no `package.json`, nas notas e no `CHANGELOG.md`, todos os arquivos de `test/` no script `npm test`, nenhum caminho de máquina ou e-mail pessoal em nenhum arquivo de texto versionado e, com `node_modules` instalado, a versão mínima do Node (`engines` do `package.json`) diante da exigida pelo Electron e as partes internas do electron-builder de que o build depende (`app-builder-lib/out/asar/asar` para o `afterPack.js` e as versões do NSIS que o `scripts/nsis-paths.js` fixa).
- `npm test` roda todos os testes com o executor do próprio Node (`node --test`):
  - `test/covers.test.js`: busca de capas e pôsteres sem internet, com respostas simuladas de cada serviço, incluindo redirecionamentos, endereços recusados e imagens falsas;
  - `test/main.test.js`: processo principal rodando no Node com um Electron falso e uma pasta temporária: gravação atômica, conflitos (inclusive durante a gravação), limites e chaves aceitas, retratos ao apagar, cópias diárias e de conflito com os seus rodízios, conferência das imagens salvas, protocolo `arquivo://`, canais iguais no `preload.js` e no `main.js` e recusa de chamadas de fora da página do app;
  - `test/letterboxd.test.js`: leitura do feed do Letterboxd com um feed fictício e erros de rede;
  - `test/app.test.js`: regras da interface carregadas no Node sem navegador: leitura de valores, datas e extratos (OFX e CSV), `hydrate()` e migrações, fatura e parcelas do cartão, duplicados na importação, vínculo dos pagamentos de fatura, repetição mensal pelo dia original, gravação em lote (falha de uma parte, conflito com cópia, mudança de fora durante uma edição, gravação ao sair) e restauração de backup.

O CI roda os dois em todo push e pull request, e o fluxo de publicação roda os dois antes de gerar o instalador.


## Instalador

`make-installer.sh` roda em Linux, sem Wine:

1. `electron-builder --win dir` monta `dist/win-unpacked`.
2. `afterPack.js` aplica ícone, dados de versão e travas ao executável.
3. `scripts/nsis-paths.js` baixa (na primeira vez) as mesmas versões do NSIS que o electron-builder usa.
4. `makensis` compila `installer.nsi`, que reconhece instalação nova, atualização, reinstalação e volta de versão.
