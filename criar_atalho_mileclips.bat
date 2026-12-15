@echo off
setlocal
cd /d "%~dp0"
set "MILECLIPS_ROOT=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$root=[IO.Path]::GetFullPath($env:MILECLIPS_ROOT); $desktop=[Environment]::GetFolderPath('Desktop'); $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desktop 'MileClips AI.lnk')); $shortcut.TargetPath=Join-Path $root 'iniciar_mileclips.bat'; $shortcut.Arguments=''; $shortcut.WorkingDirectory=$root; $icon=Join-Path $root 'node_modules\electron\dist\electron.exe'; if(Test-Path $icon){$shortcut.IconLocation=$icon+',0'}else{$shortcut.IconLocation=$env:SystemRoot+'\System32\shell32.dll,167'}; $shortcut.Description='Iniciar MileClips AI'; $shortcut.Save(); Write-Host 'Atalho atualizado para iniciar diretamente iniciar_mileclips.bat' -ForegroundColor Green"
if errorlevel 1 (
  echo Nao foi possivel criar o atalho.
  pause
  exit /b 1
)
echo.
echo Atalho MileClips AI atualizado na Area de Trabalho.
echo Agora ele usa exatamente o mesmo inicializador que voce confirmou que funciona.
pause
endlocal
