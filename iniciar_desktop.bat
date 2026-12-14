@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 22.12+ nao encontrado. & pause & exit /b 1)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22 || (v[0]===22 && v[1]<12)) process.exit(1)" || (echo Instale Node.js 22.12 ou superior. & pause & exit /b 1)
if not exist vendor\sign-in-with-chatgpt-devkit\packages\local\package.json (
  echo Submodulo oficial nao encontrado. Execute: git submodule update --init --recursive
  pause
  exit /b 1
)
if not exist node_modules npm install
npm run dev
pause
