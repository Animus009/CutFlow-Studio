// Built-in procedural demo clips & visual assets
// Ensures CutFlow Studio looks rich & works immediately with zero external URLs!

import { generatePseudoWaveform, uid } from './utils.js';
import { audioEngine } from './audio-engine.js';
import { renderBundledSkillFrame, getBundledSkill } from './bundled-skills.js';

const THEMES = {
  cyberpunk: {
    label: 'Neon Skyline',
    c1: '#0b1026', c2: '#2d1b69', c3: '#00e5ff', accent: '#ff2e97',
    subtitle: 'PROCEDURAL SCENE',
  },
  sunset: {
    label: 'Golden Horizon',
    c1: '#1a0f2e', c2: '#b83b5e', c3: '#f08a5d', accent: '#f9ed69',
    subtitle: 'CINEMATIC SUNSET',
  },
  arctic: {
    label: 'Nolan Steel',
    c1: '#09141d', c2: '#1b3a4b', c3: '#4d90a8', accent: '#d8eef5',
    subtitle: 'ANAMORPHIC SHOT',
  },
  emerald: {
    label: 'Emerald Mist',
    c1: '#061a14', c2: '#0f4c3a', c3: '#00d4b8', accent: '#a7f3d0',
    subtitle: 'STUDIO B-ROLL',
  },
  amber: {
    label: 'Desert Gold',
    c1: '#1e1209', c2: '#6b3e17', c3: '#e59a38', accent: '#fef08a',
    subtitle: 'DOCUMENTARY PLATE',
  },
  studio: {
    label: 'Studio Grid',
    c1: '#121520', c2: '#1f2640', c3: '#7c5cff', accent: '#00e0c6',
    subtitle: 'MOTION GRAPHIC',
  },
  horror: {
    label: 'Crimson Fog',
    c1: '#050507', c2: '#2b0b12', c3: '#881337', accent: '#f43f5e',
    subtitle: 'SUSPENSE SCENE',
  },
  ocean: {
    label: 'Deep Ocean',
    c1: '#04121d', c2: '#0c3b5e', c3: '#0ea5e9', accent: '#7dd3fc',
    subtitle: 'CALM ATMOSPHERE',
  },
  galaxy: {
    label: 'Cosmic Nebula',
    c1: '#08051a', c2: '#2e1065', c3: '#c084fc', accent: '#38bdf8',
    subtitle: 'SPACE VISUAL',
  },
  minimal: {
    label: 'Clean Editorial',
    c1: '#18181b', c2: '#27272a', c3: '#52525b', accent: '#e4e4e7',
    subtitle: 'MINIMAL PLATE',
  },
};

