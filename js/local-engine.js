// Optional Local Pro Engine Bridge (127.0.0.1:4747)
// Connects the live Vercel site OR local app to portable Python 3, Node.js,
// edge-tts neural voiceovers, FFmpeg (-14 LUFS MP4), and yt-dlp strictly on D:\SAAS\.tools!
// NEVER pings automatically on page load, so public Vercel visitors see 0 console errors!

import { state, makeClip, pushHistory, emit } from './state.js';
import { audioEngine } from './audio-engine.js';
import { closeModal } from './modals.js';
import { downloadBlob, escapeHtml, toast, uid } from './utils.js';

const ENGINE_URL = 'http://127.0.0.1:4747';

export const NEURAL_VOICES = [
  { id: 'hi-IN-MadhurNeural', label: '🇮🇳 Hindi / Hinglish — Madhur (Male)' },
  { id: 'hi-IN-SwaraNeural', label: '🇮🇳 Hindi / Hinglish — Swara (Female)' },
  { id: 'bn-IN-BashkarNeural', label: '🇧🇩 Bengali / Benglish — Bashkar (Male)' },
  { id: 'bn-IN-TanishaaNeural', label: '🇧🇩 Bengali / Benglish — Tanishaa (Female)' },
  { id: 'en-IN-PrabhatNeural', label: '🇮🇳 English (India) — Prabhat (Male)' },
  { id: 'en-IN-NeerjaNeural', label: '🇮🇳 English (India) — Neerja (Female)' },
  { id: 'en-US-AndrewMultilingualNeural', label: '🌍 Multilingual — Andrew (US Male)' },
  { id: 'en-US-AvaMultilingualNeural', label: '🌍 Multilingual — Ava (US Female)' },
];

