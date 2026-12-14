# Integração oficial Sign in with ChatGPT (open source)

Status: **primeira integração implementada no processo principal Electron; pendente instalação, build e validação real no Windows**.

MileClips AI pretende usar o fluxo específico para aplicativos open source, que permite a usuários elegíveis autorizar solicitações da Responses API com a franquia do plano ChatGPT, sem fornecer uma chave de API. A disponibilidade efetiva depende do consentimento, dos escopos concedidos, dos limites do usuário e dos requisitos atuais da OpenAI.

Documentação oficial:
- https://developers.openai.com/siwc
- https://developers.openai.com/siwc/token-sharing-open-source
- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
- https://help.openai.com/pt-br/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites

## Fluxo oficial para aplicativo open source

O projeto usa o SDK oficial `@siwc/local` do repositório `openai/sign-in-with-chatgpt-devkit`, fixado como submódulo Git em `vendor/sign-in-with-chatgpt-devkit`. O submódulo mantém sua licença própria. O SDK implementa o fluxo OAuth, PKCE, perfis, renovação e Responses streaming; não manter uma implementação OAuth paralela no MileClips.

1. Gerar e persistir um `ext_agent_host_id` estável por instalação (UUIDv4 com prefixo `urn:uuid:` é aceito).
2. Iniciar um callback HTTP loopback em `127.0.0.1` e gerar `state`, `nonce` e PKCE verifier novos para cada autorização.
3. Abrir o navegador do sistema em `https://auth.openai.com/api/accounts/authorize`.
4. No primeiro registro usar `client_id=dynamic_agent_client`, `agent_name_hint=MileClips AI`, `ext_agent_host_id`, `response_type=code`, `redirect_uri` loopback, `scope=openid profile email offline_access resource.invoke chatgpt.tokens.use.direct`, `resource=https://api.openai.com/v1`, `code_challenge_method=S256`, `code_challenge`, `state` e `nonce`.
5. Receber no callback o `code`, validar `state` e obter o `client_id` emitido dinamicamente. **Não** persistir `dynamic_agent_client` como client ID emitido.
6. Trocar o código em `https://auth.openai.com/api/accounts/oauth/token` com o client ID emitido, code verifier, redirect URI idêntico e resource. O fluxo open source não usa client secret.
7. Validar assinatura e claims do ID token com JWKS oficial: issuer, audience, expiração e nonce. Exigir escopo `chatgpt.tokens.use.direct` antes de inferência.
8. Persistir credenciais por conta/client ID em armazenamento seguro do sistema operacional; suportar refresh e revogação. Nunca registrar tokens em logs ou versioná-los.
9. Listar modelos em `GET https://api.openai.com/v1/models` com o token autorizado.
10. Fazer inferência em `POST https://api.openai.com/v1/responses` com Bearer token, `store:false` e `stream:true`. Só considerar concluído ao receber `response.completed`.

Para reautorização da mesma conta/workspace, reutilizar o client ID emitido e o mesmo host ID. Não confundir autenticação de identidade com permissão de uso do plano.

## Divisão de responsabilidades

- Electron main process: OAuth, callback local, ciclo de vida da sessão e IPC.
- Armazenamento de credenciais: cofre seguro do Windows (por exemplo, DPAPI/Windows Credential Manager).
- React renderer: recebe apenas estado da conexão e resultados; nunca recebe tokens.
- Python/FastAPI: continua responsável por transcrição local, análise de mídia, OpenCV e FFmpeg. Não recebe tokens.
- ChatGPT: recebe apenas transcrição/trechos e metadados estritamente necessários, após consentimento explícito do usuário.

## Privacidade, custo e limites

- A assinatura Go não equivale a uma chave de API e não concede acesso às conversas ou memórias do ChatGPT.
- Solicitações elegíveis podem consumir a franquia/limites do plano do usuário; o usuário poderá gerenciar os limites por app nas configurações do ChatGPT.
- Não usar API paga como fallback automático. A alternativa será o seletor heurístico local.
- Exibir claramente quais dados serão enviados antes da primeira análise e permitir desativar o recurso.
- Não compartilhar uma sessão de usuário com outra pessoa.
- Não automatizar o navegador nem solicitar senhas, cookies ou tokens manualmente.


## Isolamento obrigatório de contas (requisito de segurança)

O repositório é público, mas **a conta ChatGPT do mantenedor nunca será compartilhada com usuários do aplicativo**. Cada instalação e cada usuário do Windows devem autenticar a própria conta:

