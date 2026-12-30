# Installs portable Python 3, Node.js LTS, FFmpeg, edge-tts, and yt-dlp
# STRICTLY inside D:\SAAS\.tools\ — ZERO files installed to C:\!
$ErrorActionPreference = "Stop"

$Root = "D:\SAAS\.tools"
$Temp = "$Root\_tmp"
New-Item -ItemType Directory -Force -Path $Root, $Temp, "$Root\pylibs" | Out-Null

Write-Host "=== CutFlow Studio D-Drive-Only Portable Installer ===" -ForegroundColor Cyan

# 1. Portable Python 3.12 embeddable
$PyDir = "$Root\python"
if (-not (Test-Path "$PyDir\python.exe")) {
  Write-Host "[1/4] Downloading portable Python 3.12 -> $PyDir" -ForegroundColor Yellow
  $pyZip = "$Temp\python.zip"
  Invoke-WebRequest -Uri "https://www.python.org/ftp/python/3.12.8/python-3.12.8-embed-amd64.zip" -OutFile $pyZip
  Expand-Archive -Path $pyZip -DestinationPath $PyDir -Force
  # Enable site-packages & pylibs
  $pth = Get-ChildItem "$PyDir\python*._pth" | Select-Object -First 1
  if ($pth) {
    (Get-Content $pth.FullName) -replace '^#import site', 'import site' | Set-Content $pth.FullName
    Add-Content $pth.FullName "`n..\pylibs"
  }
  Write-Host "   Downloading get-pip.py..."
  $gp = "$Temp\get-pip.py"
  Invoke-WebRequest -Uri "https://bootstrap.pypa.io/get-pip.py" -OutFile $gp
  & "$PyDir\python.exe" $gp --no-warn-script-location --target "$Root\pylibs"
} else {
  Write-Host "[1/4] Portable Python already installed." -ForegroundColor Green
}

# 2. edge-tts + yt-dlp strictly inside D:\SAAS\.tools\pylibs
Write-Host "[2/4] Installing edge-tts & yt-dlp -> $Root\pylibs" -ForegroundColor Yellow
$env:PIP_CACHE_DIR = "$Temp\pip-cache"
$env:PYTHONPATH = "$Root\pylibs"
& "$PyDir\python.exe" -m pip install --upgrade --no-warn-script-location --target "$Root\pylibs" edge-tts yt-dlp

# 3. Portable Node.js LTS zip
$NodeDir = "$Root\node"
if (-not (Test-Path "$NodeDir\node.exe")) {
  Write-Host "[3/4] Downloading portable Node.js LTS -> $NodeDir" -ForegroundColor Yellow
  $nodeZip = "$Temp\node.zip"
  Invoke-WebRequest -Uri "https://nodejs.org/dist/v22.13.1/node-v22.13.1-win-x64.zip" -OutFile $nodeZip
  Expand-Archive -Path $nodeZip -DestinationPath "$Temp\node_ext" -Force
  $inner = Get-ChildItem "$Temp\node_ext" -Directory | Select-Object -First 1
  Move-Item -Path $inner.FullName -Destination $NodeDir -Force
} else {
  Write-Host "[3/4] Portable Node.js already installed." -ForegroundColor Green
}

# 4. Portable FFmpeg Essentials zip
$FfDir = "$Root\ffmpeg"
if (-not (Test-Path "$FfDir\bin\ffmpeg.exe")) {
  Write-Host "[4/4] Downloading portable FFmpeg -> $FfDir" -ForegroundColor Yellow
  $ffZip = "$Temp\ffmpeg.zip"
  Invoke-WebRequest -Uri "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip" -OutFile $ffZip
  Expand-Archive -Path $ffZip -DestinationPath "$Temp\ff_ext" -Force
  $inner = Get-ChildItem "$Temp\ff_ext" -Directory | Select-Object -First 1
  Move-Item -Path $inner.FullName -Destination $FfDir -Force
} else {
  Write-Host "[4/4] Portable FFmpeg already installed." -ForegroundColor Green
}

# Clean temp archives
Remove-Item -Path $Temp -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ""
Write-Host "ALL DONE! Zero files installed on C:\." -ForegroundColor Green
Write-Host "Now double-click D:\SAAS\local-engine\Start-CutFlow-Pro-Engine.bat" -ForegroundColor Cyan
