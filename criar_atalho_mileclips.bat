@echo off
setlocal
cd /d "%~dp0"
set "MILECLIPS_ROOT=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$root=$env:MILECLIPS_ROOT; $desktop=[Environment]::GetFolderPath('Desktop'); $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'MileClips AI.lnk')); $shortcut.TargetPath=$env:ComSpec; $shortcut.Arguments='/c ""'+(Join-Path $root 'iniciar_mileclips.bat')+'""'; $shortcut.WorkingDirectory=$root; $icon=Join-Path $root 'node_modules\electron\dist\electron.exe'; if(Test-Path $icon){$shortcut.IconLocation=$icon+',0'}else{$shortcut.IconLocation=$env:SystemRoot+'\System32\shell32.dll,167'}; $shortcut.Description='Iniciar MileClips AI com backend e ferramentas locais'; $shortcut.Save(); Write-Host 'Atalho criado na Area de Trabalho: MileClips AI.lnk' -ForegroundColor Green"
if errorlevel 1 (
  echo Nao foi possivel criar o atalho.
  pause
  exit /b 1
)
echo.
echo Pronto! Use o icone MileClips AI na Area de Trabalho.
pause
endlocal
