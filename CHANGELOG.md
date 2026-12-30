# Histórico de mudanças

Todas as mudanças relevantes do Painel da Vida ficam registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).
As notas completas de cada versão, como aparecem no instalador, estão em [`docs/notas-de-versao/`](docs/notas-de-versao/).

## [Não lançado]

## [2.2.2] - 2026-12-30

- A contagem de hábitos e o progresso de leitura acompanham as mudanças com transições discretas. O Painel respeita a preferência de movimento reduzido.
- Em Hoje, o botão de hábito permanece sob o dedo quando o resumo muda de altura.
- Em Hoje e Leituras, o número da página permanece separado de “Pág.” ao ganhar ou perder algarismos.

## [2.2.1] - 2026-12-30

- Nova numeração da versão 2.0.21, sem mudanças nas funcionalidades ou no formato dos dados.

## [2.0.21] - 2026-12-30

### Hábitos

- Escolha os dias da semana ao criar ou editar um hábito, inclusive em Ajustes. Hábitos sem programação continuam diários.
- No computador e no celular, o check-in de Hoje mostra apenas os hábitos programados para a data.
- Dias de descanso preservam a sequência. Alterar a programação mantém o histórico dos dias anteriores.
- Os hábitos financeiros ficam fora de Hoje e contam na constância mensal.

### Estudos, Trabalho e Saúde

- As metas diárias de estudo e trabalho consideram os dias programados nos totais da semana e do mês.
- Saúde identifica os dias de descanso e desativa o registro de hábitos nesses dias.

### Acessibilidade

- O seletor de dias se adapta a janelas estreitas e texto ampliado. O atalho Todos os dias tem área de clique de pelo menos 44 px de altura.

## [2.0.20] - 2026-12-29

### Leituras

- Em janelas estreitas, o calendário de páginas lidas organiza os dias por semana e mantém os números legíveis ao ampliar o texto. A grade de oito colunas continua disponível em janelas maiores.
- Ao voltar ao mês atual pelo teclado, o foco passa para o botão de mês anterior.

### Hoje, Leituras e Saúde

- Os indicadores de texto ganham mais espaço nas laterais quando a fonte é ampliada. No tamanho padrão, o espaçamento permanece igual.

## [2.0.19] - 2026-12-29

### Salvamento

- Os pedidos de gravação e leitura agora aguardam sua vez para evitar conflitos entre alterações simultâneas no mesmo computador.
- Ao trocar a pasta de dados, uma gravação pendente da pasta anterior não é enviada para a nova.

### Interface

- Em Trabalho, a unidade de horas fica junto do número e afastada dos botões.
- Em Mês, o quadro Planejado e realizado organiza as áreas, metas e resultados em colunas e adapta os rótulos a janelas estreitas.
- Em Hoje e no menu lateral, o foco de teclado respeita os limites dos cartões, da marca e das ações de leitura e filme.

## [2.0.18] - 2026-12-29

### Calendário e horários

- O calendário segue o tema escolhido, com mês e ano juntos e destaque compacto no dia selecionado.
- A segunda alteração do prazo de leitura é mantida. Trocar a data de uma tarefa preserva o horário.

### Interface

- Barras de rolagem mais finas, inclusive nos menus de ordenação de Leituras e Filmes e Séries.
- Filtros, gráficos e campos de data e hora seguem a paleta Menta e Grafite.
- Melhor alinhamento do saldo e indicação de foco ao navegar pelo teclado.

## [2.0.17] - 2026-12-29

### Hábitos de hoje

- A lista de hábitos agora deixa espaço para o contorno de foco e a animação de conclusão, sem cortar as laterais.
- Os raios ficam menores e um pouco mais altos, mantendo a posição e o tamanho do botão.

## [2.0.16] - 2026-12-29

### Estudos e Vida financeira

- Em janelas estreitas, o prazo da próxima prova aparece acima do nome e da data. O texto continua legível mesmo quando faltam mais de 100 dias.
- Em Vida financeira, as setas ficam alinhadas dos dois lados do mês. Ao navegar para outro mês em uma janela estreita, o botão “Mês atual” aparece abaixo das setas.

## [2.0.15] - 2026-12-29

### Estudos e Hoje

