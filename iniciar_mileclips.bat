@echo off
setlocal EnableExtensions
title MileClips AI - Inicializador
cd /d "%~dp0"
set "ROOT=%~dp0"
set "BACKEND_DIR=%ROOT%backend"
set "BACKEND_PYTHON=%ROOT%backend\.venv\Scripts\python.exe"
set "BACKEND_STDOUT=%ROOT%backend\backend-startup.log"
set "BACKEND_STDERR=%ROOT%backend\backend-error.log"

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
  echo [ERRO] Versao do Node.js incompativel. Necessario 22.12 ou superior.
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

if not exist "%BACKEND_PYTHON%" (
  echo [INFO] Criando ambiente Python do backend...
  py -3.12 -m venv "%ROOT%backend\.venv" 2>nul
  if errorlevel 1 py -3.11 -m venv "%ROOT%backend\.venv"
  if errorlevel 1 (
    echo [ERRO] Python 3.11 ou 3.12 nao encontrado. Instale uma dessas versoes e tente novamente.
    pause
    exit /b 1
)

)
"%BACKEND_PYTHON%" -c "import fastapi, uvicorn, multipart, pydantic, yt_dlp, yt_dlp_ejs, faster_whisper, av; assert int(av.__version__.split('.')[0]) < 19; assert tuple(map(int, yt_dlp.version.__version__.split('.')[:2])) >= (2025, 11)" >nul 2>nul
if errorlevel 1 (
  echo [INFO] Instalando dependencias Python. Isso pode demorar na primeira vez...
  "%BACKEND_PYTHON%" -m pip install --upgrade pip
  "%BACKEND_PYTHON%" -m pip install -r "%ROOT%backend\requirements.txt"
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

rem Se a API ja estiver ativa, reutiliza a instancia existente.
curl.exe -fsS http://127.0.0.1:8765/health >nul 2>nul
if errorlevel 1 (
  echo [INFO] Iniciando backend local...
  if exist "%BACKEND_STDOUT%" del /q "%BACKEND_STDOUT%" >nul 2>nul
  if exist "%BACKEND_STDERR%" del /q "%BACKEND_STDERR%" >nul 2>nul
  rem Inicia o Python diretamente, definindo explicitamente a pasta de trabalho.
  set "MILECLIPS_PYTHON=%BACKEND_PYTHON%"
  set "MILECLIPS_BACKEND=%BACKEND_DIR%"
  set "MILECLIPS_STDOUT=%BACKEND_STDOUT%"
  set "MILECLIPS_STDERR=%BACKEND_STDERR%"
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; Start-Process -FilePath $env:MILECLIPS_PYTHON -ArgumentList 'main.py' -WorkingDirectory $env:MILECLIPS_BACKEND -WindowStyle Minimized -RedirectStandardOutput $env:MILECLIPS_STDOUT -RedirectStandardError $env:MILECLIPS_STDERR"
  if errorlevel 1 (
    echo [ERRO] O Windows nao conseguiu iniciar o processo Python.
    pause
    exit /b 1
  )
)

echo [INFO] Aguardando o backend ficar pronto...
set "BACKEND_READY="
for /l %%i in (1,1,45) do (
  curl.exe -fsS http://127.0.0.1:8765/health > "%TEMP%\mileclips-health.json" 2>nul
  if not errorlevel 1 set "BACKEND_READY=1"
  if defined BACKEND_READY goto backend_checked
  timeout /t 1 /nobreak >nul
)
:backend_checked
if not defined BACKEND_READY (
  echo [ERRO] O backend nao respondeu em http://127.0.0.1:8765
  echo.
  echo ===== LOG DE ERRO DO BACKEND =====
  if exist "%BACKEND_STDERR%" type "%BACKEND_STDERR%"
  echo.
  echo ===== LOG DE SAIDA DO BACKEND =====
  if exist "%BACKEND_STDOUT%" type "%BACKEND_STDOUT%"
  echo.
  echo Os logs tambem estao salvos na pasta backend.
  pause
  exit /b 1
)

powershell.exe -NoProfile -Command "$h=Get-Content -Raw '%TEMP%\mileclips-health.json' | ConvertFrom-Json; if(-not $h.ffmpeg -or -not $h.ffprobe){exit 1}"
if errorlevel 1 (
  echo [ERRO] Backend respondeu, mas FFmpeg ou FFprobe nao foi detectado.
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
