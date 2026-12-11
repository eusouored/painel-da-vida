# Histórico de mudanças

Todas as mudanças relevantes do Painel da Vida ficam registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).
As notas completas de cada versão, como aparecem no instalador, estão em [`docs/notas-de-versao/`](docs/notas-de-versao/).

## [Não lançado]

## [1.4.2] - 2026-12-11

### Alterado
- Cartões, pares de cartões, avisos e blocos recolhíveis perdem o contorno fino (bem visível no tema escuro); eles se separam do fundo pela cor e pela sombra.

## [1.4.1] - 2026-12-11

### Corrigido
- O botão “Conectar” da janela do Letterboxd não fica mais cortado. Botões nunca encolhem abaixo do próprio texto; quem cede espaço é o campo ao lado.
- Letterboxd: quando o site recusa a leitura automática, a janela diz isso (com o código da resposta) e indica a importação do .zip, em vez de dizer que o perfil não existe.
- A lista de horas do cartão Sono (Saúde) cabe dentro do cartão e tem fundo sólido.
- Cartões em duas colunas terminam na mesma linha, sem vão embaixo da coluna mais curta, e não encostam no cartão seguinte em telas estreitas.
- Campos de data com a mesma altura dos outros; selo de avisos do menu recolhido não cobre mais o ícone; cartões de curso da mesma linha com a mesma altura.
- Espaços: “R$” e o saldo, o valor de horas e a borda, “Mudar a meta” e o botão ao lado; textos de exemplo que cortavam em Saúde e no humor ficaram mais curtos; o painel do humor tem um só botão de fechar.
 - 2026-12-11

### Adicionado
- Filmes e séries: conexão com o Letterboxd pelo nome de usuário. O diário público é lido a cada 6 horas (ou na hora, pelo botão) e cada filme registrado lá entra como visto, com data e nota. Também dá para importar a exportação do Letterboxd (.zip ou .csv).
- Importação de extrato em etapas: arquivo e resumo, possíveis duplicados, pagamentos e contas, e confirmação. As etapas sem nada para decidir são puladas.

### Alterado
- Visual novo: menu flutuante, cartões de cantos largos, botões em pílula e um cartão de destaque verde por página, nos temas claro e escuro.
- Hoje: o topo virou um cartão “Seu dia” com o progresso dos hábitos e atalhos para lançar gasto, começar a estudar e começar o expediente; o resumo do mês mostra quanto está livre com uma barra de contas e reserva. Saíram selos repetidos.
- Cartões de alturas diferentes ficam em duas colunas sem vãos em Finanças, Estudos, Semana e Saúde.
- Cantos concêntricos: blocos dentro de cartões usam o raio do cartão menos o espaçamento, para as curvas correrem paralelas.
- Caixas de texto só esticam para baixo, dentro da largura do cartão, entre uma altura mínima e uma máxima.
- Gráficos e calendário de leitura mostram os dias da semana como seg, ter, qua… em vez de letras soltas.
- Filmes e séries: a seção “Vendo agora” saiu. Os títulos em andamento ficam na fila, marcados como “Em andamento”.
- Os pôsteres trocam os botões “Começar” e “Reabrir” por estrelas clicáveis. Dar nota a um título da fila o marca como visto hoje, com opção de desfazer; clicar de novo na nota atual tira a nota.
- Títulos, tipo e estrelas ficam alinhados entre os pôsteres de uma mesma linha, e os cartões lado a lado (como Metas e Próximos passos) têm a mesma altura.
- As listas de escolha do app inteiro ganham a mesma seta desenhada, centrada e com folga da borda, e a mesma altura dos campos ao lado.

### Corrigido
- O aviso “Você ainda não fez o check-in” usa o mesmo critério do lembrete do Windows: humor, sono, nota ou algum hábito marcado.
- Estornos no cartão abatem o gasto da categoria no orçamento em vez de serem ignorados.
- Uma compra no cartão com data no fim da descrição (por exemplo “compra 05/11”) não é mais lida como parcela 5 de 11.
- Com “reduzir movimento” ligado, os botões não fazem mais o efeito de mola.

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

[Não lançado]: https://github.com/eusouored/painel-da-vida/compare/v1.4.2...HEAD
[1.4.2]: https://github.com/eusouored/painel-da-vida/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/eusouored/painel-da-vida/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/eusouored/painel-da-vida/compare/v1.3.1...v1.4.0
[1.3.1]: https://github.com/eusouored/painel-da-vida/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/eusouored/painel-da-vida/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/eusouored/painel-da-vida/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/eusouored/painel-da-vida/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/eusouored/painel-da-vida/releases/tag/v1.1.0