- Em Novo curso e Editar curso, os botões para anexar certificados e adicionar matérias se ajustam à largura disponível. O exemplo da meta aparece inteiro abaixo do campo.
- Na prévia do filme em Hoje, títulos longos se ajustam à janela sem exigir rolagem horizontal.

## [2.0.14] - 2026-12-29

### Hoje e Leituras

- Ao corrigir a página atual, o diário desconta primeiro os créditos mais recentes do mesmo livro. Avançar novamente não duplica o total anual.
- O vínculo de leitura do dia é preservado na virada da data. O progresso sem data de início mantém seu ano de referência.
- Páginas anteriores ao início do livro ficam avulsas. No cartão de Hoje, você pode vinculá-las e antecipar o início da leitura sem confirmação.

## [2.0.13] - 2026-12-28

### Leituras

- Seu ano de leitura contabiliza o progresso e respeita as datas do diário.
- Ajuste as páginas sem confirmação, inclusive retroativamente. Ao concluir pelo cartão, é possível desfazer diretamente nele.
- O mínimo do plano acompanha o livro atual, sem apagar páginas de outra obra.

## [2.0.12] - 2026-12-28

## Registro de páginas

- Em Hoje, use +, − ou digite o total de páginas de uma vez, inclusive em dias anteriores. O ajuste é aplicado sem janelas de confirmação ou avisos de rotina.

## [2.0.11] - 2026-12-28

## Datas em Saúde e Vida financeira

- Em janelas estreitas, o campo de prazo agora mostra o ano inteiro ao lado do calendário, mesmo com o texto ampliado a 200%. O tamanho da fonte e a área de clique foram mantidos.

## [2.0.10] - 2026-12-28

## Cronômetros e animações

- O cronômetro de Trabalho mantém o tempo medido quando os horários arredondados mudariam a duração. Expedientes acima de 24 horas exigem ajuste antes de salvar.
- Em Estudos e Trabalho, o foco acompanha as ações do cronômetro. As transições são discretas, sem pulsação contínua ou efeito elástico, e respeitam a preferência por movimento reduzido.

## Configurações e backups

- A mudança da pasta de dados só é confirmada após salvar a configuração. Se a gravação falhar, a pasta anterior continua ativa.
- O painel avisa quando uma preferência não pode ser salva e recupera o horário anterior do lembrete.
- A restauração verifica datas impossíveis antes de substituir os registros.

## [2.0.9] - 2026-12-28

## Leitura, registros e navegação

- A interface volta à paleta Menta e Grafite nos modos claro e escuro. As ações de concluir um livro e marcar um filme como visto usam texto discreto.
- As capas e os pôsteres deixam de exibir pixels claros nos cantos.
- Em Estudos e Trabalho, os gráficos e os registros recentes se adaptam a telas estreitas com texto ampliado. Ao apagar um registro, a confirmação começa em Manter e o foco continua na mesma área.
- O saldo e as horas de hoje mostram os valores completos com texto ampliado.
- Ao concluir um livro em Hoje, o foco passa para a próxima leitura ou para Escolher livro. Desfazer retorna ao livro original.

### Corrigido
- Capas e pôsteres usam um único recorte nos cantos para evitar pixels claros nas bordas.
- A ferramenta de empacotamento usa versões corrigidas de minimatch e semver.

## [2.0.8] - 2026-12-28

### Corrigido
- No desktop, uma alteração externa detectada ao final de uma gravação em grupo passa a gerar conflito.
- A leitura de registros financeiros tolera datas e marcadores mensais malformados sem impedir novos pagamentos e aportes.

## [2.0.7] - 2026-12-28

- Hoje permite concluir a leitura na data selecionada e marcar a recomendação como assistida. A fila evita repetir a última indicação quando há outro filme.
- O registro de páginas considera o livro em destaque e permite confirmar o uso de páginas antigas sem vínculo.
- Ajustes oferece Menta e grafite, Bosque, Maré e Ocaso nos modos automático, claro e escuro.
- Estudos e Trabalho conciliam tempo avulso e lançamentos detalhados. Os avisos urgentes têm prioridade e os hábitos financeiros ficam fora de Hoje.
- Metas respeitam datas. Correções de lançamentos, pagamentos e recebimentos ajustam o saldo sem desfazer uma conferência manual posterior.
- A gravação no computador verifica em conjunto os arquivos relacionados e tenta restaurar o grupo em caso de falha.

