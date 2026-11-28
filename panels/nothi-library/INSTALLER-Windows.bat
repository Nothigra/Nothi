@echo off
REM Nothi Library — installation for After Effects and Premiere Pro (Windows)
set DEST=%APPDATA%\Adobe\CEP\extensions\app.nothi.library
echo Installation de Nothi Library...
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%"
xcopy /e /i /y "%~dp0CSXS" "%DEST%\CSXS" >nul
xcopy /e /i /y "%~dp0css" "%DEST%\css" >nul
xcopy /e /i /y "%~dp0js" "%DEST%\js" >nul
xcopy /e /i /y "%~dp0jsx" "%DEST%\jsx" >nul
xcopy /e /i /y "%~dp0img" "%DEST%\img" >nul
copy /y "%~dp0index.html" "%DEST%\index.html" >nul
REM Allow panels that aren't signed yet (CEP 10 to 12)
for %%v in (10 11 12) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo.
echo C'est fait ! Redemarre After Effects ou Premiere Pro,
echo puis ouvre : Fenetre ^> Extensions ^> Nothi Library
pause
