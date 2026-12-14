@echo off
cd /d "%~dp0desktop"
if not exist node_modules npm install
npm run dev
pause
