# Hoje no celular

A partir da versão 1.3.14, o Painel da Vida pode servir a tela Hoje a partir do Windows. Você pode marcar hábitos, salvar quantidades e registrar ou limpar os horários de sono. Os registros usam a mesma pasta de dados do aplicativo. A noite fica no dia em que você acordou, no horário local do computador.

## Páginas lidas

O celular mostra o título e a posição da leitura atual. Registre as páginas lidas hoje **nesse livro**. Ao trocar de livro no computador, atualize o celular. O Painel recusa alterações da tela antiga e mantém o valor digitado para conferência. Sem um livro atual, o campo mostra o total diário. Use o computador para reduzir páginas já atribuídas a livros concluídos.

## Ativar

1. Instale a versão 1.3.14 ou posterior, abra o Painel e confira a pasta de dados.
2. Entre no Tailscale no PC e no celular com a mesma conta. No Windows, execute `tailscale status --json` e encontre o nome do PC em `Self.DNSName` e o login em `User` na chave que corresponde a `Self.UserID`.
3. Salve o arquivo `mobile.json` em `%APPDATA%\Painel da Vida` com este formato. Use o nome DNS do seu computador sem o ponto final, com `https://`, e substitua o login pelo da sua conta.

   ```json
   {
     "origin": "https://computador.exemplo.ts.net",
     "login": "pessoa@example.test"
   }
   ```

4. Encerre o Painel pela bandeja e abra-o novamente. O serviço passará a escutar em `127.0.0.1:37291`.
5. Execute `tailscale serve status` para conferir se a porta HTTPS 443 já é usada por outro serviço. Se estiver livre, execute o comando abaixo. Caso o Tailscale peça para habilitar certificados HTTPS, conclua a etapa na conta e execute o comando novamente.

   ```powershell
   tailscale serve --bg http://127.0.0.1:37291
   ```

6. Confirme em `tailscale serve status` que a URL está disponível apenas na sua rede Tailscale. Abra essa URL no navegador do celular conectado ao Tailscale. O computador precisa estar ligado e o Painel em execução. Fechar a janela para a bandeja mantém o Painel em execução.

## Ao salvar

Quando você termina um livro, a linha de páginas mostra o novo livro atual ou o total do dia. Os valores ainda em edição nos outros hábitos e nos horários de sono permanecem na tela. O botão **Atualizar** recarrega os dados gravados e substitui os rascunhos.

Enquanto uma operação está em andamento, os botões ficam indisponíveis. Se a resposta demorar demais, confira no computador se o registro foi salvo antes de repetir. Quando o dia mudar no computador, toque em **Atualizar** para carregar o novo dia. O Painel não reaplica a ação do dia anterior.

## Controle de acesso

O acesso móvel pressupõe que os usuários e programas locais do PC são confiáveis. O Painel verifica a identidade informada pelo Serve, mas não autentica o processo que se conecta à porta local. A verificação de origem no navegador não substitui essa autenticação. Em computadores compartilhados com usuários não confiáveis, deixe o acesso móvel desativado.

O servidor escuta somente no próprio computador e aceita apenas o login definido em `mobile.json`, recebido do Tailscale Serve. O navegador só pode gravar a partir da URL HTTPS configurada. Use as regras de acesso da sua rede Tailscale para restringir quem alcança o PC. Mantenha o Funnel desativado e dispense o redirecionamento de portas no roteador. [Documentação do Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)

Para desativar o serviço após configurá-lo conforme este guia, execute `tailscale serve --https=443 off`, renomeie `mobile.json` e reinicie o Painel.
