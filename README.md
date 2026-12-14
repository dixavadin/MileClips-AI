# MileClips AI Desktop

Aplicativo open source para Windows que transforma vídeos em cortes verticais com transcrição, seleção de momentos, legendas, enquadramento facial e trilha sonora.

> **Estado:** scaffold inicial em desenvolvimento. A integração com ChatGPT ainda depende da implementação e validação do fluxo oficial Sign in with ChatGPT; não há conexão ativa nesta versão.

## Objetivos do MVP

- Interface desktop com Electron, React e Vite.
- Backend local em Python/FastAPI.
- Edição e renderização com FFmpeg.
- Transcrição local com Faster-Whisper.
- Detecção facial com OpenCV.
- Pontuação heurística local para sugerir trechos.
- Música local opcional.
- Integração futura com ChatGPT para análise semântica e seleção de cortes, somente após autorização explícita do usuário e validação da elegibilidade/compartilhamento da sessão.

## Requisitos

- Windows 10/11 64-bit.
- Python 3.10–3.12.
- Node.js 20+.
- FFmpeg e FFprobe no PATH.

## Executar em desenvolvimento

1. Instale FFmpeg e confirme `ffmpeg -version` e `ffprobe -version`.
2. Em `backend`:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python main.py
   ```

3. Em outro terminal, dentro de `desktop`:

   ```powershell
   npm install
   npm run dev
   ```

Ou use os arquivos `iniciar_backend.bat` e `iniciar_desktop.bat`.

## Privacidade e uso responsável

- O processamento de mídia é local; a futura análise ChatGPT poderá enviar trechos de transcrição/metadados à OpenAI somente após consentimento.
- Nunca informe senha do ChatGPT, cookies ou tokens em issues, logs ou arquivos versionados.
- Use somente vídeos que você possui ou está autorizado a baixar e editar. O usuário é responsável por respeitar direitos autorais e termos da plataforma.
- Modelos Faster-Whisper podem precisar ser baixados na primeira execução; depois podem ser usados localmente.
- A pontuação local é heurística e não garante alcance ou viralização.

## Estrutura

```text
backend/       API local e pipeline de vídeo
desktop/       Aplicativo Electron + React
assets/music/  Músicas locais fornecidas pelo usuário
inputs/        Arquivos temporários (não versionados)
output/        Cortes renderizados (não versionados)
models/        Modelos locais (não versionados)
```

## Integração ChatGPT

Leia [INTEGRACAO_CHATGPT.md](INTEGRACAO_CHATGPT.md). O documento descreve a arquitetura pretendida e as condições de segurança. A assinatura ChatGPT não deve ser tratada como uma chave de API; o fluxo oficial e a franquia elegível precisam ser confirmados na documentação e testados antes de anunciar suporte.

## Licença

MIT — consulte [LICENSE](LICENSE).
