# Política de segurança

## Versões com correções

Só a versão mais recente recebe correções de segurança. Atualize sempre pelo instalador da [última versão](https://github.com/eusouored/painel-da-vida/releases/latest).

## Como relatar uma falha

**Não abra issue pública.** Use o relato privado do GitHub: na aba **Security** do repositório, clique em **Report a vulnerability**. Só os mantenedores veem o relato.

Inclua, se puder:

- o que a falha permite (por exemplo, ler arquivos fora da pasta de dados ou executar código);
- a versão do Painel da Vida e do Windows;
- os passos para reproduzir, com dados de teste.

Você recebe uma resposta em até 7 dias. Quando a correção sair, o relato é publicado com o crédito para você, se quiser.

## O que está no escopo

- O aplicativo (`main.js`, `preload.js`, `covers.js` e `app/`).
- O instalador e o desinstalador (`installer.nsi`).

Problemas no Electron, no Chromium ou em serviços de capas de terceiros devem ser relatados aos respectivos projetos.
