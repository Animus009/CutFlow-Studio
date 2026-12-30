@echo off
title CutFlow Local Pro Engine
set "PY=D:\SAAS\.tools\python\python.exe"
if exist "%PY%" (
  "%PY%" "D:\SAAS\local-engine\server.py"
) else (
  echo Portable Python not found in D:\SAAS\.tools\python\
  echo Run D:\SAAS\local-engine\install-tools-to-D.ps1 first to install Python 3, Node.js, FFmpeg, edge-tts, and yt-dlp strictly inside D:\SAAS\.tools\
  echo.
  python "D:\SAAS\local-engine\server.py"
)
pause
