$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
}
function Install-Package([string]$Id) {
  if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) { throw 'winget nao encontrado. Atualize o App Installer da Microsoft Store.' }
  & winget.exe install --id $Id --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
  Refresh-Path
}
try {
  Write-Host 'Instalando/verificando Git, Node.js, Python e FFmpeg...' -ForegroundColor Cyan
  Install-Package 'Git.Git'
  Install-Package 'OpenJS.NodeJS.LTS'
  Install-Package 'Python.Python.3.12'
  Install-Package 'Gyan.FFmpeg.Shared'
  Refresh-Path
  foreach ($cmd in @('git.exe','node.exe','py.exe','ffmpeg.exe','ffprobe.exe')) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "$cmd nao foi encontrado. Verifique a instalacao pelo winget e tente novamente." }
  }
  $v = (node --version).TrimStart('v').Split('.')
  if ([int]$v[0] -lt 22 -or ([int]$v[0] -eq 22 -and [int]$v[1] -lt 12)) { throw 'Node.js 22.12 ou superior e necessario.' }
  $root = Join-Path $env:LOCALAPPDATA 'MileClips AI'
  $appDir = Join-Path $root 'app'
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  if (Test-Path (Join-Path $appDir '.git')) {
    & git -C $appDir pull --ff-only
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar. Os arquivos existentes foram preservados.' }
    & git -C $appDir submodule update --init --recursive
  } elseif (Test-Path $appDir) { throw "A pasta $appDir existe e nao e uma instalacao Git valida." }
  else {
    & git clone --recurse-submodules 'https://github.com/dixavadin/MileClips-AI.git' $appDir
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao baixar o repositorio MileClips AI.' }
  }
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar o submodulo oficial.' }
  Push-Location $appDir
  try {
    npm install
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependencias Node.js.' }
    if (-not (Test-Path 'backend\.venv\Scripts\python.exe')) {
      py -3.12 -m venv 'backend\.venv'
      if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar ambiente Python 3.12.' }
    }
    & 'backend\.venv\Scripts\python.exe' -m pip install --upgrade pip
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar pip.' }
    & 'backend\.venv\Scripts\python.exe' -m pip install -r 'backend\requirements.txt'
    if ($LASTEXITCODE -ne 0) { throw 'Falha nas dependencias Python.' }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar a interface.' }
    cmd /c criar_atalho_mileclips.bat
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar atalho.' }
  } finally { Pop-Location }
  Write-Host 'Instalacao concluida. Use o atalho MileClips AI na Area de Trabalho.' -ForegroundColor Green
  Write-Host 'Projetos e preferencias locais foram preservados.'
  Read-Host 'Pressione Enter para fechar'
} catch {
  Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
  Read-Host 'Corrija o requisito e pressione Enter'
  exit 1
}