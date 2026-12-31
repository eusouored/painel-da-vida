# Arquitetura

O Painel da Vida é um aplicativo Electron. A interface é HTML, CSS e JavaScript puros, sem framework nem etapa de compilação. Os dados ficam em arquivos JSON numa pasta escolhida pelo usuário.

O [acesso móvel opcional](ACESSO-MOVEL.md) serve a aba Hoje em loopback para o Tailscale Serve. Ele envia à janela do Painel somente ações de hábito e sono. A janela reaproveita os dados, as regras de check-in e a fila de gravação usada no computador.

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
| `lib.json` | livros, filmes e séries |

Lançamentos importados guardam o identificador da transação (`fitid`) e, quando o OFX informa, a conta de origem (`acct`, banco/conta); a comparação de FITID é separada por cartão ou por conta pessoal e empresarial. Quando ambos os registros identificam a conta bancária, ela também precisa coincidir. Se faltar essa identificação em qualquer lado, vale o FITID dentro do mesmo grupo, inclusive para registros antigos. Pagamentos de fatura no extrato guardam o cartão e a fatura que quitam (`payCard`, `payInv`): reduzem o saldo, mas não entram no gasto quando a fatura tem compras lançadas.

Capas e certificados ficam em `arquivos/`, com nomes aleatórios, e são servidos à interface pelo protocolo interno `arquivo://`. As cópias de segurança ficam em `dados/copias/`.

Separar por ano mantém os arquivos pequenos e faz com que uma edição do dia não reescreva o histórico inteiro.

## Gravação

O processo principal atende os pedidos de dados e a escolha de pasta em uma fila local. O pedido seguinte espera a conclusão do anterior, inclusive a reversão de um lote que falhou. Se a pasta mudar durante a espera, o pedido antigo falha sem gravar no novo destino. Essa fila não coordena processos em outros computadores.

- **Atômica**: grava num arquivo temporário e renomeia, para nunca deixar um JSON pela metade.
- **Detecção de conflito**: o processo principal compara as datas de modificação e de mudança de metadados, o tamanho e o identificador do arquivo. Repete a verificação antes de substituir o original. A ausência de um arquivo já conhecido também conta como mudança. Essa comparação reduz conflitos, mas não substitui um bloqueio entre computadores.
- **Cópia de conflito**: quando uma gravação esbarra numa mudança de outro computador, a versão desta janela é guardada como `dados/copias/<parte> (conflito AAAA-MM-DD HH-MM-SS).json` (as 20 mais recentes de cada parte) antes de a interface abrir a versão mais nova e avisar o usuário. Nada do que foi digitado se perde: dá para comparar e refazer a partir dessa cópia.
- **Cópias diárias**: antes de sobrescrever, guarda uma cópia por dia de cada arquivo em `dados/copias/<parte> (AAAA-MM-DD).json` (as 10 mais recentes de cada parte).
- **Retratos (momentos)**: ficam em `dados/copias/momentos/<motivo> AAAA-MM-DD HHhMMmSS/` (os 5 mais recentes). Antes de apagar uma parte, o retrato guarda só aquela parte. Antes de restaurar um backup, o painel tira primeiro um retrato completo, com todas as partes; se esse retrato falhar, a restauração não acontece, e as partes que a restauração apaga não geram retratos próprios (para não empurrar o retrato completo para fora do rodízio). Retratos feitos no mesmo segundo usam pastas distintas. A exclusão exige que a versão no disco ainda seja a conhecida pelo Painel. Se a cópia exigida falhar, o original permanece.
- **Mudanças de fora**: a pasta é observada. Quando outro computador altera ou remove um arquivo, a interface reconcilia aquela parte. Antes de publicar um retrato, o Painel verifica se a lista e as versões dos arquivos copiados continuam iguais.
- **Ao fechar e ao sair**: a interface grava em lote cerca de 0,7 s depois de cada alteração, e grava na hora o que estiver pendente quando a janela perde o foco ou fica escondida (`blur` e `visibilitychange`). Fechar a janela só a esconde na bandeja. Ao sair de vez (menu da bandeja), o processo principal pede à interface que termine as gravações pendentes e espera até 15 s antes de encerrar.
- **Ao sair ou desligar o Windows**: o Windows avisa a janela com `query-session-end` (o painel já pede a gravação do que estiver pendente; o desligamento ainda pode ser cancelado, então a janela continua indo para a bandeja) e depois com `session-end` (pede a gravação de novo e deixa a janela fechar de vez). O painel não segura o encerramento, e o Windows pode fechar o processo antes de a gravação terminar. Por isso a proteção real nesse caso são as gravações feitas antes, ao perder o foco e ao esconder a janela.


