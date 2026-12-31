# Como contribuir

Obrigado pelo interesse em melhorar o Painel da Vida. Este guia explica como relatar problemas, sugerir ideias e enviar mudanças.

## Antes de começar

- Procure nas [issues](https://github.com/eusouored/painel-da-vida/issues) se o assunto já foi aberto.
- Para mudanças grandes (uma tela nova, outro formato de dados), abra uma issue antes de escrever código, para combinar o caminho.
- Falhas de segurança não vão em issue pública: veja a [política de segurança](SECURITY.md).

## Relatar um problema

Use o modelo **Relatar um problema** e inclua a versão (em **Ajustes e backup**), a versão do Windows, os passos para repetir e o que você esperava. **Nunca anexe seus arquivos de dados nem o backup .zip**: eles têm a sua vida inteira. Se precisar de um exemplo, crie dados de teste.

## Preparar o ambiente

```sh
git clone https://github.com/eusouored/painel-da-vida.git
cd painel-da-vida
npm ci
npm start
```

Para testar sem mexer nos seus dados reais, escolha uma pasta vazia na primeira abertura.

## Padrões do projeto

- A interface usa HTML, CSS e JavaScript em `app/`. Para mudar as animações, edite `scripts/motion.mjs` e gere `app/motion.js` com `npm run build:motion`.
- **Textos em português do Brasil**, diretos e sem jargão. Botões dizem o que fazem ("Salvar meta", não "Enviar").
- **Cores e espaços só pelos tokens** do topo de `app/index.html`. Texto verde sempre com contraste de pelo menos 4,5:1.
- **Acessibilidade não é opcional**: botões reais (`<button>`), rótulos em campos, foco visível, alvos de pelo menos 24 px e respeito a "reduzir movimento".
- **Dados**: qualquer campo novo precisa ser tolerado ausente ou inválido em `hydrate()`. Nunca apague dados do usuário sem confirmação e sem cópia.
- **Privacidade**: nenhuma chamada de rede nova sem discussão prévia. Nada de telemetria.

## Enviar uma mudança

1. Crie um branch a partir de `main` (`git switch -c corrige-parcelas`).
2. Faça commits pequenos, com mensagens em português que digam o que mudou para quem usa.
3. Rode `npm run check` e `npm test`. Inclua novos arquivos `test/*.test.js` no script `test` do `package.json`. Para mudanças visuais, confira os dois temas e rode `npm run test:motion`.
4. Se a mudança aparece para quem usa, registre em `CHANGELOG.md`, na seção **Não lançado**.
5. Abra o pull request preenchendo o modelo.

Antes de publicar uma versão, siga o [guia de publicação](docs/PUBLICACAO.md).

## Licença das contribuições

Ao contribuir, você concorda que o seu código seja distribuído sob a [licença MIT](LICENSE) do projeto.