## [2.0.6] - 2026-12-26

- O Painel detecta remoções de arquivos sincronizados e verifica se os dados mudaram durante a criação de um retrato.
- Se houver falha ao salvar ou conflito pendente, o Painel mantém a pasta atual até a revisão das alterações.
- A desinstalação preserva arquivos extras nas subpastas do programa.
- Consultas repetidas ao Apple Books reutilizam por até cinco minutos os detalhes de edições já consultadas com sucesso.

## [2.0.5] - 2026-12-26

- Ampliamos a busca de mangás para até 24 resultados e ajustamos o desempenho das buscas.
- Padronizamos os espaçamentos dos cartões e corrigimos contornos e alinhamentos nos dois temas.
- Melhoramos a leitura dos formulários de Estudos e dos valores de Vida financeira em janelas estreitas.

## [2.0.4] - 2026-12-23

- A pílula “Recomendado” acompanha o centro das letras minúsculas do título do filme. O texto fica centralizado dentro da pílula, inclusive quando ela passa para outra linha ou o zoom muda.

## [2.0.3] - 2026-12-22

- Na aba Hoje, o texto “Recomendado” fica centralizado quando a pílula passa para a linha abaixo do título do filme. O tamanho da fonte e o alinhamento ao lado do título foram preservados.

## [2.0.2] - 2026-12-22

- O Painel da Vida e o Electron de desenvolvimento usam identificadores separados no Windows. Isso evita que a barra de tarefas mostre o nome e o ícone do Electron no lugar da marca do Painel.
- Na aba Hoje, a pílula do filme passou a dizer “Recomendado”, com o texto centralizado e alinhado ao título.

## [2.0.1] - 2026-12-22

- A comparação de backups agora associa os valores aos cabeçalhos de linha e coluna e reorganiza as datas e contagens em telas estreitas.
- A prévia e a confirmação de restauração abrem no título. Na confirmação, o primeiro Tab leva a Cancelar.
- A prévia aceita backups antigos sem data de exportação e exibe as datas disponíveis no formato brasileiro.

## [2.0.0] - 2026-12-21

- O backup usa o mesmo retrato dos registros para listar e copiar anexos. Capas compartilhadas são lidas uma vez.
- A exportação verifica os limites de restauração e avisa quando um arquivo não pode ser incluído.
- Concluir um livro no Hoje móvel preserva os horários de sono e as quantidades de outros hábitos ainda em edição.
- Mantivemos o formato dos dados e a compatibilidade com os backups anteriores.

## [1.3.38] - 2026-12-21

- Padronizamos em 16 px o espaçamento entre os quadros nas nove abas e no Hoje móvel.
- Removemos margens duplicadas e alinhamos os espaçamentos das grades de livros, filmes e metas.

[Notas da versão 1.3.38](docs/notas-de-versao/1.3.38.md)

## [1.3.37] - 2026-12-21

- Em Filmes e Séries, a confirmação de um título visto deixa livre o botão do próximo item em janelas estreitas.
- O foco do teclado acompanha a sequência de registros na Watchlist.

[Notas da versão 1.3.37](docs/notas-de-versao/1.3.37.md)

## [1.3.36] - 2026-12-21

- Estudos e Mês preservam o foco ao navegar pelos calendários. Os dias ficam mais separados com texto ampliado.
- A contagem mensal desconsidera dias vazios após desfazer um registro.
- Leituras mantém o livro escolhido visível. A Watchlist vazia diferencia a fila do histórico de títulos vistos.

[Notas da versão 1.3.36](docs/notas-de-versao/1.3.36.md)

## [1.3.35] - 2026-12-21

- Hoje oferece dois modelos de grade semanal. A aba Mês reúne calendário, indicadores e revisão mensal.
- Estudos, Trabalho e Saúde destacam provas, atrasos e consultas nas datas correspondentes.
- Leituras reorganiza o acervo e as metas. Filmes e Séries simplifica o registro em Watchlist e Vistos.

[Notas da versão 1.3.35](docs/notas-de-versao/1.3.35.md)

## [1.3.34] - 2026-12-21

