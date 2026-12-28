@echo off
setlocal EnableExtensions
title Flipnaplo - tuzfal engedelyezes

rem Ezzel a Windows tuzfalban engedelyezed a Flipnaplo portjat a helyi halozaton,
rem hogy a masik geprol is elerd. Adminisztratori jog kell hozza (UAC kerdojel).

net session >nul 2>&1
if errorlevel 1 (
  echo Adminisztratori engedelyt kerek a tuzfal-szabalyhoz (UAC ablak)...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

netsh advfirewall firewall delete rule name="Flipnaplo 4173-4182" >nul 2>&1
netsh advfirewall firewall add rule name="Flipnaplo 4173-4182" dir=in action=allow protocol=TCP localport=4173-4182 profile=private

echo.
if errorlevel 1 (
  echo Nem sikerult a szabaly letrehozasa. Probald kezzel:
  echo   Vezetek nelkuli halozat / Windows Defender Tuzfal / Bejovo szabalyok
) else (
  echo Kesz: a 4173-4182 portok engedelyezve a privat halozaton.
  echo A masik gepen a szerver ablakaban kiirt cimet nyisd meg, pl. http://192.168.1.42:4173
)
echo.
pause
