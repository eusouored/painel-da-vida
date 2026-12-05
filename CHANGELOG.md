# Histórico de mudanças

Todas as mudanças relevantes do Painel da Vida ficam registradas aqui.
O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).
As notas completas de cada versão, como aparecem no instalador, estão em [`docs/notas-de-versao/`](docs/notas-de-versao/).

## [Não lançado]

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

[Não lançado]: https://github.com/eusouored/painel-da-vida/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/eusouored/painel-da-vida/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/eusouored/painel-da-vida/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/eusouored/painel-da-vida/releases/tag/v1.1.0