- Sono diferencia alterações pendentes de horários salvos, mantém o foco ao voltar para hoje e apresenta erros junto aos campos.
- Ajustamos as ações dos formulários em telas estreitas, os nomes acessíveis do gráfico de sono e o botão Desfazer.
- Trabalho pede confirmação antes de descartar alterações de tarefas.

[Notas da versão 1.3.34](docs/notas-de-versao/1.3.34.md)

## [1.3.33] - 2026-12-21

- Saúde ganhou um editor de sono com gráfico semanal interativo, ajuste de metas e resumo dos últimos 30 dias. Os registros são compartilhados com Hoje.
- Hoje distingue a data atual do dia em edição. O cabeçalho usa o símbolo oficial e os controles de data ficam alinhados.
- Leituras alinha o plano e as metas em duas colunas. As capas e as metas têm rolagem independente.
- Trabalho ganhou um calendário para tarefas e entregas. Estudos, Filmes e Séries priorizam o registro das atividades.
- Ajustamos a alça de reordenação dos pilares e a apresentação de textos e controles em janelas estreitas.

[Notas da versão 1.3.33](docs/notas-de-versao/1.3.33.md)

## [1.3.32] - 2026-12-21

- Hoje e Leituras compartilham o cartão do livro, com registro por obra, total diário, conclusão automática e opção de desfazer. O celular confere o livro antes de gravar.
- Metas e resumo anual usam a mesma contagem. A galeria de capas tem rolagem própria e a estante permite iniciar releituras e revisar possíveis duplicatas.
- Livros e mangás ganharam sugestões com prévia e preenchimento automático. Os acervos carregam em lotes e separam itens sem data.
- A criação de cadastros usa rascunhos. Há comparativos semanais, lembretes de cuidados, exportação para calendário, detalhamento financeiro e comparação antes de restaurar backups.
- Padronizamos cores e avisos nos temas claro e escuro e corrigimos a exibição dos controles com texto ampliado.

[Notas da versão 1.3.32](docs/notas-de-versao/1.3.32.md)

## [1.3.31] - 2026-12-20

- Em Hoje, os avisos mostram ícones e um resumo por item. Clique no aviso para abrir a área correspondente.
- O plano de leitura reúne capa, progresso, páginas de hoje e campos editáveis. O mínimo diário aparece junto ao registro de hoje.
- O resumo anual mostra os livros concluídos do mais recente ao mais antigo, com capa, autor, data e número de páginas. Use as setas para mudar o ano do painel.
- O calendário de leitura soma as páginas de cada semana na coluna à direita. Nas semanas que atravessam dois meses, o total considera apenas os dias do mês exibido.

## [1.3.30] - 2026-12-20

- Na aba Hoje, o texto “Recomendação” ficou maior e mais legível. A pílula acompanha a altura das letras maiúsculas do título do filme.
- Em janelas estreitas com texto ampliado, o cabeçalho pode ocupar a largura do cartão. O pôster fica ao lado da duração e a sinopse ganha uma linha inteira.

## [1.3.29] - 2026-12-20

- Em Saúde, Estudos, Trabalho e Ajustes, os exemplos aparecem abaixo do campo “Nome” e podem ocupar mais de uma linha. Eles continuam visíveis em janelas estreitas com o texto ampliado.
- O exemplo acompanha o pilar escolhido e fica associado ao campo para leitores de tela.

## [1.3.28] - 2026-12-20

- No cadastro de hábitos, os rótulos “Ícone” e “Nome” ficam separados e os botões do seletor têm pelo menos 44 × 44 px. A biblioteca se adapta a janelas estreitas e baixas.
- “Todas as categorias” e “Uma quantidade” aparecem por inteiro com texto ampliado. Esc fecha primeiro a lista de opções e o foco permanece no campo ao trocar o tipo de registro.
- Na grade “Esta semana”, os pontos têm mais contraste nos dois temas. Pontos sólidos indicam dias disponíveis sem registro. Os vazados indicam dias futuros. A dica ao passar o mouse não cobre o ponto selecionado.
- Em Hoje, o texto de “Recomendação” fica centralizado na pílula, com o mesmo tamanho da fonte.

## [1.3.27] - 2026-12-20

