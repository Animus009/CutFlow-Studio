// Web Audio API Mixer, 10-Genre Free Music Library, 12 Procedural SFX Engine,
// Live Microphone Voiceover Recorder, Free TTS Narration Helper, and Real Silence Detection

import { clamp, uid } from './utils.js';
import { synthesizeSfx500, lookupSfx } from './sfx-library.js';

export const FREE_MUSIC_LIBRARY = [
  { id: 'cinematic', name: 'Cinematic Horizon', genre: 'Cinematic', mood: 'Epic / Inspiring', bpm: 96, desc: 'Warm orchestral-style pads with gentle heartbeat kick.' },
  { id: 'trailer', name: 'Titan Pulse', genre: 'Trailer', mood: 'Dramatic / Dark', bpm: 105, desc: 'Deep brass-like saw pads and heavy sub impacts.' },
  { id: 'upbeat', name: 'Bright Vlog Groove', genre: 'Pop / Vlog', mood: 'Energetic / Happy', bpm: 124, desc: 'Lively bright chord progression with crisp hi-hats.' },
  { id: 'trap-hype', name: 'Viral Hype Beat', genre: 'Hip-Hop / Reels', mood: 'Bold / Fast', bpm: 138, desc: 'Punchy 808-style kicks and crisp trap hat rolls.' },
  { id: 'lofi', name: 'Midnight Lo-Fi', genre: 'Lo-Fi Chill', mood: 'Calm / Focus', bpm: 86, desc: 'Soft nostalgic chords with relaxed dusty groove.' },
  { id: 'ambient-doc', name: 'Earth Documentary', genre: 'Ambient', mood: 'Reflective / Story', bpm: 80, desc: 'Spacious evolving harmonic drone for narration.' },
  { id: 'tech-corp', name: 'Future Tech Pulse', genre: 'Electronic', mood: 'Modern / Smart', bpm: 118, desc: 'Clean arpeggiated synth pulse for tutorials & SaaS.' },
  { id: 'horror', name: 'Shadow Suspense', genre: 'Horror / Mystery', mood: 'Tense / Eerie', bpm: 72, desc: 'Low dissonant tension drone with sparse heart-thuds.' },
  { id: 'emotional', name: 'Golden Memory', genre: 'Piano / Emotional', mood: 'Warm / Moving', bpm: 78, desc: 'Gentle bell-piano arpeggios for storytelling & quotes.' },
  { id: 'acoustic', name: 'Morning Travel', genre: 'Acoustic / Warm', mood: 'Friendly / Fresh', bpm: 108, desc: 'Sunny plucked chord rhythm ideal for travel & promos.' },
];

