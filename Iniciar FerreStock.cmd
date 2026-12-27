@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instala Node.js 24 y vuelve a abrir este archivo.
 pause
 exit /b 1
)
echo Abre http://127.0.0.1:3000 cuando el servidor indique que esta disponible.
echo Manten esta ventana abierta. Para detener el servidor, usa Ctrl+C.
if exist "node_modules\esbuild\package.json" (
 node scripts/build.js
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
node FerreStock-local.mjs
pause