- Em Saúde, Estudos, Trabalho e Ajustes, escolha entre 96 ícones para seus hábitos. O Painel sugere opções pelo nome e pelo pilar. A busca funciona sem internet.
- A escolha manual é mantida ao renomear o hábito. Use “Usar sugestão” para voltar à escolha automática.
- Em Hoje, a grade “Esta semana” mostra o ícone de cada hábito e o total de dias ou de quantidades registradas. Os registros continuam editáveis pela grade.

## [1.3.26] - 2026-12-19

- Na aba Hoje, a pílula “Recomendação” acompanha a altura das maiúsculas do título também em janelas estreitas, sem alterar o tamanho da fonte.

## [1.3.25] - 2026-12-19

- Na aba Hoje, a pílula “Recomendação” acompanha a altura das letras maiúsculas do título do filme.
- O texto da pílula ficou um pouco menor e foi centralizado pelo corpo das letras, sem usar a cedilha ou o til como referência.

## [1.3.24] - 2026-12-19

- A exclusão de dados é interrompida se a cópia obrigatória falhar ou se o arquivo tiver mudado no disco. Cópias feitas no mesmo segundo ficam separadas.
- A restauração avisa quando faltam anexos ou quando uma parte antiga não pôde ser apagada.
- No celular, os botões aguardam a conclusão de cada operação. Mensagens orientam como proceder se o dia mudar no computador ou se a resposta demorar.

## [1.3.23] - 2026-12-19

- Em Filmes e Séries, a orientação “Buscar por título ou anotação” continua visível enquanto você digita, mesmo em janelas estreitas com texto ampliado.
- Nas sugestões de filmes, a duração fica em uma linha própria quando há pouco espaço.
- Se o pôster não carregar, um aviso mais curto confirma que os dados disponíveis foram preenchidos.

## [1.3.22] - 2026-12-19

- Em janelas estreitas, o plano de leitura, a grade semanal e os filtros se reorganizam conforme o espaço e o tamanho do texto.
- A busca de filmes distingue títulos não encontrados de falhas de conexão. Você pode repetir a busca sem digitar o título de novo.
- A prévia do pôster acompanha a busca atual sem esperar pelos downloads da busca anterior.
- Na tela de cadastro, as sugestões deixam espaço para os campos e mantêm a duração junto à unidade. A ordenação por teclado mantém o foco.

## [1.3.21] - 2026-12-19

- Na aba Hoje, o texto do selo “Recomendação” permanece alinhado ao título do filme quando o cartão muda de posição.

## [1.3.20] - 2026-12-19

- Na aba Hoje, o cartão do livro reúne capa, página atual, barra de progresso e registro diário em menos espaço.
- A recomendação de filme mostra o pôster, o título, o selo de recomendação e a duração com um relógio verde. A sinopse pode ser expandida e o pôster pode ser ampliado.
- Os dois cartões mantêm as capas e os títulos alinhados em janelas largas e estreitas.

## [1.3.19] - 2026-12-19

- Hoje: o botão de adicionar páginas avança a leitura atual, mesmo após trocar de livro no mesmo dia.
- Filmes e séries: uma nova seleção troca o pôster do cadastro. Se a imagem estiver indisponível, a ficha mostra o título novo sem o pôster anterior.

## [1.3.18] - 2026-12-19

- Hoje: leitura e recomendação de filme em dois quadros de largura inteira, com duração e sinopse do filme.
- Filmes e séries: prévia do pôster nas sugestões e preenchimento de título, duração e sinopse quando disponíveis.

## [1.3.17] - 2026-12-19

- Hoje: avisos clicáveis com categoria destacada e capas maiores nos cartões de filme e leitura.

## [1.3.16] - 2026-12-19

- Nomes mais legíveis para o instalador, a pasta do ZIP portátil e os backups exportados.

## [1.3.15] - 2026-12-19

- Hoje: contador de avisos em âmbar e cartões compactos de filme e leitura entre os avisos e a semana. As páginas lidas podem ser registradas no cartão do livro atual.

## [1.3.14] - 2026-12-18

- Hoje no celular: check-in de hábitos e registro de sono pelo navegador, com acesso privado opcional pelo Tailscale Serve.
- Filmes e séries: o título completo permanece salvo ao escolher uma sugestão, e a busca pede a localização em português do Brasil.

## [1.3.13] - 2026-12-16

- Tema escuro: removido o contorno claro dos cartões.

## [1.3.12] - 2026-12-16

### Alterado

