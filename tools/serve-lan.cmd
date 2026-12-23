@echo off
setlocal
cd /d "%~dp0.."
set PORT=%1
if "%PORT%"=="" set PORT=5173

rem Di PC ini, path D:\download\nodejs\node.exe sudah diizinkan Windows Firewall (Public),
rem jadi HP/device lain di Wi-Fi yang sama bisa membuka http://<IP-PC>:<port>/.
set NODE_EXE=D:\download\nodejs\node.exe
if not exist "%NODE_EXE%" set NODE_EXE=node

echo Menjalankan DraftLab MLBB di port %PORT% (bisa diakses dari LAN)...
echo Tekan Ctrl+C untuk menghentikan server.
"%NODE_EXE%" tools\serve.mjs %PORT%