## Restauração

O campo `version: 1` em `dados.json` identifica o formato do backup, independente da versão do aplicativo. A exportação usa um único retrato dos registros e lê cada identificador de anexo uma vez. Os limites de restauração também são verificados na exportação do ZIP (500 MB para o arquivo, 200 MB para o manifesto descompactado e 25 MiB por anexo). Um anexo indisponível ou acima do limite gera aviso de cópia parcial. Se o manifesto ou o ZIP exceder o limite, a exportação para antes de oferecer o arquivo e mantém a data do último backup.

Antes de restaurar, o painel grava as alterações pendentes e cria o retrato da pasta de dados. Se uma dessas etapas falhar, a restauração para antes de substituir registros. O ZIP é lido com limites por documento e por anexo. Ao terminar, o painel distingue gravação confirmada, partes ainda na fila, conflitos e arquivos que não conseguiu remover.

## Leitura e validação

Ao abrir, cada arquivo passa por `hydrate()` em `app/app.js`, que aceita só as chaves conhecidas, corrige identificadores duplicados, datas e números inválidos e completa campos que faltam. Um arquivo ilegível não derruba o painel: ele é marcado e preservado como está, e a interface avisa e oferece restaurar um backup.

## Segurança

- Interface com `contextIsolation`, `sandbox` e sem `nodeIntegration`. O acesso a arquivos passa só pela ponte do `preload.js`, com nomes de arquivo validados por expressão regular.
- Política de conteúdo (CSP) restrita: nenhum script externo nem `eval`.
- Navegação e abertura de janelas bloqueadas, exceto links externos, que vão para o navegador padrão.
- Executável com as travas do Electron (fuses): sem `RunAsNode`, sem variáveis de ambiente do Node, carregando o app só de dentro do `app.asar`, com verificação de integridade.

## Interface

- Cada tela é uma função em `VIEWS` que devolve HTML. Cliques chamam `ACT[data-act]`, que altera o estado e chama `render()`.
- A paleta e os espaçamentos compartilhados com o celular ficam em `app/palette.css`. As regras da interface ficam em `app/index.html` e `mobile/style.css`.
- `app/picker.js` fornece os seletores próprios de data e horário para campos nativos: valida pelo próprio campo e emite eventos `input` e `change` ao aplicar uma escolha. Abre pelo ícone do campo, por `F4` ou por `Alt+seta para baixo`.
- Movimento só em `transform`, `opacity`, cor e sombra; com "reduzir movimento" ativo, as animações viram mudanças de cor e opacidade.

## Testes

- `npm run check` (`scripts/check.js`, só Node): analisa a sintaxe de todos os scripts JavaScript do projeto e testes com `vm.Script` (sem executá-los); confere chaves equilibradas no CSS de `app/index.html`, `app/palette.css` e `mobile/style.css` (sem contar comentários e textos); verifica a versão no `package.json`, nas notas e no `CHANGELOG.md`, se todos os testes estão no script `npm test`, caminhos de máquina e e-mails pessoais em arquivos de texto versionados e, com `node_modules` instalado, a versão mínima do Node (`engines` do `package.json`) diante da exigida pelo Electron e as partes internas do electron-builder de que o build depende (`app-builder-lib/out/asar/asar` para o `afterPack.js` e os métodos do toolset Windows usados por `scripts/nsis-paths.js`).
- `npm test` executa os testes funcionais com o Node (`node --test`).
  - `test/covers.test.js`: busca de capas e pôsteres sem internet, com respostas simuladas de cada serviço, incluindo redirecionamentos, endereços recusados e imagens falsas;
  - `test/main.test.js`: processo principal rodando no Node com um Electron falso e uma pasta temporária: gravação atômica, conflitos (inclusive durante a gravação), limites e chaves aceitas, retratos ao apagar, cópias diárias e de conflito com os seus rodízios, conferência das imagens salvas, protocolo `arquivo://`, canais iguais no `preload.js` e no `main.js` e recusa de chamadas de fora da página do app;
  - `test/app.test.js`: regras da interface carregadas no Node sem navegador: leitura de valores, datas e extratos (OFX e CSV), `hydrate()` e migrações, fatura e parcelas do cartão, duplicados na importação, vínculo dos pagamentos de fatura, repetição mensal pelo dia original, gravação em lote (falha de uma parte, conflito com cópia, mudança de fora durante uma edição, gravação ao sair) e restauração de backup, além de validação, concorrência e gravação dos comandos móveis.
  - `test/mobile.test.js`: servidor HTTP local com identidade simulada e controles da página durante uma requisição pendente ou com falha.
  - `test/installer.test.js`: geração da lista de desinstalação para arquivos em subpastas.
  - `test/release.test.js` simula a criação de uma versão, a publicação simultânea, a conferência manual e as falhas de consulta ou de tag.