export async function pingLocalEngine() {
  try {
    const res = await fetch(`${ENGINE_URL}/status`, { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function generateEdgeTts(text, voice = 'hi-IN-MadhurNeural', rate = '+0%') {
  const res = await fetch(`${ENGINE_URL}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, rate }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || 'edge-tts request failed');
  const bin = atob(data.audioBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'audio/mpeg' });
  return { blob, words: data.words || [], voice: data.voice };
}

export async function convertWebmToMp4(webmBlob) {
  const res = await fetch(`${ENGINE_URL}/convert-mp4`, {
    method: 'POST',
    headers: { 'Content-Type': 'video/webm' },
    body: webmBlob,
  });
  if (!res.ok) {
    let msg = 'FFmpeg conversion failed';
    try { msg = (await res.json()).error || msg; } catch {}
    throw new Error(msg);
  }
  return await res.blob();
}

export async function openLocalEngineModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;

  let status = null;
  let checking = true;

  const render = () => {
    const t = status?.tools || {};
    const badge = (ok, val) => ok
      ? `<span class="clip-mini-tag fx">✓ ${escapeHtml(typeof val === 'string' ? val.slice(0, 32) : 'READY')}</span>`
      : `<span class="clip-mini-tag trans">Not Connected</span>`;

    root.innerHTML = `
      <div class="modal-card wide" style="max-width:780px;">
        <div class="modal-head">
          <div class="modal-title">
            ⚙ Local Pro Engine
            <span class="badge-count" style="background:${status ? 'var(--accent-soft)' : 'rgba(245,158,11,0.18)'};color:${status ? 'var(--accent)' : '#fbbf24'};">${checking ? 'Checking…' : status ? '🟢 Connected' : 'Offline (Browser Mode Active)'}</span>
          </div>
          <button class="icon-btn" data-close-modal>✕</button>
        </div>

        <div class="modal-body">
          <p style="margin-top:0;font-size:11.5px;color:var(--text-secondary);">
            Public Vercel visitors do <strong>not</strong> need this — CutFlow Studio works 100% free in the browser. For real <strong>Python 3, Node.js, edge-tts neural MP3 voiceovers, FFmpeg H.264/MP4 (-14 LUFS), and yt-dlp</strong> installed strictly inside <code>D:\\SAAS\\.tools\\</code>, start <code>Start-CutFlow-Pro-Engine.bat</code> and click <strong>Refresh Status</strong>.
          </p>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
            <div class="list-card"><div class="list-card-title">Python 3</div>${badge(!!t.python, t.python)}</div>
            <div class="list-card"><div class="list-card-title">Node.js</div>${badge(!!t.node, t.node)}</div>
            <div class="list-card"><div class="list-card-title">FFmpeg (-14 LUFS MP4)</div>${badge(!!t.ffmpeg, t.ffmpeg)}</div>
            <div class="list-card"><div class="list-card-title">edge-tts (Neural Voice)</div>${badge(!!t.edge_tts, 'Installed')}</div>
            <div class="list-card"><div class="list-card-title">yt-dlp (URL Import)</div>${badge(!!t.yt_dlp, t.yt_dlp)}</div>
            <div class="list-card"><div class="list-card-title">Chrome / Edge</div>${badge(!!t.chrome, 'Detected')}</div>
          </div>

          <div class="insp-section">
            <div class="insp-section-title">1. Generate Real edge-tts Neural Voiceover MP3 → Track A2</div>
            <div class="field-grid-2" style="margin-bottom:6px;">
              <select id="leVoice" class="select-input">
                ${NEURAL_VOICES.map((v) => `<option value="${v.id}">${v.label}</option>`).join('')}
              </select>
              <select id="leRate" class="select-input">
                <option value="-10%">Speed: Calm (-10%)</option>
                <option value="+0%" selected>Speed: Natural (0%)</option>
                <option value="+12%">Speed: Fast Reels (+12%)</option>
              </select>
            </div>
            <textarea id="leTtsText" class="textarea-input" rows="3" placeholder="Paste Hindi, Hinglish, Bengali, Benglish, or English narration script…"></textarea>
            <button class="btn-primary btn-sm" id="leRunTts" style="margin-top:6px;" ${!t.edge_tts ? 'disabled' : ''}>🎙️ Generate Neural MP3 & Add to Timeline</button>
          </div>

          <div class="insp-section" style="border:none;padding-bottom:0;">
            <div class="insp-section-title">2. Convert WebM Export → YouTube MP4 (-14 LUFS FFmpeg)</div>
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="leMp4File" type="file" accept="video/webm,video/*" class="text-input" style="flex:1;" />
              <button class="btn-violet btn-sm" id="leRunMp4" ${!t.ffmpeg ? 'disabled' : ''}>🎬 Master to MP4</button>
            </div>
          </div>
        </div>

        <div class="modal-foot" style="justify-content:space-between;">
          <button class="btn-secondary btn-sm" id="leRefresh">↻ Refresh Status</button>
          <button class="btn-secondary" data-close-modal>Close</button>
        </div>
      </div>
    `;

    root.classList.remove('hidden');
    root.onclick = (e) => { if (e.target === root) closeModal(); };
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
    root.querySelector('#leRefresh')?.addEventListener('click', async () => {
      checking = true; render();
      status = await pingLocalEngine();
      checking = false; render();
      toast(status ? 'Connected to CutFlow Local Pro Engine!' : 'Local engine not running — start Start-CutFlow-Pro-Engine.bat', status ? 'info' : 'amber');
    });

    root.querySelector('#leRunTts')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const text = root.querySelector('#leTtsText').value.trim();
      if (!text) { toast('Enter script text first.', 'amber'); return; }
      btn.disabled = true;
      try {
        const res = await generateEdgeTts(text, root.querySelector('#leVoice').value, root.querySelector('#leRate').value);
        const assetId = uid('tts');
        const buf = await audioEngine.decodeBlob(assetId, res.blob);
        const dur = buf?.duration || 4;
        const name = `edgeTTS_${Date.now().toString().slice(-4)}.mp3`;
        state.assets.unshift({
          id: assetId, name, type: 'audio', folderId: 'audio', duration: dur, size: res.blob.size,
          url: URL.createObjectURL(res.blob), isObjectUrl: true,
          waveform: Array.from({ length: 48 }, () => 0.25 + Math.random() * 0.65), createdAt: Date.now(),
        });
        pushHistory();
        state.clips.push(makeClip({ trackId: 'track_a2', assetId, type: 'sfx', name, start: state.playhead, duration: dur, sourceDuration: dur, volume: 1 }));
        emit('assets'); emit('timeline');
        toast(`Generated neural MP3 (${dur.toFixed(1)}s) & added to Track A2!`);
      } catch (err) {
        toast(err.message, 'error');
      }
      btn.disabled = false;
    });

    root.querySelector('#leRunMp4')?.addEventListener('click', async (e) => {
      const f = root.querySelector('#leMp4File').files?.[0];
      if (!f) { toast('Select a WebM video exported from CutFlow first.', 'amber'); return; }
      e.currentTarget.disabled = true;
      try {
        toast('Mastering to H.264 MP4 (-14 LUFS)…');
        const mp4 = await convertWebmToMp4(f);
        downloadBlob(mp4, f.name.replace(/\.[^.]+$/, '') + '_mastered.mp4');
        toast('Downloaded YouTube-ready MP4 (-14 LUFS)!');
      } catch (err) {
        toast(err.message, 'error');
      }
      e.currentTarget.disabled = false;
    });
  };

  render();
  status = await pingLocalEngine();
  checking = false;
  render();
}
