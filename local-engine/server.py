#!/usr/bin/env python3
"""
CutFlow Studio — Local Pro Engine (100% Free, Runs Strictly on 127.0.0.1:4747)
Connects the live Vercel website OR local browser to:
  - Python 3
  - Node.js
  - edge-tts (real neural voiceover MP3 + WordBoundary timestamps!)
  - FFmpeg (real H.264/AAC MP4 conversion + -14 LUFS YouTube loudness mastering!)
  - yt-dlp (reference video/audio downloader)
  - Chrome / Edge browser detection

Zero paid APIs. Zero cloud costs. Public Vercel visitors don't need this!
"""

import asyncio
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / ".tools"
PYLIBS = TOOLS / "pylibs"
if PYLIBS.exists():
    sys.path.insert(0, str(PYLIBS))

# Add portable tools strictly inside D:\SAAS\.tools to process PATH
for sub in [TOOLS / "node", TOOLS / "ffmpeg" / "bin", TOOLS / "ffmpeg", TOOLS / "python", TOOLS / "python" / "Scripts"]:
    if sub.exists():
        os.environ["PATH"] = str(sub) + os.pathsep + os.environ.get("PATH", "")

HOST = "127.0.0.1"
PORT = 4747

def find_chrome():
    for name in ["chrome", "chromium", "google-chrome", "msedge"]:
        found = shutil.which(name)
        if found:
            return found
    win_candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    for p in win_candidates:
        if os.path.exists(p):
            return p
    return None

def check_edge_tts():
    try:
        import edge_tts  # noqa: F401
        return True
    except Exception:
        return False

def get_version(cmd):
    exe = shutil.which(cmd)
    if not exe:
        return None
    try:
        out = subprocess.check_output([exe, "--version"], stderr=subprocess.STDOUT, timeout=4).decode("utf-8", "ignore").strip()
        return out.splitlines()[0][:80]
    except Exception:
        return exe

def get_ffmpeg_version():
    exe = shutil.which("ffmpeg")
    if not exe:
        return None
    try:
        out = subprocess.check_output([exe, "-version"], stderr=subprocess.STDOUT, timeout=4).decode("utf-8", "ignore").strip()
        return out.splitlines()[0][:80]
    except Exception:
        return exe

async def run_edge_tts(text, voice="en-IN-PrabhatNeural", rate="+0%"):
    import edge_tts
    comm = edge_tts.Communicate(text, voice, rate=rate)
    audio_bytes = bytearray()
    words = []
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio_bytes.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            words.append({
                "text": chunk["text"],
                "offset": round(chunk["offset"] / 10_000_000, 3),
                "duration": round(chunk["duration"] / 10_000_000, 3),
            })
    return bytes(audio_bytes), words

class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/status"):
            chrome = find_chrome()
            self._json(200, {
                "ok": True,
                "engine": "CutFlow Local Pro Engine",
                "tools": {
                    "python": sys.version.split()[0],
                    "node": get_version("node"),
                    "ffmpeg": get_ffmpeg_version(),
                    "edge_tts": check_edge_tts(),
                    "yt_dlp": get_version("yt-dlp"),
                    "chrome": chrome,
                },
            })
        else:
            self._json(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length > 0 else b"{}"

        if self.path == "/tts":
            try:
                data = json.loads(raw.decode("utf-8"))
                text = (data.get("text") or "").strip()
                voice = data.get("voice") or "hi-IN-MadhurNeural"
                rate = data.get("rate") or "+0%"
                if not text:
                    self._json(400, {"ok": False, "error": "Empty text"})
                    return
                if not check_edge_tts():
                    self._json(503, {"ok": False, "error": "edge-tts not installed. Run install-tools-to-D.ps1 first."})
                    return
                audio, words = asyncio.run(run_edge_tts(text, voice, rate))
                self._json(200, {
                    "ok": True,
                    "voice": voice,
                    "mime": "audio/mpeg",
                    "audioBase64": base64.b64encode(audio).decode("ascii"),
                    "words": words,
                })
            except Exception as e:
                self._json(500, {"ok": False, "error": str(e)})
            return

        if self.path == "/convert-mp4":
            ff = shutil.which("ffmpeg")
            if not ff:
                self._json(503, {"ok": False, "error": "FFmpeg not installed. Run install-tools-to-D.ps1 first."})
                return
            try:
                with tempfile.TemporaryDirectory() as td:
                    inp = Path(td) / "input.webm"
                    out = Path(td) / "output.mp4"
                    inp.write_bytes(raw)
                    cmd = [
                        ff, "-y", "-i", str(inp),
                        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
                        str(out),
                    ]
                    subprocess.check_call(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    mp4_bytes = out.read_bytes()
                    self.send_response(200)
                    self.send_header("Content-Type", "video/mp4")
                    self.send_header("Content-Length", str(len(mp4_bytes)))
                    self._cors()
                    self.end_headers()
                    self.wfile.write(mp4_bytes)
            except Exception as e:
                self._json(500, {"ok": False, "error": str(e)})
            return

        if self.path == "/yt-import":
            yt = shutil.which("yt-dlp")
            if not yt:
                self._json(503, {"ok": False, "error": "yt-dlp not installed. Run install-tools-to-D.ps1 first."})
                return
            try:
                data = json.loads(raw.decode("utf-8"))
                url = (data.get("url") or "").strip()
                if not url.startswith(("https://", "http://")):
                    self._json(400, {"ok": False, "error": "Invalid URL"})
                    return
                with tempfile.TemporaryDirectory() as td:
                    out_tpl = str(Path(td) / "clip.%(ext)s")
                    cmd = [yt, "-f", "mp4/best[height<=720]", "--max-filesize", "60M", "-o", out_tpl, url]
                    subprocess.check_call(cmd, timeout=120)
                    files = list(Path(td).glob("clip.*"))
                    if not files:
                        raise RuntimeError("No output file produced")
                    f = files[0]
                    b = f.read_bytes()
                    self._json(200, {
                        "ok": True,
                        "filename": f.name,
                        "size": len(b),
                        "base64": base64.b64encode(b).decode("ascii"),
                    })
            except Exception as e:
                self._json(500, {"ok": False, "error": str(e)})
            return

        self._json(404, {"ok": False, "error": "Unknown endpoint"})

    def log_message(self, fmt, *args):
        print(f"[CutFlow Engine] {fmt % args}")

if __name__ == "__main__":
    print(f"======================================================")
    print(f" CutFlow Local Pro Engine running on http://{HOST}:{PORT}")
    print(f" Python : {sys.version.split()[0]}")
    print(f" Node   : {get_version('node') or 'not installed'}")
    print(f" FFmpeg : {get_ffmpeg_version() or 'not installed'}")
    print(f" edge-tts: {'READY' if check_edge_tts() else 'not installed'}")
    print(f" yt-dlp : {get_version('yt-dlp') or 'not installed'}")
    print(f" Chrome : {find_chrome() or 'not found'}")
    print(f"======================================================")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
