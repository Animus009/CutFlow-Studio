# CutFlow Local Pro Engine (Optional Companion for Windows)

**CutFlow Studio** works 100% free in the browser on Vercel **without this**.

If you *also* want real **Python 3**, **Node.js**, **`edge-tts`** (neural voiceovers + millisecond word timestamps), **`FFmpeg`** (H.264/AAC `.mp4` with `-14 LUFS` loudness mastering), and **`yt-dlp`** on your own PC — installed **strictly inside `D:\SAAS\.tools\`** (zero files on `C:`):

## 1. Install all tools strictly on `D:\SAAS\.tools\`
Open PowerShell inside `D:\SAAS\local-engine\` and run:
```powershell
powershell -ExecutionPolicy Bypass -File .\install-tools-to-D.ps1
```

## 2. Start the Local Pro Engine
Double-click **`Start-CutFlow-Pro-Engine.bat`** (runs on `http://127.0.0.1:4747`).

## 3. Connect from CutFlow Studio (Even the Live Vercel Link!)
Click **`⚙ Engine`** in the top bar → click **Check Connection**.
Once connected, you unlock:
- **Real `edge-tts` Neural Voiceover MP3s** (Hindi, Hinglish, Bengali, English & more) with word-level timestamps directly onto Track `A2`
- **Real `FFmpeg` H.264/AAC `.MP4` Mastering (`-14 LUFS`)**
- **Real `yt-dlp` Video/Audio Import** straight into your `Raw Footage` folder
- **Live Tool Status** (`Python 3`, `Node.js`, `FFmpeg`, `edge-tts`, `yt-dlp`, `Chrome`)
