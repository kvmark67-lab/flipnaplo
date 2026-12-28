@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Flipnaplo szerver

rem A szerver portja. A tartomany: 4173-4182 (utkozes eseten a szerver tovabb lep).
set "PORT=4173"
set "NODE=%~dp0runtime\node.exe"

rem Csak ezen a gepen legyen elerheto? Vedd ki az alabbi sor elol a rem szot:
rem set "HOST=127.0.0.1"

if not exist "%NODE%" (
  echo.
  echo HIBA: Nem talalom a runtime\node.exe fajlt.
  echo A runtime mappa nem masolodott at teljesen. Masold ujra a teljes szerver mappat.
  echo.
  pause
  exit /b 1
)

rem Ha mar fut a Flipnaplo, csak nyissuk meg a bongeszot.
set "RUNPORT="
for /f "usebackq tokens=1" %%p in (`"%NODE%" check.mjs`) do set "RUNPORT=%%p"
if defined RUNPORT (
  echo A Flipnaplo mar fut: http://127.0.0.1:%RUNPORT%/
  if not defined FLIPNAPLO_NO_BROWSER start "" "http://127.0.0.1:%RUNPORT%/"
  exit /b 0
)

echo.
echo Flipnaplo szerver indul. Ne zard be ezt az ablakot!
echo Leallitas: Ctrl+C vagy az ablak bezarasa.
echo A bongeszo automatikusan megnyilik; a pontos cimek lent lathatok.
echo.

"%NODE%" serve.mjs

echo.
echo A szerver leallt.
pause