export function renderProceduralFrame(ctx, w, h, procedural, t = 0) {
  if (procedural?.skillId) {
    renderBundledSkillFrame(ctx, w, h, procedural.skillId, t);
    return;
  }
  const th = THEMES[procedural?.theme] || THEMES.cyberpunk;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, th.c1);
  g.addColorStop(0.55, th.c2);
  g.addColorStop(1, th.c1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Moving ambient glow orbs
  ctx.save();
  const cx1 = w * (0.28 + Math.sin(t * 0.55) * 0.14);
  const cy1 = h * (0.38 + Math.cos(t * 0.42) * 0.1);
  const r1 = Math.max(w, h) * 0.42;
  const rg1 = ctx.createRadialGradient(cx1, cy1, 10, cx1, cy1, r1);
  rg1.addColorStop(0, th.c3 + '66');
  rg1.addColorStop(1, 'transparent');
  ctx.fillStyle = rg1;
  ctx.fillRect(0, 0, w, h);

  const cx2 = w * (0.72 + Math.cos(t * 0.48) * 0.13);
  const cy2 = h * (0.62 + Math.sin(t * 0.6) * 0.1);
  const rg2 = ctx.createRadialGradient(cx2, cy2, 10, cx2, cy2, r1 * 0.85);
  rg2.addColorStop(0, th.accent + '55');
  rg2.addColorStop(1, 'transparent');
  ctx.fillStyle = rg2;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizon / mountain / architectural silhouettes depending on theme
  const theme = procedural?.theme || 'cyberpunk';
  if (theme === 'sunset' || theme === 'amber') {
    // Glowing sun disc
    const sunY = h * 0.48 + Math.sin(t * 0.3) * h * 0.02;
    const sunR = Math.min(w, h) * 0.19;
    const sg = ctx.createRadialGradient(w * 0.5, sunY, sunR * 0.2, w * 0.5, sunY, sunR * 1.4);
    sg.addColorStop(0, th.accent);
    sg.addColorStop(0.55, th.c3);
    sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, sunR * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Layered mountains
    ctx.fillStyle = 'rgba(10, 6, 16, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 10) {
      const p = x / w;
      const y = h * 0.62 + Math.sin(p * 7.2 + 0.5) * h * 0.08 + Math.cos(p * 13 + t * 0.08) * h * 0.03;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'cyberpunk' || theme === 'studio') {
    // Perspective grid floor
    ctx.strokeStyle = th.c3 + '44';
    ctx.lineWidth = Math.max(1, w / 640);
    const horizon = h * 0.62;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * (w * 0.04), horizon);
      ctx.lineTo(w * 0.5 + i * (w * 0.2), h);
      ctx.stroke();
    }
    const scroll = (t * 0.8) % 1;
    for (let j = 0; j < 10; j++) {
      const k = Math.pow((j + scroll) / 10, 1.8);
      const y = horizon + k * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Minimalist skyline blocks
    if (theme === 'cyberpunk') {
      ctx.fillStyle = 'rgba(7, 10, 22, 0.85)';
      const count = 16;
      const bw = w / count;
      for (let i = 0; i < count; i++) {
        const bh = h * (0.14 + Math.abs(Math.sin(i * 1.9 + 0.7)) * 0.28);
        ctx.fillRect(i * bw, horizon - bh, bw - 3, bh);
      }
    }
  } else {
    // Flowing cinematic wave ribbons
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      ctx.strokeStyle = r % 2 === 0 ? th.c3 + '55' : th.accent + '3a';
      ctx.lineWidth = Math.max(2, h * 0.008);
      for (let x = 0; x <= w; x += w / 32) {
        const y = h * (0.42 + r * 0.09) + Math.sin(x * 0.006 + t * (0.9 + r * 0.2) + r * 1.2) * (h * 0.06);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  // Subtle floating dust particles
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 24; i++) {
    const px = ((i * 137.5 + t * (16 + (i % 5) * 6)) % 100) / 100 * w;
    const py = ((i * 73.1 + Math.sin(t * 0.8 + i) * 6 + 100) % 100) / 100 * h;
    const rad = Math.max(1, (i % 3 + 1) * (w / 720));
    ctx.globalAlpha = 0.16 + (i % 4) * 0.07;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function createProceduralThumbnail(theme = 'cyberpunk', label = '') {
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 158;
  const ctx = c.getContext('2d');
  renderProceduralFrame(ctx, c.width, c.height, { theme }, 1.2);
  if (label) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, c.height - 28, c.width, 28);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText(label, 10, c.height - 10);
  }
  return c.toDataURL('image/jpeg', 0.82);
}

export async function generateProceduralAsset(theme = 'cyberpunk', folderId = 'raw', name = null, duration = 6) {
  const th = THEMES[theme] || THEMES.cyberpunk;
  const finalName = name || `${th.label}.mp4`;
  return {
    id: uid('asset'),
    name: finalName,
    type: 'video',
    folderId,
    duration,
    size: Math.round(duration * 1_450_000),
    width: 1280,
    height: 720,
    url: null,
    thumbUrl: createProceduralThumbnail(theme),
    procedural: { theme },
    waveform: generatePseudoWaveform(finalName, 64),
    createdAt: Date.now(),
  };
}

export async function generateStarterAudio(style = 'cinematic', name = 'Cinematic Pulse.wav', folderId = 'audio', duration = 18) {
  const buf = await audioEngine.generateMusicBuffer(style, duration);
  const wav = audioEngine.audioBufferToWav(buf);
  const id = uid('asset');
  audioEngine.audioBuffers.set(id, buf);
  return {
    id,
    name,
    type: 'audio',
    folderId,
    duration: buf.duration,
    size: wav.size,
    url: URL.createObjectURL(wav),
    thumbUrl: null,
    waveform: generatePseudoWaveform(name, 84),
    procedural: { musicStyle: style },
    createdAt: Date.now(),
  };
}

export function createSkillThumbnail(skillId) {
  const c = document.createElement('canvas');
  c.width = 280;
  c.height = 158;
  const ctx = c.getContext('2d');
  renderBundledSkillFrame(ctx, c.width, c.height, skillId, 1.1);
  return c.toDataURL('image/jpeg', 0.84);
}

export async function generateSkillAsset(skillId, folderId = 'broll', name = null, duration = 6) {
  const sk = getBundledSkill(skillId);
  const finalName = name || `${sk?.shortName || skillId}.mp4`;
  return {
    id: uid('asset'),
    name: finalName,
    type: 'video',
    folderId,
    duration,
    size: Math.round(duration * 1_650_000),
    width: 1280,
    height: 720,
    url: null,
    thumbUrl: createSkillThumbnail(skillId),
    procedural: { skillId },
    waveform: generatePseudoWaveform(finalName, 64),
    createdAt: Date.now(),
  };
}

export const PROCEDURAL_THEMES = Object.entries(THEMES).map(([id, t]) => ({ id, ...t }));