export const FREE_SFX_LIBRARY = [
  { id: 'whoosh', name: 'Cinema Whoosh', desc: 'Fast air sweep for scene transitions', dur: 0.65 },
  { id: 'impact', name: 'Sub Bass Impact', desc: 'Heavy boom hit for hooks & reveals', dur: 1.0 },
  { id: 'riser', name: 'Tension Riser', desc: 'Builds suspense right before climax', dur: 1.6 },
  { id: 'bass_drop', name: 'Deep Bass Drop', desc: 'Dramatic pitch-falling drop hit', dur: 1.1 },
  { id: 'pop', name: 'Crisp UI Pop', desc: 'Clean pop for captions & stickers', dur: 0.18 },
  { id: 'sparkle', name: 'Magic Sparkle', desc: 'Shimmering chime for reveals & tips', dur: 0.9 },
  { id: 'glitch', name: 'Digital Glitch', desc: 'Tech stutter for fast reel cuts', dur: 0.35 },
  { id: 'shutter', name: 'Camera Shutter', desc: 'Freeze-frame photo snap sound', dur: 0.16 },
  { id: 'ding', name: 'CTA Bell Ding', desc: 'Bright positive bell for Subscribe/CTA', dur: 0.75 },
  { id: 'bell_soft', name: 'Soft Chapter Chime', desc: 'Subtle tonal bell for new chapters', dur: 1.1 },
  { id: 'typeclick', name: 'Keyboard Tick', desc: 'Subtle click for typewriter captions', dur: 0.1 },
  { id: 'boom_hit', name: 'Trailer Braam Hit', desc: 'Aggressive layered cinematic hit', dur: 1.25 },
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.destNode = null;
    this.activeSources = new Map();
    this.audioBuffers = new Map();
    this.scheduledNodes = [];
    this.previewNode = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.meterData = new Uint8Array(64);
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.meterData = new Uint8Array(this.analyser.frequencyBinCount);
      this.destNode = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
      this.masterGain.connect(this.destNode);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMasterVolume(vol, muted) {
    if (!this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : clamp(vol, 0, 1.5), this.ctx.currentTime, 0.02);
  }

  getMeterLevels() {
    if (!this.analyser) return { l: 0.05, r: 0.05 };
    this.analyser.getByteFrequencyData(this.meterData);
    let sumL = 0;
    let sumR = 0;
    const half = Math.floor(this.meterData.length / 2);
    for (let i = 0; i < half; i++) sumL += this.meterData[i];
    for (let i = half; i < this.meterData.length; i++) sumR += this.meterData[i];
    return {
      l: clamp((sumL / Math.max(1, half)) / 180, 0.04, 1),
      r: clamp((sumR / Math.max(1, half)) / 180, 0.04, 1),
    };
  }

  getExportAudioStream() {
    this.ensureContext();
    return this.destNode ? this.destNode.stream : null;
  }

  async decodeBlob(assetId, blob) {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;
      const arr = await blob.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr.slice(0));
      this.audioBuffers.set(assetId, buf);
      return buf;
    } catch {
      return null;
    }
  }

  stopAllScheduled() {
    for (const node of this.scheduledNodes) {
      try { node.stop(); node.disconnect(); } catch {}
    }
    this.scheduledNodes = [];
    this.activeSources.clear();
  }

  stopPreview() {
    if (this.previewNode) {
      try { this.previewNode.stop(); this.previewNode.disconnect(); } catch {}
      this.previewNode = null;
    }
  }

  // Synthesize any of the 10 Free Music Library genres
  async generateMusicBuffer(style = 'cinematic', duration = 20) {
    const ctx = this.ensureContext();
    const sr = ctx ? ctx.sampleRate : 44100;
    const off = new OfflineAudioContext(2, Math.floor(sr * duration), sr);
    const out = off.createGain();
    out.gain.value = 0.42;
    out.connect(off.destination);

    const meta = FREE_MUSIC_LIBRARY.find((m) => m.id === style) || FREE_MUSIC_LIBRARY[0];
    const beat = 60 / meta.bpm;

    const chordSets = {
      cinematic: [[110, 164.81, 220, 261.63], [87.31, 130.81, 174.61, 220], [130.81, 196, 261.63, 329.63], [98, 146.83, 196, 246.94]],
      trailer: [[73.42, 110, 146.83], [65.41, 98, 130.81], [58.27, 87.31, 116.54], [65.41, 98, 130.81]],
      upbeat: [[261.63, 329.63, 392], [196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63]],
      'trap-hype': [[65.41, 130.81, 155.56], [58.27, 116.54, 146.83], [51.91, 103.83, 130.81], [58.27, 116.54, 146.83]],
      lofi: [[174.61, 220, 261.63, 329.63], [146.83, 174.61, 220, 261.63], [196, 246.94, 293.66, 349.23], [130.81, 164.81, 196, 246.94]],
      'ambient-doc': [[130.81, 196, 261.63], [110, 164.81, 220], [146.83, 220, 293.66], [130.81, 196, 246.94]],
      'tech-corp': [[220, 261.63, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [220, 261.63, 329.63]],
      horror: [[55, 58.27, 110], [51.91, 55, 103.83], [49, 55, 98], [46.25, 51.91, 92.5]],
      emotional: [[261.63, 329.63, 392, 493.88], [220, 261.63, 329.63, 392], [174.61, 220, 261.63, 349.23], [196, 246.94, 293.66, 392]],
      acoustic: [[196, 246.94, 293.66], [220, 261.63, 329.63], [146.83, 220, 293.66], [196, 246.94, 293.66]],
    };
    const chords = chordSets[style] || chordSets.cinematic;
    const chordLen = beat * 4;

    // 1. Pads / atmospheric harmony
    for (let t = 0, idx = 0; t < duration; t += chordLen, idx++) {
      const notes = chords[idx % chords.length];
      notes.forEach((freq) => {
        const osc = off.createOscillator();
        const g = off.createGain();
        const filt = off.createBiquadFilter();
        osc.type = style === 'trailer' || style === 'horror' ? 'sawtooth' : style === 'upbeat' || style === 'trap-hype' ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        filt.type = 'lowpass';
        filt.frequency.value = style === 'horror' ? 280 : style === 'trailer' ? 460 : style === 'lofi' ? 680 : 1250;
        const end = Math.min(duration, t + chordLen);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(style === 'horror' ? 0.09 : style === 'ambient-doc' ? 0.14 : 0.11, t + Math.min(0.45, chordLen * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0008, end);
        osc.connect(filt);
        filt.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(end + 0.05);
      });
    }

    // 2. Melodic plucks / arpeggios for emotional, tech-corp, acoustic, upbeat
    if (['emotional', 'tech-corp', 'acoustic', 'upbeat'].includes(style)) {
      const step = style === 'tech-corp' ? beat / 2 : beat;
      for (let t = 0, i = 0; t < duration; t += step, i++) {
        const chord = chords[Math.floor(t / chordLen) % chords.length];
        const f = chord[i % chord.length] * (style === 'emotional' ? 2 : style === 'acoustic' ? 1.5 : 2);
        const osc = off.createOscillator();
        const g = off.createGain();
        osc.type = style === 'tech-corp' ? 'triangle' : 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(style === 'emotional' ? 0.14 : 0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, Math.min(duration, t + step * (style === 'emotional' ? 1.9 : 0.9)));
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(Math.min(duration, t + step * 2));
      }
    }

    // 3. Kick & percussion grooves
    const subdiv = style === 'trap-hype' ? beat / 4 : beat / 2;
    for (let t = 0, b = 0; t < duration; t += subdiv, b++) {
      const isKick =
        (style === 'trap-hype' && (b % 8 === 0 || b % 8 === 3 || b % 8 === 6)) ||
        (style === 'upbeat' && b % 2 === 0) ||
        (style === 'tech-corp' && b % 2 === 0) ||
        (style === 'trailer' && b % 4 === 0) ||
        (style === 'cinematic' && b % 4 === 0) ||
        (style === 'horror' && b % 8 === 0) ||
        (style === 'acoustic' && b % 4 === 0);

      if (isKick) {
        const osc = off.createOscillator();
        const g = off.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(style === 'trap-hype' ? 160 : style === 'trailer' ? 115 : 138, t);
        osc.frequency.exponentialRampToValueAtTime(style === 'trap-hype' ? 32 : 38, t + (style === 'trap-hype' ? 0.28 : 0.18));
        g.gain.setValueAtTime(style === 'trailer' ? 0.56 : style === 'trap-hype' ? 0.58 : style === 'horror' ? 0.35 : 0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.32);
      }

      const isHat =
        (style === 'trap-hype' && (b % 2 === 1 || (b % 16 > 12))) ||
        (style === 'upbeat' && b % 2 === 1) ||
        (style === 'tech-corp' && b % 2 === 1) ||
        (style === 'lofi' && b % 2 === 1) ||
        (style === 'acoustic' && b % 2 === 1);

      if (isHat) {
        const bufSize = Math.floor(sr * (style === 'trap-hype' ? 0.035 : 0.045));
        const noiseBuf = off.createBuffer(1, bufSize, sr);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
        const src = off.createBufferSource();
        src.buffer = noiseBuf;
        const hp = off.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = style === 'lofi' ? 4200 : 6800;
        const g = off.createGain();
        g.gain.value = style === 'trap-hype' ? 0.08 : 0.055;
        src.connect(hp);
        hp.connect(g);
        g.connect(out);
        src.start(t);
      }
    }

    return off.startRendering();
  }

  // Generate any of the 12 Free SFX
  async generateSfxBuffer(kind = 'whoosh') {
    const ctx = this.ensureContext();
    const sr = ctx ? ctx.sampleRate : 44100;
    const meta = FREE_SFX_LIBRARY.find((s) => s.id === kind);
    const dur = meta ? meta.dur : 0.6;
    const off = new OfflineAudioContext(2, Math.floor(sr * dur), sr);
    const out = off.createGain();
    out.gain.value = 0.68;
    out.connect(off.destination);

    if (kind === 'whoosh' || kind === 'riser') {
      const noiseBuf = off.createBuffer(1, Math.floor(sr * dur), sr);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = off.createBufferSource();
      src.buffer = noiseBuf;
      const bp = off.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = kind === 'riser' ? 4 : 1.6;
      bp.frequency.setValueAtTime(kind === 'riser' ? 180 : 280, 0);
      bp.frequency.exponentialRampToValueAtTime(kind === 'riser' ? 4200 : 1900, dur * (kind === 'riser' ? 0.95 : 0.45));
      if (kind === 'whoosh') bp.frequency.exponentialRampToValueAtTime(240, dur);
      const g = off.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.linearRampToValueAtTime(0.68, dur * (kind === 'riser' ? 0.9 : 0.35));
      g.gain.exponentialRampToValueAtTime(0.001, dur);
      src.connect(bp); bp.connect(g); g.connect(out);
      src.start(0);
    } else if (kind === 'impact' || kind === 'bass_drop') {
      const osc = off.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'bass_drop' ? 185 : 145, 0);
      osc.frequency.exponentialRampToValueAtTime(kind === 'bass_drop' ? 22 : 28, dur * 0.8);
      const g = off.createGain();
      g.gain.setValueAtTime(0.95, 0);
      g.gain.exponentialRampToValueAtTime(0.001, dur);
      osc.connect(g); g.connect(out);
      osc.start(0); osc.stop(dur);
    } else if (kind === 'boom_hit') {
      [55, 110, 165].forEach((f, idx) => {
        const osc = off.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'sawtooth';
        osc.frequency.setValueAtTime(f, 0);
        osc.frequency.exponentialRampToValueAtTime(f * 0.45, dur);
        const lp = off.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = idx === 0 ? 180 : 420;
        const g = off.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.7 : 0.25, 0);
        g.gain.exponentialRampToValueAtTime(0.001, dur);
        osc.connect(lp); lp.connect(g); g.connect(out);
        osc.start(0); osc.stop(dur);
      });
    } else if (kind === 'pop' || kind === 'ding' || kind === 'bell_soft') {
      const osc = off.createOscillator();
      osc.type = kind === 'bell_soft' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(kind === 'pop' ? 520 : kind === 'bell_soft' ? 659.25 : 880, 0);
      if (kind !== 'bell_soft') {
        osc.frequency.exponentialRampToValueAtTime(kind === 'pop' ? 170 : 1320, kind === 'pop' ? 0.14 : 0.12);
      }
      const g = off.createGain();
      g.gain.setValueAtTime(kind === 'bell_soft' ? 0.42 : 0.55, 0);
      g.gain.exponentialRampToValueAtTime(0.001, dur);
      osc.connect(g); g.connect(out);
      osc.start(0); osc.stop(dur);
    } else if (kind === 'sparkle') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        const osc = off.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const g = off.createGain();
        const t = i * 0.08;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g); g.connect(out);
        osc.start(t); osc.stop(t + 0.5);
      });
    } else if (kind === 'typeclick') {
      const n = off.createBuffer(1, Math.floor(sr * dur), sr);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      const src = off.createBufferSource();
      src.buffer = n;
      const bp = off.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 2400;
      src.connect(bp); bp.connect(out);
      src.start(0);
    } else {
      const n = off.createBuffer(1, Math.floor(sr * dur), sr);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (i % 90 < 45 ? 1 : -1) * (Math.random() * 0.8) * (1 - i / d.length);
      const src = off.createBufferSource();
      src.buffer = n;
      src.connect(out);
      src.start(0);
    }
    return off.startRendering();
  }

  audioBufferToWav(buffer) {
    const numCh = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const length = buffer.length * numCh * 2 + 44;
    const arr = new ArrayBuffer(length);
    const view = new DataView(arr);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, length - 8, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numCh * 2, true);
    view.setUint16(32, numCh * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, buffer.length * numCh * 2, true);
    let offset = 44;
    const chans = [];
    for (let c = 0; c < numCh; c++) chans.push(buffer.getChannelData(c));
    for (let i = 0; i < buffer.length; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = clamp(chans[c][i], -1, 1);
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([arr], { type: 'audio/wav' });
  }

  scheduleTimeline(state, fromTime) {
    this.stopAllScheduled();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const anySolo = state.tracks.some((t) => t.solo);
    const now = ctx.currentTime + 0.02;

    for (const clip of state.clips) {
      if (clip.type !== 'audio' && clip.type !== 'sfx') continue;
      if (clip.muted) continue;
      const track = state.tracks.find((t) => t.id === clip.trackId);
      if (!track || track.muted || (anySolo && !track.solo)) continue;
      const buf = this.audioBuffers.get(clip.assetId);
      if (!buf) continue;

      const clipEnd = clip.start + clip.duration;
      if (clipEnd <= fromTime) continue;

      const offsetInTimeline = Math.max(0, fromTime - clip.start);
      const startDelay = Math.max(0, clip.start - fromTime);
      const playOffset = clamp(clip.sourceStart + offsetInTimeline * clip.speed, 0, Math.max(0, buf.duration - 0.02));
      const remaining = Math.max(0.02, clipEnd - Math.max(fromTime, clip.start));

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = clamp(clip.speed || 1, 0.25, 4);

      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 200;
      bass.gain.value = clip.eqBass || 0;

      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 3200;
      treble.gain.value = clip.eqTreble || 0;

      const g = ctx.createGain();
      const targetVol = clamp((clip.volume ?? 1) * (track.volume ?? 1), 0, 2);
      const startAt = now + startDelay;

      if (clip.fadeIn > 0 && offsetInTimeline === 0) {
        g.gain.setValueAtTime(0.001, startAt);
        g.gain.linearRampToValueAtTime(targetVol, startAt + Math.min(clip.fadeIn, remaining * 0.5));
      } else {
        g.gain.setValueAtTime(targetVol, startAt);
      }

      if (clip.fadeOut > 0 && remaining > 0.08) {
        const foStart = Math.max(startAt, startAt + remaining - clip.fadeOut);
        g.gain.setValueAtTime(targetVol, foStart);
        g.gain.linearRampToValueAtTime(0.001, startAt + remaining);
      }

      src.connect(bass); bass.connect(treble); treble.connect(g); g.connect(this.masterGain);
      try {
        src.start(startAt, playOffset, remaining * (clip.speed || 1));
        this.scheduledNodes.push(src);
        this.activeSources.set(clip.id, { src, g });
      } catch {}
    }
  }

  detectActiveSegments(assetId, threshold = 0.035, minSilence = 0.45) {
    const buf = this.audioBuffers.get(assetId);
    if (!buf) return null;
    const data = buf.getChannelData(0);
    const sr = buf.sampleRate;
    const win = Math.floor(sr * 0.1);
    const windows = Math.floor(data.length / win);
    const segments = [];
    let inVoice = false;
    let segStart = 0;
    let silenceRun = 0;

    for (let i = 0; i < windows; i++) {
      let sum = 0;
      const offset = i * win;
      for (let j = 0; j < win; j += 4) {
        const s = data[offset + j];
        sum += s * s;
      }
      const rms = Math.sqrt(sum / Math.max(1, win / 4));
      const t = (i * win) / sr;
      if (rms >= threshold) {
        if (!inVoice) { inVoice = true; segStart = Math.max(0, t - 0.08); }
        silenceRun = 0;
      } else if (inVoice) {
        silenceRun += 0.1;
        if (silenceRun >= minSilence) {
          segments.push({ start: segStart, end: t - silenceRun + 0.12 });
          inVoice = false;
          silenceRun = 0;
        }
      }
    }
    if (inVoice) segments.push({ start: segStart, end: buf.duration });
    return segments.filter((s) => s.end - s.start >= 0.45);
  }

  async startVoiceover() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.recordedChunks = [];
    this.mediaRecorder = new MediaRecorder(stream);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.start();
    return stream;
  }

  stopVoiceover() {
    return new Promise((resolve) => {
      if (!this.mediaRecorder) { resolve(null); return; }
      const mr = this.mediaRecorder;
      mr.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: mr.mimeType || 'audio/webm' });
        mr.stream.getTracks().forEach((t) => t.stop());
        this.mediaRecorder = null;
        resolve(blob);
      };
      mr.stop();
    });
  }

  async previewSfx(kind) {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const buf = lookupSfx(kind) ? await synthesizeSfx500(kind, ctx.sampleRate) : await this.generateSfxBuffer(kind);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.masterGain);
    src.start(0);
    return buf;
  }

  async generateSfx500(id) {
    const ctx = this.ensureContext();
    return synthesizeSfx500(id, ctx ? ctx.sampleRate : 44100);
  }

  async previewMusic(style = 'cinematic', seconds = 6) {
    this.stopPreview();
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const buf = await this.generateMusicBuffer(style, seconds);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.masterGain);
    src.start(0);
    this.previewNode = src;
    return buf;
  }

  // Free browser Text-To-Speech preview helper
  speakScript(text, rate = 1.0) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = clamp(rate, 0.7, 1.4);
      u.pitch = 1.0;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  createAudioAssetMeta(name, buffer, folderId = 'audio', type = 'audio') {
    const id = uid('asset');
    this.audioBuffers.set(id, buffer);
    return { id, name, type, folderId, duration: buffer.duration };
  }
}

export const audioEngine = new AudioEngine();
