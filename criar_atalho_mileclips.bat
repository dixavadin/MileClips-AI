@echo off
setlocal
cd /d "%~dp0"
set "MILECLIPS_ROOT=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$root=[IO.Path]::GetFullPath($env:MILECLIPS_ROOT); $desktop=[Environment]::GetFolderPath('Desktop'); $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'MileClips AI.lnk')); $shortcut.TargetPath=Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'; $splash=Join-Path $root 'iniciar_mileclips_splash.ps1'; $shortcut.Arguments='-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "'+$splash+'"'; $shortcut.WorkingDirectory=$root; $shortcut.IconLocation=$env:SystemRoot+'\System32\shell32.dll,167'; $shortcut.Description='Iniciar MileClips AI com tela de inicializacao'; $shortcut.Save(); Write-Host 'Atalho atualizado.' -ForegroundColor Green"
if errorlevel 1 (
  echo Nao foi possivel criar o atalho.
  pause
  exit /b 1
)
echo Atalho MileClips AI atualizado na Area de Trabalho.
pause
endlocal