- A cadeia de compilação usa electron-builder 26.18 com o toolset de NSIS fornecido pelo empacotador.

### Corrigido

- A restauração salva as alterações pendentes antes da cópia de segurança e diferencia gravação completa, partes na fila e conflitos.
- A leitura de backups limita a descompactação de dados e anexos e reaproveita a importação de anexos compartilhados.
- O instalador pede a saída do Painel e interrompe a atualização ou remoção se o aplicativo continuar aberto. A 1.3.11 deve ser encerrada pela bandeja antes da atualização.
- A busca de capas resolve redirecionamentos relativos a partir do endereço atual e libera o temporizador quando a criação da requisição falha.

## [1.3.11] - 2026-12-16

- Hoje: títulos longos quebram dentro do cartão Filme de hoje.
- Sugestões de filmes: em janelas estreitas, ano, tipo e duração aparecem abaixo do título.

## [1.3.10] - 2026-12-16

- Hoje: Tab sai da lista de horas ou minutos e segue para o próximo controle.
- Leituras e Filmes e Séries: ao voltar da busca de capas, o teclado retorna ao editor. Ao fechar o editor, o foco volta ao cartão de origem.
- Cancelar durante o salvamento da capa preserva a capa e os dados já cadastrados. Em janelas estreitas, a busca ocupa menos espaço enquanto carrega.
- Filmes e Séries: o foco acompanha o filme ao mudar de seção pelo teclado.

## [1.3.9] - 2026-12-16

- A busca de livros e mangás explica quais dados são enviados aos catálogos e quando o código de uma edição é consultado no Apple Books.

## [1.3.8] - 2026-12-16

- Hoje: em janelas estreitas, a grade semanal mantém os sete dias visíveis e mostra o nome de cada hábito acima da linha.
- Sono: os campos de dormir e acordar se empilham quando falta espaço. Horas, minutos e limpeza ficam separados, e a lista de opções se ajusta ao espaço disponível.
- A janela do Painel pode ser reduzida até 320 px de largura no Windows.

## [1.3.7] - 2026-12-16

- Pesquisa de capas: trocar entre Livro e Mangá durante a busca descarta a resposta anterior e carrega a opção escolhida.
- Livros e filmes: em janelas estreitas, o formulário aparece antes da capa e o foco inicial fica visível.
- Acessibilidade: sugestões de filmes anunciam a opção ativa sem tirar o foco do campo. Os registros de humor e os controles de capas e pôsteres têm nomes e papéis acessíveis consistentes.

## [1.3.6] - 2026-12-16

- Hoje: avisos, agenda de cuidados e hábitos da semana na coluna direita. Um filme da fila é sorteado por dia.
- Leituras: total anual de páginas por livro concluído e média mensal. Pesquisa de livros e mangás com preenchimento dos dados disponíveis.
- Filmes e séries: cartões da fila alinhados, com duração dos filmes quando disponível.

## [1.3.5] - 2026-12-12

### Alterado
- Hoje: o progresso dos hábitos fica direto sobre o verde do topo, sem caixa em volta. Em telas estreitas, o sol fica mais baixo para não passar por trás desse texto.
- O verde do topo do Hoje virou uma cor do tema (`--hoje-grad`, com sombra e vidro próprios), definida junto com as demais cores de cada tema.

## [1.3.4] - 2026-12-12

### Alterado
- Com “Mostrar animações” desligado no Windows (reduzir movimento), nada no painel desliza, cresce ou quica: a mola dos botões, a seta dos avisos e o botão de liga e desliga param de se mexer. Marcar, desmarcar, abrir janelas e os avisos de salvo continuam aparecendo, com mudança suave de cor e transparência.

## [1.3.3] - 2026-12-12

### Alterado
- Vida financeira: os cartões do mês ficam em duas colunas por sentido do dinheiro. À esquerda, Quanto entra e Reserva e objetivos; à direita, Contas do mês, Cartões de crédito e Dívidas. Despesas do ano vai para a coluna em que as duas ficam com alturas mais parecidas. Orçamento por categoria vem logo abaixo, na largura toda. Em telas estreitas, a ordem continua entradas, contas, cartões, dívidas, contas do ano e reserva.
- Saúde: o Sono abre a página na largura toda; embaixo, Rotina do corpo fica ao lado de Metas e Consultas, sem vão embaixo da coluna mais curta.
- Semana: as caixas da Revisão da semana crescem até o fim da coluna, em vez de deixar espaço vazio dentro do cartão.

