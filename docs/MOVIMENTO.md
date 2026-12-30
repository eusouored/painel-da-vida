# Movimento no Painel da Vida

O gesto principal é marcar um hábito em Hoje. A contagem e o anel avançam juntos para mostrar quanto do dia foi concluído. Em Hoje e Leituras, o mesmo ritmo liga a página atual à barra do livro. O usuário pode alterar o registro seguinte imediatamente.

## Escolha das bibliotecas

O renderer usa HTML, CSS e JavaScript no Electron. O aplicativo carrega as duas bibliotecas selecionadas de um único arquivo local. A aparência Menta e Grafite, o armazenamento e o componente de entrada permanecem sob controle do Painel.

| Biblioteca | Uso básico | Decisão para o Painel |
| --- | --- | --- |
| [affectUI](https://github.com/flohoeller/affectui) | Instalar componentes React individuais pelo registro do shadcn e passar os dados por propriedades. | Manter os componentes HTML existentes. |
| [NumberFlow](https://number-flow.barvian.me/vanilla) | Instanciar `NumberFlow`, configurar localidade, tempos e curva, atualizar o valor com `update`. | **Usada** nos totais de hábitos concluídos e na posição de leitura do livro. |
| [Magic UI](https://github.com/magicuidesign/magicui) | Adicionar e personalizar um componente animado React. | As barras atuais já têm forma e paleta definidas. |
| [Liquid Glass React](https://github.com/rdev/liquid-glass-react) | Envolver o conteúdo com `LiquidGlass` e modular a distorção. | Evitar refração sobre rótulos, números e campos. |
| [dnd kit](https://github.com/clauderic/dnd-kit) | Associar itens arrastáveis e áreas de destino a um gerenciador, com sensores de entrada. | Manter a ordenação existente. O check-in e o avanço de página são ações diretas. |
| [Bézier Easing](https://github.com/gre/bezier-easing) | Criar uma função com quatro coordenadas e avaliar o progresso ao longo do tempo. | A curva é fornecida diretamente ao CSS e às duas bibliotecas escolhidas. |
| [Motion Mini](https://motion.dev/docs/animate) | Importar `animate` de `motion/mini` e passar elemento, quadros e duração em segundos. | **Usada** no traçado do anel e no preenchimento das metas numéricas e da leitura. |
| [React Bits](https://github.com/DavidHDev/react-bits) | Selecionar um efeito React, incorporar o componente e personalizar suas propriedades. | Deixar títulos e fundos estáveis ao registrar dados. |
| [Animate UI](https://github.com/imskyleen/animate-ui) | Instalar componentes React com estados animados e compor os controles. | Preservar a navegação por teclado e os controles locais. |

## Ritmo

| Resposta | Duração | Curva de Bézier |
| --- | ---: | --- |
| Contagem, anel e progresso | 260 ms | `.22, .72, .24, 1` |
| Retorno de pressão | 150 ms | `.22, .80, .25, 1` |
| Alternadores | 180 ms | `.22, .80, .25, 1` |
| Traço de conclusão | 200 ms | `.2, .7, .2, 1` |
| Seleção dos dias do hábito | 120 ms | `.2, .7, .2, 1` |

O valor definitivo é escrito primeiro. O dígito animado é decorativo e fica fora da árvore de acessibilidade. Valores com diferença maior que cinco ou com mudança de quantidade de algarismos entram diretamente. Assim, a troca de 100 para 99 ou de 1.000 para 999 mantém “Pág.” livre. A barra continua acompanhando o registro. Datas e livros têm identidades próprias. Trocar de registro não anima uma diferença fictícia. Em Hoje, a lista conserva sua rolagem interna na mesma data e o botão acionado continua no ponto de toque quando o resumo muda de altura. A preferência de movimento reduzido mantém o resultado imediato e preserva as indicações de estado por cor e opacidade.

## Manutenção

- `scripts/motion.mjs` concentra a leitura do estado anterior, a comparação e as animações. `app/app.js` identifica os registros. `app/index.html` define os estilos.
- `npm run build:motion` gera `app/motion.js` com as licenças das dependências incluídas. O script de empacotamento também executa essa etapa. A execução normal funciona offline.
- `npm run check` e `npm test` verificam a base. `npm run test:motion` usa o Electron com dados fictícios, partição em memória e janela oculta.
- O teste de movimento cobre os dois temas e as duas preferências em 1320 px e em 320 px com texto a 200%. Inclui cliques consecutivos, toques nas mesmas coordenadas ao alternar entre 10 e 9 hábitos concluídos, avanços e recuos entre 99 e 100 e entre 999 e 1.000 páginas, mudança de preferência em curso, foco com Enter, troca de data e troca de livro.
- A versão móvel servida separadamente conserva os controles nativos.