O CI roda as verificações e os testes em cada pull request e a cada envio para `main`. O [fluxo de publicação](PUBLICACAO.md) repete essas verificações para novas versões. O comando `npm run test:motion` executa a suíte visual do Electron separadamente.


## Instalador

O `overrides` de `tar` no `package.json` fixa a versão 8.1.10 para o empacotador e o node-gyp. A versão 7 solicitada por essas ferramentas ainda tem alertas de segurança. Reavalie a fixação ao atualizar o electron-builder.

`make-installer.sh` roda em Linux, sem Wine:

1. `electron-builder --win dir` monta `dist/win-unpacked`. A cada build, `scripts/uninstall-list.js` enumera os arquivos individuais dessa pasta. O desinstalador só remove as subpastas que ficarem vazias.
2. `afterPack.js` aplica ícone, dados de versão e travas ao executável.
3. `scripts/nsis-paths.js` baixa (na primeira vez) as mesmas versões do NSIS que o electron-builder usa.
4. `makensis` compila `installer.nsi`, que reconhece instalação nova, atualização, reinstalação e volta de versão. O instalador e o desinstalador usam `scripts/nsis-close.ps1` para pedir a saída do Painel e aguardar até 20 segundos antes de tocar nos arquivos do programa. Se a versão em execução não responder, a operação é interrompida. Saia do Painel pela bandeja antes de tentar novamente.

### Consistência entre abas

Os registros detalhados de estudo e trabalho definem o mínimo diário. O diário admite tempo avulso acima desse mínimo. As entradas de trabalho são somadas em minutos antes da conversão para horas. As páginas do dia são atribuídas como créditos aos livros correspondentes; o Hoje móvel envia também o identificador do livro atual e recusa a alteração se a leitura mudou desde o carregamento. A aparência usa a paleta Menta fixa e a escolha de tema em `core.settings.theme`; `core.settings.palette` não controla a paleta da interface.

Na gravação desktop, data:writeGroup reúne alterações simultâneas do diário, núcleo e fichas, e trata as finanças com seus extratos em grupo separado. O processo principal verifica as versões antes de iniciar, revalida a cada troca e confere novamente o grupo inteiro antes de confirmar o sucesso. Em caso de falha, tenta desfazer em ordem inversa apenas as escritas que ainda correspondem à versão gravada pelo grupo. O grupo em conflito é preservado em cópias antes da releitura. Não há transação distribuída nem garantia de reversão se o processo for interrompido abruptamente. Os caminhos de armazenamento local do navegador e da nuvem mantêm suas regras próprias.

Em finanças, balanceEpoch identifica a última conferência manual do saldo. As marcações de contas e recebimentos usam markEpochs, e os lançamentos usam balanceApplied e balanceEpoch. Registros legados sem essas informações usam os indicadores já disponíveis. Atribuições antigas sem dia conhecido só entram em metas de períodos que cobrem o mês.

### Limites da gravação e da restauração

A seleção da pasta e a alteração das preferências só entram em vigor depois de gravar a configuração. Uma tentativa de troca pode deixar cópias na pasta de destino se a gravação final falhar. A pasta anterior continua ativa. A posição da janela e o controle de notificações usam gravação em segundo plano com nova tentativa na próxima mudança.

A substituição é atômica por arquivo. O lote tenta reverter falhas de escrita, mas uma interrupção abrupta entre arquivos pode exigir recuperação por backup. A prévia e a confirmação da restauração verificam datas de calendário impossíveis nos campos de dia de tarefas, metas, leituras, mídia, trabalho, estudos e lançamentos financeiros antes de substituir os registros.