## [1.3.2] - 2026-12-12

Volta para a interface da 1.3.1. As versões 1.4.0 a 1.4.2 (visual novo e conexão com o Letterboxd) foram retiradas; desta linha entram só as partes abaixo.

### Adicionado
- Importação de extrato em etapas: arquivo e resumo, possíveis duplicados, pagamentos e contas, e confirmação. As etapas sem nada para decidir são puladas.

### Alterado
- Hoje: o topo da página ganha fundo verde com o sol do Painel ao fundo.
- Caixas de texto só esticam para baixo, dentro da largura do cartão, entre uma altura mínima e uma máxima.

### Corrigido
- O aviso “Você ainda não fez o check-in” usa o mesmo critério do lembrete do Windows: humor, sono, nota ou algum hábito marcado.
- Estornos no cartão abatem o gasto da categoria no orçamento em vez de serem ignorados.
- Uma compra no cartão com data no fim da descrição (por exemplo “compra 05/11”) não é mais lida como parcela 5 de 11.

## [1.3.1] - 2026-12-06

### Adicionado
- Trabalho: o expediente pode ser pausado e retomado. O tempo em pausa não conta como trabalho e aparece no campo “Pausas” ao lançar as horas, que também pode ser preenchido à mão (por exemplo 45 ou 1h30).
- Encerrar o expediente durante uma pausa usa como fim o horário em que a pausa começou.

### Corrigido
- A duração calculada na janela “Lançar horas” passa a se atualizar enquanto os horários são digitados.

## [1.3.0] - 2026-12-05

### Segurança
- Electron atualizado de 33 para 45.6.1 (Chromium com as correções de segurança atuais); Node 22.12 ou mais novo para desenvolver.
- Arquivos anexados (certificados e anexos restaurados de backup) só são aceitos se o conteúdo for de fato PDF, PNG, JPG ou WebP.
- Política de conteúdo também bloqueia molduras e envio de formulários para fora.

### Alterado
- Pagamentos de fatura no extrato do banco ficam vinculados ao cartão e à fatura que quitam (pelo valor da fatura, pelo nome do cartão ou por haver um cartão só; dá para ajustar ao editar o lançamento). Eles tiram o valor do saldo e marcam a fatura como paga, mas não contam como gasto de novo quando as compras da fatura já estão lançadas.
- Importação de extratos: só são eliminados sozinhos os duplicados confirmados, com o mesmo identificador da transação vindo da mesma conta de origem (o banco e a conta do OFX são guardados). Lançamentos só parecidos, com mesma data, descrição e valor, aparecem como possíveis duplicados para você decidir, e entram por padrão.
- Tarefas e provas que se repetem todo mês guardam o dia original: uma do dia 31 vence em 28 ou 29 de fevereiro e volta ao dia 31 em março.

### Corrigido
- Uma parte que não conseguia ser gravada impedia a gravação de todas as outras.
- Uma mudança vinda de outro computador podia ser sobrescrita sem aviso quando chegava durante uma edição; agora a sua versão é guardada em `copias/<parte> (conflito …).json` antes de abrir a mais nova, também nos conflitos ao gravar.
- Restaurar um backup podia apagar o próprio retrato de segurança tirado antes; se o retrato falhar, a restauração não acontece.
- Ao sair, o painel espera até 15 s pelas gravações pendentes (antes, 3 s) e também grava quando a janela perde o foco e quando o Windows avisa que vai encerrar a sessão.
- A migração do salário de versões antigas para a lista de rendas nunca rodava.
- Editar uma compra parcelada no cartão movia a parcela para a fatura errada; parcelas agora somam exatamente o valor da compra.
- A sugestão "guardar dinheiro" voltou a abrir o editor do objetivo; metas antigas de humor mantêm a medida no formulário.
- Valores com o sinal de menos tipográfico (−) nos extratos são lidos.

### Removido
- Código e estilos que não eram mais usados (cerca de 16 funções, 12 ações e 280 seletores de CSS).

