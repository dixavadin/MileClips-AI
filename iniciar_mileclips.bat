@echo off
setlocal EnableExtensions
title MileClips AI - Inicializador
cd /d "%~dp0"
set "ROOT=%~dp0"

echo.
echo  ==========================================
echo       MILECLIPS AI - INICIALIZADOR
echo  ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale Node.js 22.12 ou superior.
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22 || (v[0]===22 && v[1]<12)) process.exit(1)"
if errorlevel 1 (
  echo [ERRO] Versao do Node.js incompatível. Necessario 22.12 ou superior.
  pause
  exit /b 1
)

if not exist "vendor\sign-in-with-chatgpt-devkit\packages\local\package.json" (
  echo [INFO] Preparando submodulo oficial...
  git submodule update --init --recursive
  if errorlevel 1 (
    echo [ERRO] Nao foi possivel preparar o submodulo. Verifique o Git.
    pause
    exit /b 1
  )
)

if exist "tools\ffmpeg\bin" set "PATH=%ROOT%tools\ffmpeg\bin;%PATH%"
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo [ERRO] FFmpeg nao encontrado no PATH.
  echo Instale FFmpeg e FFprobe ou coloque ffmpeg.exe e ffprobe.exe em:
  echo %ROOT%tools\ffmpeg\bin
  echo Depois feche e abra novamente este inicializador.
  pause
  exit /b 1
)
where ffprobe >nul 2>nul
if errorlevel 1 (
  echo [ERRO] FFprobe nao encontrado no PATH.
  echo Coloque ffprobe.exe junto do ffmpeg.exe em tools\ffmpeg\bin
  pause
  exit /b 1
)

if not exist "backend\.venv\Scripts\python.exe" (
  echo [INFO] Criando ambiente Python do backend...
  py -3.12 -m venv "backend\.venv" 2>nul
  if errorlevel 1 py -3 -m venv "backend\.venv"
  if errorlevel 1 (
    echo [ERRO] Python 3.10 a 3.12 nao encontrado. Instale Python e tente novamente.
    pause
    exit /b 1
  )
)

"backend\.venv\Scripts\python.exe" -c "import fastapi, uvicorn, multipart, pydantic" >nul 2>nul
if errorlevel 1 (
  echo [INFO] Instalando dependencias Python. Isso pode demorar na primeira vez...
  "backend\.venv\Scripts\python.exe" -m pip install --upgrade pip
  "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias Python.
    pause
    exit /b 1
  )
)

if not exist "node_modules" (
  echo [INFO] Instalando dependencias do aplicativo...
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias Node.js.
    pause
    exit /b 1
  )
)

curl.exe -fsS http://127.0.0.1:8765/health >nul 2>nul
if errorlevel 1 (
  echo [INFO] Iniciando backend local...
  start "MileClips AI - Backend" /min cmd /k "cd /d ""%ROOT%backend"" && ""%ROOT%backend\.venv\Scripts\python.exe"" main.py"
)

echo [INFO] Aguardando o backend ficar pronto...
set "BACKEND_READY="
for /l %%i in (1,1,30) do (
  curl.exe -fsS http://127.0.0.1:8765/health > "%TEMP%\mileclips-health.json" 2>nul
  if not errorlevel 1 set "BACKEND_READY=1"
  if defined BACKEND_READY goto backend_checked
  timeout /t 1 /nobreak >nul
)
:backend_checked
if not defined BACKEND_READY (
  echo [ERRO] O backend nao respondeu em http://127.0.0.1:8765
  echo Verifique a janela "MileClips AI - Backend".
  pause
  exit /b 1
)

findstr /c:"""ffmpeg"":true" "%TEMP%\mileclips-health.json" >nul
if errorlevel 1 (
  echo [ERRO] Backend iniciado, mas FFmpeg nao foi detectado.
  type "%TEMP%\mileclips-health.json"
  pause
  exit /b 1
)
findstr /c:"""ffprobe"":true" "%TEMP%\mileclips-health.json" >nul
if errorlevel 1 (
  echo [ERRO] Backend iniciado, mas FFprobe nao foi detectado.
  type "%TEMP%\mileclips-health.json"
  pause
  exit /b 1
)

echo [OK] Backend, FFmpeg e FFprobe prontos.
echo [INFO] Abrindo MileClips AI...
call npm run dev
if errorlevel 1 (
  echo [ERRO] O aplicativo desktop nao iniciou corretamente.
  pause
)
endlocal
