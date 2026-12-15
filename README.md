# MileClips AI Desktop

Aplicativo open source para Windows que transforma vídeos em cortes verticais com transcrição local, seleção inteligente, legendas, enquadramento facial e trilha sonora.

> **Estado:** MVP em desenvolvimento. O login oficial Sign in with ChatGPT foi integrado ao processo principal do Electron usando o DevKit oficial da OpenAI. A integração ainda precisa ser instalada e testada em Windows real; a disponibilidade de uso do plano depende da conta e das permissões concedidas.

## Segurança de contas — requisito obrigatório

- Cada pessoa conecta sua própria conta ChatGPT pelo navegador oficial.
- Nenhuma conta, senha, cookie, token ou chave do mantenedor é embutida no repositório, instalador ou servidor.
- Tokens são armazenados no perfil local do Windows, criptografados por Electron Safe Storage/DPAPI.
- Tokens nunca são enviados ao React renderer ou ao backend Python.
- Uma instalação nova começa desconectada. Sem autorização própria, o aplicativo usa somente os recursos locais.
- Não existe fallback para a conta do mantenedor nem proxy compartilhado de credenciais.

## Integração Sign in with ChatGPT

O projeto inclui o submódulo oficial `vendor/sign-in-with-chatgpt-devkit`, fixado em um commit específico. O SDK local `@siwc/local` cuida de OAuth, PKCE, perfis, refresh, revogação, descoberta de modelos e Responses streaming.

**Atenção ao plano:** a documentação oficial atual do DevKit cita Plus e Pro como planos elegíveis para compartilhamento de uso. O ChatGPT Go não aparece como elegível no guia consultado. O login pode autenticar a identidade, mas o uso do plano só é habilitado quando o escopo `chatgpt.tokens.use.direct` é efetivamente concedido. Não há cobrança de API automática nem fallback pago.

## Requisitos

- Windows 10/11 64-bit.
- Node.js 22.12 ou superior.
- Python 3.11–3.12.
- Git com suporte a submódulos.
- FFmpeg e FFprobe no PATH.

## Instalador Windows Full

O instalador **MileClipsAI-Full-Setup.exe** é gerado automaticamente pelo GitHub Actions após cada envio para a branch principal. Baixe-o na seção **Actions → MileClips CI → Artifacts** do repositório.

O instalador prepara Git, Node.js LTS, Python 3.12 e FFmpeg via Windows Package Manager (winget), baixa o repositório com o submódulo oficial, instala as dependências, compila a interface e cria o atalho na Área de Trabalho. É necessária conexão com a internet e o winget/App Installer atualizado. A instalação é por usuário, sem exigir elevação administrativa quando os instaladores dos pré-requisitos permitirem.

A pasta de instalação fica em `%LOCALAPPDATA%\\MileClips AI\\app`. Ao executar novamente o instalador, ele tenta atualizar a instalação existente sem apagar os arquivos locais do projeto. Faça backup dos projetos importantes antes de atualizações.

## Clonar e iniciar

Clone incluindo o DevKit oficial:

```powershell
git clone --recurse-submodules https://github.com/dixavadin/MileClips-AI.git
cd MileClips-AI
```

Se já clonou sem submódulos:

```powershell
git submodule update --init --recursive
```

Na primeira execução, instale as dependências e crie o atalho de inicialização:

```powershell
npm install
.\\criar_atalho_mileclips.bat
```

Depois, use o ícone **MileClips AI** criado na Área de Trabalho. Ele inicia o backend Python, verifica FFmpeg/FFprobe, aguarda a API responder e abre a interface. Se as dependências Python ainda não estiverem instaladas, o inicializador prepara o ambiente virtual e instala `backend/requirements.txt` automaticamente.

Também é possível iniciar pelo arquivo `iniciar_mileclips.bat` na raiz do projeto. Para desenvolvimento manual, execute `npm run dev` na raiz e `python main.py` dentro de `backend` em outro terminal.

## Funcionalidades atuais

- Interface Electron + React.
- Backend local FastAPI.
- Upload de vídeo e URL de vídeo autorizado.
- Transcrição com Faster-Whisper.
- Renderização vertical via FFmpeg.
- Detecção facial básica com OpenCV.
- Legendas ASS.
- Trilha de áudio local opcional.
- Pontuação heurística de cortes.
- Conexão ChatGPT individual pelo SDK oficial.
- Teste manual de análise de transcrição com o modelo disponibilizado pela conta.

## Privacidade e limites

- O vídeo e a renderização permanecem locais.
- Quando o usuário solicita análise GPT, somente o texto que ele escolher enviar é transmitido à OpenAI.
- A interface informa se a identidade está conectada e se a permissão de uso do plano foi concedida.
- O score heurístico não garante viralização.
- Use apenas vídeos que você possui ou está autorizado a baixar e editar.

## Licenciamento de terceiros

O código próprio do MileClips AI é MIT. O submódulo oficial OpenAI Sign in with ChatGPT DevKit possui licença própria **Noncommercial License v1.0**, que prevalece sobre os arquivos desse submódulo. Consulte `THIRD_PARTY_NOTICES.md` antes de redistribuir ou utilizar comercialmente.

## Licença

MIT para o código próprio do MileClips AI — consulte `LICENSE`.