### Desenvolvimento
- Testes novos do processo principal (`test/main.test.js`) e das regras da interface (`test/app.test.js`); `npm test` roda todos e a publicação só gera o instalador com eles passando.
- `npm run check` confere todos os arquivos versionados atrás de dados pessoais, as chaves do CSS sem contar comentários, a versão do Node exigida pelo Electron e as partes internas do electron-builder de que o build depende.

## [1.2.0] - 2026-12-05

### Adicionado
- Sugestões de títulos enquanto se digita o nome de um filme, série ou anime, com o pôster da sugestão escolhida (verificado como as capas).

### Alterado
- Fila e histórico de filmes e séries com pôsteres grandes em vez de miniaturas.

## [1.1.1] - 2026-11-30

### Corrigido
- Datas cortadas nos campos "Começa em" e "Termina em" das contas.
- Janela fechava ao arrastar a seleção de um texto e soltar o mouse fora dela.
- Opções longas cortadas em campos estreitos das janelas de cadastro; janelas um pouco mais largas.
- "Vida financeira" cortado no menu lateral quando havia aviso ao lado.

### Removido
- Marcação "Na biblioteca" dos livros (filtro, etiqueta e opção "Já tenho este livro"). Os dados antigos continuam guardados.

## [1.1.0] - 2026-11-29

### Adicionado
- Nova identidade visual: logo do sol de sete raios (um por dia da semana, com o de hoje vazado) e ícones novos para o app, a barra de tarefas, a bandeja e o instalador.
- Escala de verdes da marca, do menta `#84E3A7` ao profundo `#0B866A`, nos temas claro e escuro e no mapa do ano.
- Botões com resposta ao toque: compressão ao apertar e retorno com impulso; degradê e faixa de luz nos botões principais; sete raios ao concluir um hábito ou passo.
- Instalador que reconhece instalação nova, atualização, reinstalação e volta de versão, com arte da marca, atalho opcional na área de trabalho e link para as novidades.
- Licença MIT e código público.
- Busca de pôsteres no JustWatch e no IMDb (filmes e séries) e no Kitsu, AniList e JustWatch (animes), com as mesmas verificações de segurança das capas de livro.
- Testes automáticos da busca de capas (`npm test`), também rodando na integração contínua.

### Alterado
- Desinstalador explica que os dados ficam na pasta do usuário e confirma ao terminar.
- Com "reduzir movimento" ativo no Windows, as animações viram apenas mudanças de cor e opacidade.

### Corrigido
- Busca de pôsteres de filmes quase sem resultados: a loja do Apple TV deixou de responder a essas buscas e foi substituída.
- Vistos gigantes na grade "Esta semana" da tela Hoje.
- Nomes cortados no menu lateral ("Vida financei…").
- Capas sem imagem com estilos diferentes entre livros, filmes e cursos.
- Texto de listas de opções estreitas cortado no meio da palavra.

### Removido
- Código da tela Mente, que já não aparecia no menu. Os registros antigos continuam nos dados e no backup.

## [1.0.28]

### Adicionado
- Hoje em cartões: sono, hábitos, humor com nota por momento, leitura, dinheiro, próximos passos e avisos.
- Horas de trabalho por duração ou por horário de início e fim.
- Estante com busca e filtros; filmes e séries com total de episódios.
- Provas que se repetem e tarefas repetidas sem duplicar.

### Corrigido
- Restaurar um backup grava também as partes ilegíveis, e o painel guarda uma cópia antes de restaurar ou apagar.
- Parcelas com centavos diferentes não são mais contadas em dobro.
- Ao desligar o Windows, o painel grava o que falta sem segurar o desligamento.
- Finanças e Hoje muito mais rápidos com muitas compras parceladas.

[Não lançado]: https://github.com/eusouored/painel-da-vida/compare/v1.3.5...HEAD
[1.3.5]: https://github.com/eusouored/painel-da-vida/compare/v1.3.4...v1.3.5
[1.3.4]: https://github.com/eusouored/painel-da-vida/compare/v1.3.3...v1.3.4
[1.3.3]: https://github.com/eusouored/painel-da-vida/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/eusouored/painel-da-vida/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/eusouored/painel-da-vida/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/eusouored/painel-da-vida/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/eusouored/painel-da-vida/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/eusouored/painel-da-vida/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/eusouored/painel-da-vida/releases/tag/v1.1.0
