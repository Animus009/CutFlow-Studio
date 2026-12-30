// Utility helpers for CutFlow Studio

export const ASPECT_MAP = {
  '16:9':   { width: 1280, height: 720,  label: '16:9 YouTube / HD' },
  '9:16':   { width: 720,  height: 1280, label: '9:16 Reels / TikTok / Shorts' },
  '1:1':    { width: 960,  height: 960,  label: '1:1 Square (IG / FB)' },
  '4:5':    { width: 864,  height: 1080, label: '4:5 Instagram Portrait' },
  '4:3':    { width: 1024, height: 768,  label: '4:3 Classic TV' },
  '3:4':    { width: 768,  height: 1024, label: '3:4 Vertical Classic' },
  '3:2':    { width: 1200, height: 800,  label: '3:2 DSLR Photo' },
  '2:3':    { width: 800,  height: 1200, label: '2:3 Pinterest Pin' },
  '21:9':   { width: 1280, height: 548,  label: '21:9 Ultrawide Cinema' },
  '2.39:1': { width: 1280, height: 536,  label: '2.39:1 Cinemascope' },
  '1.85:1': { width: 1280, height: 692,  label: '1.85:1 Theatrical Film' },
  '1.43:1': { width: 1030, height: 720,  label: '1.43:1 IMAX Classic' },
  '1.91:1': { width: 1200, height: 628,  label: '1.91:1 LinkedIn / Ad Feed' },
  '3:1':    { width: 1280, height: 426,  label: '3:1 X / Twitter Banner' },
  '32:9':   { width: 1280, height: 360,  label: '32:9 Super Ultrawide' },
};

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function formatTime(seconds, showFrames = true) {
  const s = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  const pad = (n) => String(n).padStart(2, '0');
  return showFrames
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(cs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export function formatShortTime(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

export function deepClone(obj) {
  try {
    return structuredClone(obj);
  } catch {
    return JSON.parse(JSON.stringify(obj));
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function hexToRgb(hex) {
  const clean = String(hex || '#00ff00').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function generatePseudoWaveform(seed = 'clip', bars = 64) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out = [];
  for (let i = 0; i < bars; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const v = ((h >>> 0) % 1000) / 1000;
    const env = Math.sin((i / bars) * Math.PI) * 0.55 + 0.45;
    out.push(clamp(0.18 + v * 0.82 * env, 0.1, 1));
  }
  return out;
}

export function extractWaveformFromAudioBuffer(buffer, bars = 80) {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(data.length / bars));
  const peaks = [];
  for (let i = 0; i < bars; i++) {
    let max = 0;
    const start = i * step;
    const end = Math.min(data.length, start + step);
    for (let j = start; j < end; j += Math.max(1, Math.floor(step / 48))) {
      const a = Math.abs(data[j]);
      if (a > max) max = a;
    }
    peaks.push(clamp(max, 0.05, 1));
  }
  return peaks;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

export function toast(message, type = 'info', duration = 3000) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(14px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duration);
}
