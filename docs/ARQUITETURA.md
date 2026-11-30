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
└───────────────────────────────┬─────────────────────────────────────────────────────────┘
                                │
                   <pasta escolhida>/Painel da Vida/*.json
```

## Dados

A pasta de dados é `<pasta escolhida>/Painel da Vida/`. Cada parte do painel é um arquivo:

| Arquivo | Conteúdo |
|---|---|
| `core.json` | ajustes, hábitos, metas, próximos passos, projetos e revisões |
| `log-AAAA.json` | check-ins de cada dia do ano: sono, humor, hábitos e notas |
| `edu.json` | cursos, matérias, sessões de estudo, provas e revisões |
| `work.json` | horas de trabalho e cronômetro |
| `fin.json` | renda, contas, cartões, reserva, dívidas e orçamento |
| `tx-AAAA.json` | lançamentos do extrato do ano |
| `lib.json` | livros, filmes e séries |

Capas e certificados ficam em `arquivos/`, com nomes aleatórios, e são servidos à interface pelo protocolo interno `arquivo://`. As cópias de segurança ficam em `copias/`.

Separar por ano mantém os arquivos pequenos e faz com que uma edição do dia não reescreva o histórico inteiro.

## Gravação

- **Atômica**: grava num arquivo temporário e renomeia, para nunca deixar um JSON pela metade.
- **Detecção de conflito**: o processo principal guarda a data de modificação de cada arquivo que a interface conhece. Se o arquivo mudou no disco desde então (por exemplo, editado em outro computador e sincronizado pelo Drive), a gravação é recusada, a interface recarrega a versão mais nova e avisa o usuário.
- **Cópias**: antes de sobrescrever, guarda uma cópia por dia de cada arquivo (as 10 mais recentes). Antes de restaurar um backup ou apagar uma parte, guarda um retrato completo em `copias/momentos/` (os 5 mais recentes).
- **Mudanças de fora**: a pasta é observada; quando outro computador altera um arquivo, a interface recarrega só aquela parte.
- **Ao fechar e ao desligar o Windows**: o que estiver pendente é gravado antes de sair.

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
- Movimento só em `transform`, `opacity`, cor e sombra; com "reduzir movimento" ativo, as animações viram mudanças de cor e opacidade.

## Instalador

`make-installer.sh` roda em Linux, sem Wine:

1. `electron-builder --win dir` monta `dist/win-unpacked`.
2. `afterPack.js` aplica ícone, dados de versão e travas ao executável.
3. `scripts/nsis-paths.js` baixa (na primeira vez) as mesmas versões do NSIS que o electron-builder usa.
4. `makensis` compila `installer.nsi`, que reconhece instalação nova, atualização, reinstalação e volta de versão.
