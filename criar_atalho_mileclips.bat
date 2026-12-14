@echo off
setlocal
cd /d "%~dp0"
set "MILECLIPS_ROOT=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$root=$env:MILECLIPS_ROOT; $desktop=[Environment]::GetFolderPath('Desktop'); $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'MileClips AI.lnk')); $shortcut.TargetPath=Join-Path $env:WINDIR 'System32\wscript.exe'; $shortcut.Arguments='"'+(Join-Path $root 'iniciar_mileclips.vbs')+'"'; $shortcut.WorkingDirectory=$root; $icon=Join-Path $root 'node_modules\electron\dist\electron.exe'; if(Test-Path $icon){$shortcut.IconLocation=$icon+',0'}else{$shortcut.IconLocation=$env:SystemRoot+'\System32\shell32.dll,167'}; $shortcut.Description='Iniciar MileClips AI sem janelas auxiliares'; $shortcut.Save(); Write-Host 'Atalho atualizado na Area de Trabalho: MileClips AI.lnk' -ForegroundColor Green"
if errorlevel 1 (
  echo Nao foi possivel criar o atalho.
  pause
  exit /b 1
)
echo.
echo Pronto! Use o icone MileClips AI na Area de Trabalho.
pause
endlocal