- Cada usuário precisa clicar em "Conectar meu ChatGPT" e concluir o OAuth no navegador, usando a própria conta.
- O app não terá token global, chave OpenAI embutida, conta de serviço do mantenedor ou credencial compartilhada no código, releases, instalador, backend remoto ou CI.
- O token é armazenado somente no perfil local do usuário, protegido pelo Windows Credential Manager/DPAPI, e vinculado ao usuário do Windows. Nunca armazenar em SQLite compartilhado, arquivos de configuração em claro, logs, crash reports ou pastas sincronizadas.
- O processo Electron main é o único componente autorizado a ler tokens. O renderer recebe apenas estado da conexão e resultados por IPC validado. O backend Python não recebe tokens.
- Ao desconectar, apagar credenciais locais e invalidar/revogar a sessão quando suportado.
- O aplicativo deve mostrar claramente qual conta está conectada (identificador não sensível, como e-mail mascarado), oferecer "Desconectar" e nunca reutilizar a sessão entre perfis Windows.
- Se outro usuário instalar/abrir o app, a conexão começa desconectada e ele deve autorizar sua própria conta. Se não conectar, usa apenas o motor local; não pode cair na conta do desenvolvedor.
- Nenhuma chamada de IA pode ocorrer usando credenciais de outra pessoa. Não criar proxy de tokens nem serviço central que encaminhe requisições pela conta do mantenedor.
- Testes de aceitação: duas contas/perfis Windows distintos; perfil B permanece desconectado mesmo após perfil A conectar; desconectar A remove o token local; logs e renderer não contêm tokens.

## Implementação atual no repositório

- `desktop/electron.cjs`: instancia `createChatGPT` no processo principal, usa `safeStorage` do Electron para criptografia do armazenamento local, abre somente o domínio de autenticação OpenAI e valida chamadas IPC.
- `desktop/preload.cjs`: expõe métodos IPC específicos sem expor tokens ao renderer.
- `desktop/src/ChatGPTPanel.jsx`: conecta, adiciona conta, mostra identidade mascarada, desconecta e permite um teste de análise quando o escopo de compartilhamento está ativo.
- `package.json` raiz: workspace para o SDK local oficial; exige Node.js 22.12+.
- `.gitmodules`: submódulo fixado em `0a36fefeb913055c8c7a1a29b63d82b96b2e841a`.
- `.github/workflows/ci.yml`: build Windows do SDK e da interface.

**Importante sobre Go:** a documentação oficial atual do DevKit descreve a franquia ChatGPT para usuários Plus e Pro elegíveis. Go não aparece como plano elegível no guia atual. O app não deve afirmar que Go está habilitado. A interface só libera chamadas se o SDK confirmar o escopo `chatgpt.tokens.use.direct`.


## Limite de isolamento do Windows

O cofre de credenciais fica dentro do `userData` do Electron e é protegido pelo mecanismo de criptografia do sistema operacional. Portanto, o limite de isolamento é o perfil de usuário do Windows: pessoas diferentes devem usar contas Windows separadas. Pessoas que compartilham deliberadamente a mesma sessão Windows também compartilham o mesmo perfil local do aplicativo e não devem tratar essa sessão como multiusuário.

## Próximas etapas

- [ ] Implementar dynamic client registration OAuth + PKCE.
- [ ] Validar ID token e escopos.
- [ ] Implementar armazenamento seguro e refresh token rotation.
- [ ] Implementar listagem dinâmica de modelos.
- [ ] Implementar Responses API com stream e tratamento dos limites.
- [ ] Adicionar consentimento e painel de consumo/estado.
- [ ] Testar com conta ChatGPT Go e confirmar uso elegível antes de declarar a integração concluída.


## Pipeline de cortes com revisão humana (implementação inicial)

O processamento agora é dividido em três fases:

1. O backend Python analisa o vídeo, transcreve localmente com Faster-Whisper e monta até 3 candidatos por corte solicitado. O arquivo de vídeo nunca é enviado ao ChatGPT.
2. A interface mostra os candidatos e permite seleção manual. A análise pelo ChatGPT é opcional e exige um checkbox de consentimento específico. Somente texto da transcrição, IDs e timestamps são enviados pelo IPC ao processo principal Electron.
3. O Electron verifica a sessão individual, o escopo de uso direto, o modelo disponível e o consentimento; recebe recomendações estruturadas e valida os IDs. O usuário pode ajustar a seleção antes de confirmar.
4. O endpoint local `POST /jobs/{id}/finalize` recebe apenas os IDs escolhidos. O backend renderiza localmente com FFmpeg.

Sem ChatGPT, a seleção local continua funcionando. Sem consentimento, nenhuma transcrição é enviada à OpenAI. A renderização nunca é disparada automaticamente após a análise.
