@echo off
setlocal
set "PRISM_SETUP=%~dp0plugins\codex-prism\windows.cjs"
set "PRISM_QUIET="
if /i "%~1"=="--quiet" set "PRISM_QUIET=--quiet"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $p=Get-AppxPackage -Name 'OpenAI.Codex' | Select-Object -First 1; if (!$p) { throw 'Install Codex Desktop for Windows first.' }; $node=Join-Path $p.InstallLocation 'app\resources\cua_node\bin\node.exe'; if ($env:PRISM_QUIET) { & $node $env:PRISM_SETUP install --quiet } else { & $node $env:PRISM_SETUP install }; exit $LASTEXITCODE"
set "PRISM_RESULT=%ERRORLEVEL%"
if not "%PRISM_RESULT%"=="0" if not defined PRISM_QUIET pause
exit /b %PRISM_RESULT%
