@echo off
setlocal EnableExtensions
title MileClips AI - Inicializador
cd /d "%~dp0"
set "ROOT=%~dp0"
set "BACKEND_DIR=%ROOT%backend"
set "BACKEND_PYTHON=%ROOT%backend\.venv\Scripts\python.exe"
set "BACKEND_STDOUT=%ROOT%backend\backend-startup.log"
set "BACKEND_STDERR=%ROOT%backend\backend-error.log"
set "BACKEND_PIDFILE=%ROOT%backend\backend.pid"

echo.
echo  ==========================================
echo       MILECLIPS AI - INICIALIZADOR
echo  ==========================================
echo.

call :set_status "Preparando: verificando Node.js"
where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado. Instale Node.js 22.12 ou superior.
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22 || (v[0]===22 && v[1]<12)) process.exit(1)"
if errorlevel 1 (
  echo [ERRO] Versao do Node.js incompativel. Necessario 22.12 ou superior.
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)

call :set_status "Preparando: verificando componente de autentica{cc}{at}o"
if not exist "vendor\sign-in-with-chatgpt-devkit\packages\local\package.json" (
  echo [INFO] Preparando submodulo oficial...
  git submodule update --init --recursive
  if errorlevel 1 (
    echo [ERRO] Nao foi possivel preparar o submodulo. Verifique o Git.
    if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
    exit /b 1
  )
)

call :set_status "Preparando: verificando FFmpeg e FFprobe"
if exist "tools\ffmpeg\bin" set "PATH=%ROOT%tools\ffmpeg\bin;%PATH%"
where ffmpeg >nul 2>nul
if errorlevel 1 (
  echo [ERRO] FFmpeg nao encontrado no PATH.
  echo Instale FFmpeg e FFprobe ou coloque ffmpeg.exe e ffprobe.exe em:
  echo %ROOT%tools\ffmpeg\bin
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)
where ffprobe >nul 2>nul
if errorlevel 1 (
  echo [ERRO] FFprobe nao encontrado no PATH.
  echo Coloque ffprobe.exe junto do ffmpeg.exe em tools\ffmpeg\bin
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)

call :set_status "Preparando: preparando ambiente Python"
if not exist "%BACKEND_PYTHON%" (
  echo [INFO] Criando ambiente Python do backend...
  py -3.12 -m venv "%ROOT%backend\.venv" 2>nul
  if errorlevel 1 py -3.11 -m venv "%ROOT%backend\.venv"
  if errorlevel 1 (
    echo [ERRO] Python 3.11 ou 3.12 nao encontrado. Instale uma dessas versoes e tente novamente.
    if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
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
    if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
    exit /b 1
  )
)

call :set_status "Preparando: verificando depend{ec}ncias do aplicativo"
if not exist "node_modules" (
  echo [INFO] Instalando dependencias do aplicativo...
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias Node.js.
    if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
    exit /b 1
  )
)

call :set_status "Preparando: iniciando backend local"
rem Valida a rota de autenticacao, nao apenas /health (um backend antigo tambem responde health).
set "START_BACKEND="
curl.exe -fsS http://127.0.0.1:8765/health >nul 2>nul
if errorlevel 1 set "START_BACKEND=1"
if not defined START_BACKEND (
  curl.exe -fsS http://127.0.0.1:8765/openapi.json > "%TEMP%\\mileclips-openapi.json" 2>nul
  if errorlevel 1 (
    set "START_BACKEND=1"
  ) else (
    powershell.exe -NoProfile -Command "$api=Get-Content -Raw '%TEMP%\\mileclips-openapi.json' | ConvertFrom-Json; if(-not ($api.paths.PSObject.Properties.Name -contains '/settings/youtube-browser/verify')){exit 1}"
    if errorlevel 1 (
      echo [AVISO] Backend antigo detectado: falta a rota de verificacao do YouTube.
      if exist "%BACKEND_PIDFILE%" (
        for /f "usebackq delims=" %%P in ("%BACKEND_PIDFILE%") do taskkill /PID %%P /T /F >nul 2>nul
        del /q "%BACKEND_PIDFILE%" >nul 2>nul
        set "START_BACKEND=1"
      ) else (
        echo [ERRO] Existe um backend antigo na porta 8765, mas o inicializador nao possui o PID dele.
        echo Feche a instancia antiga do MileClips/Python e execute este inicializador novamente.
        if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
        exit /b 1
      )
    )
  )
)
if defined START_BACKEND (
  echo [INFO] Iniciando backend local atualizado em segundo plano...
  if exist "%BACKEND_STDOUT%" del /q "%BACKEND_STDOUT%" >nul 2>nul
  if exist "%BACKEND_STDERR%" del /q "%BACKEND_STDERR%" >nul 2>nul
  if exist "%BACKEND_PIDFILE%" del /q "%BACKEND_PIDFILE%" >nul 2>nul
  set "MILECLIPS_PYTHON=%BACKEND_PYTHON%"
  set "MILECLIPS_BACKEND=%BACKEND_DIR%"
  set "MILECLIPS_STDOUT=%BACKEND_STDOUT%"
  set "MILECLIPS_STDERR=%BACKEND_STDERR%"
  set "MILECLIPS_PIDFILE=%BACKEND_PIDFILE%"
  powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $p=Start-Process -FilePath $env:MILECLIPS_PYTHON -ArgumentList 'main.py' -WorkingDirectory $env:MILECLIPS_BACKEND -WindowStyle Hidden -PassThru -RedirectStandardOutput $env:MILECLIPS_STDOUT -RedirectStandardError $env:MILECLIPS_STDERR; Set-Content -LiteralPath $env:MILECLIPS_PIDFILE -Value $p.Id"
  if errorlevel 1 (
    echo [ERRO] O Windows nao conseguiu iniciar o processo Python.
    if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
    exit /b 1
  )
)

call :set_status "Preparando: aguardando backend ficar pronto"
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
  call :cleanup_backend
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)

powershell.exe -NoProfile -Command "$h=Get-Content -Raw '%TEMP%\mileclips-health.json' | ConvertFrom-Json; if(-not $h.ffmpeg -or -not $h.ffprobe){exit 1}"
if errorlevel 1 (
  echo [ERRO] Backend respondeu, mas FFmpeg ou FFprobe nao foi detectado.
  type "%TEMP%\mileclips-health.json"
  call :cleanup_backend
  if not defined MILECLIPS_LAUNCHED_BY_SPLASH pause
  exit /b 1
)

call :set_status "Preparando: verificando inst{circ}ncias anteriores do Vite"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$root=[IO.Path]::GetFullPath('%ROOT%'); $connections=Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue; foreach($connection in $connections){$process=Get-CimInstance Win32_Process -Filter ('ProcessId='+$connection.OwningProcess) -ErrorAction SilentlyContinue; if($process -and $process.CommandLine -and $process.CommandLine.Contains($root)){Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue}}; Start-Sleep -Seconds 2"
call :set_status "Preparando: compilando integra{ced}{at}o e iniciando interface"
echo [OK] Backend, FFmpeg e FFprobe prontos.
echo [INFO] Compilando a integração e iniciando MileClips...
if exist "%ROOT%backend\frontend-startup.log" del /q "%ROOT%backend\frontend-startup.log" >nul 2>nul
call npm run dev > "%ROOT%backend\frontend-startup.log" 2>&1
set "APP_EXIT_CODE=%ERRORLEVEL%"
if not "%APP_EXIT_CODE%"=="0" (
  call :set_status "ERRO ao iniciar a interface. Consulte backend\frontend-startup.log"
  echo [ERRO] Falha ao iniciar a interface. Consulte backend\frontend-startup.log
)
call :cleanup_backend
endlocal & exit /b %APP_EXIT_CODE%

:cleanup_backend
if exist "%BACKEND_PIDFILE%" (
  echo [INFO] Encerrando backend iniciado pelo MileClips AI...
  for /f "usebackq delims=" %%P in ("%BACKEND_PIDFILE%") do taskkill /PID %%P /T /F >nul 2>nul
  del /q "%BACKEND_PIDFILE%" >nul 2>nul
)
exit /b 0


:set_status
set "MILECLIPS_STATUS_TEXT=%~1"
powershell.exe -NoProfile -Command "$s=$env:MILECLIPS_STATUS_TEXT; $s=$s.Replace('{circ}',[string][char]0xE2).Replace('{ced}',[string][char]0xE7).Replace('{at}',[string][char]0xE3).Replace('{ec}',[string][char]0xEA); [IO.File]::WriteAllText((Join-Path $env:TEMP 'mileclips-startup-status.txt'), $s, [Text.UTF8Encoding]::new($false))"
exit /b 0
