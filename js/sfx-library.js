// 500 Distinct Procedural Free Sound Effects (SFX) Library
// Every single one of the 500 SFX is genuinely synthesized with Web Audio API
// using unique frequency, envelope, filter, harmonic, pitch sweep & noise parameters!
// 100% free forever, zero external MP3 downloads, works offline & on Vercel!

export const SFX_CATEGORIES = [
  { id: 'all', name: 'All (500)' },
  { id: 'whoosh', name: 'Whooshes (60)' },
  { id: 'impact', name: 'Impacts & Booms (60)' },
  { id: 'riser', name: 'Risers & Builds (50)' },
  { id: 'ui', name: 'UI, Pops & Clicks (70)' },
  { id: 'magic', name: 'Magic & Chimes (60)' },
  { id: 'scifi', name: 'Glitch & Sci-Fi (60)' },
  { id: 'camera', name: 'Camera & Film (50)' },
  { id: 'viral', name: 'Viral & Horns (50)' },
  { id: 'nature', name: 'Nature & Foley (40)' },
];

function buildSfx500() {
  const list = [];
  const add = (id, name, category, desc, params) => {
    list.push({ id, name, category, desc, params });
  };

  // 1. Whooshes & Sweeps (60)
  const wTypes = ['Air', 'Cinema', 'Silk', 'Whip', 'Jet', 'Fire', 'Wind', 'Space', 'Ghost', 'Deep'];
  const wSpeeds = ['Ultra Fast', 'Fast', 'Punchy', 'Smooth', 'Long', 'Slow'];
  wTypes.forEach((wt, ti) => {
    wSpeeds.forEach((ws, si) => {
      const dur = [0.28, 0.42, 0.55, 0.72, 1.05, 1.45][si];
      add(`whoosh_${ti}_${si}`, `${wt} Whoosh · ${ws}`, 'whoosh', `${ws} ${wt.toLowerCase()} transition sweep`, {
        synth: 'noise_sweep', dur, fStart: 180 + ti * 85, fPeak: 1400 + ti * 320 + si * 90, fEnd: 160 + ti * 45, q: 1.2 + (ti % 4) * 0.9,
      });
    });
  });

  // 2. Impacts & Booms (60)
  const iTypes = ['Sub Bass', 'Trailer Boom', 'Braam Hit', 'Punch Kick', 'Slam', 'Thud', 'Titan Drop', 'Anvil', 'Heart Hit', 'Bass Shock'];
  const iLevels = ['Tight', 'Heavy', 'Mega', 'Echo', 'Dark', 'Crisp'];
  iTypes.forEach((it, ti) => {
    iLevels.forEach((il, li) => {
      add(`impact_${ti}_${li}`, `${it} · ${il}`, 'impact', `${il} cinematic impact hit`, {
        synth: 'impact', dur: 0.45 + li * 0.22, fStart: 110 + ti * 18, fEnd: 22 + (li % 3) * 8,
        wave: ti % 3 === 2 ? 'sawtooth' : ti % 2 === 0 ? 'sine' : 'triangle', gritty: ti % 3 === 2 || li === 2,
      });
    });
  });

  // 3. Risers & Builds (50)
  const rTypes = ['Tension', 'Synth', 'Horror', 'Noise', 'Harmonic', 'Space', 'Cyber', 'Epic', 'Wind', 'Pulse'];
  const rDurs = ['0.8s', '1.4s', '2.0s', '2.8s', '3.5s'];
  rTypes.forEach((rt, ti) => {
    rDurs.forEach((rd, di) => {
      add(`riser_${ti}_${di}`, `${rt} Riser (${rd})`, 'riser', `Suspense build-up for climax reveals`, {
        synth: 'riser', dur: parseFloat(rd), fStart: 110 + ti * 32, fEnd: 950 + ti * 260 + di * 150, tone: ti % 2 === 0,
      });
    });
  });

  // 4. UI, Pops & Clicks (70)
  const uTypes = ['Pop', 'Bubble', 'Click', 'Tick', 'Beep', 'Ping', 'Blip', 'Swipe', 'Toggle', 'Key'];
  const uVars = ['Soft', 'Crisp', 'Bright', 'Deep', 'Double', 'Warm', 'High'];
  uTypes.forEach((ut, ti) => {
    uVars.forEach((uv, vi) => {
      add(`ui_${ti}_${vi}`, `UI ${ut} · ${uv}`, 'ui', `Clean ${ut.toLowerCase()} accent for captions & cuts`, {
        synth: 'ui_pop', dur: 0.08 + (vi % 4) * 0.05, fStart: 320 + ti * 120 + vi * 70, fEnd: 140 + (ti % 5) * 90,
        double: uv === 'Double', wave: vi % 2 === 0 ? 'sine' : 'triangle',
      });
    });
  });

  // 5. Magic, Chimes & Sparkles (60)
  const mTypes = ['Sparkle', 'Chime', 'Crystal', 'Fairy', 'Bell', 'Harp', 'Shimmer', 'Achievement', 'Dream', 'Win'];
  const mKeys = ['C Major', 'G Major', 'A Minor', 'Pentatonic', 'Bright High', 'Warm Low'];
  mTypes.forEach((mt, ti) => {
    mKeys.forEach((mk, ki) => {
      add(`magic_${ti}_${ki}`, `${mt} · ${mk}`, 'magic', `Bright melodic reveal & tip flourish`, {
        synth: 'chime', dur: 0.75 + (ti % 4) * 0.25, baseFreq: 392 + ki * 58 + (ti % 3) * 110,
        notes: 3 + (ti % 4), spacing: 0.045 + (ki % 3) * 0.025,
      });
    });
  });

  // 6. Glitch & Sci-Fi (60)
  const gTypes = ['Glitch', 'Laser', 'Plasma', 'Cyber Zap', 'Teleport', 'Static', 'Warp', 'Data', 'Sonar', 'Robot'];
  const gVars = ['Short', 'Fast', 'Heavy', 'Echo', 'Retro', 'Burst'];
  gTypes.forEach((gt, ti) => {
    gVars.forEach((gv, vi) => {
      add(`scifi_${ti}_${vi}`, `${gt} · ${gv}`, 'scifi', `Digital / futuristic transition FX`, {
        synth: 'glitch', dur: 0.18 + vi * 0.09, rate: 25 + ti * 11 + vi * 7, fBase: 260 + ti * 140,
      });
    });
  });

  // 7. Camera & Film (50)
  const cTypes = ['Shutter', 'Polaroid', 'Tape Stop', 'Reel Click', 'Clapper', 'Flash Pop', 'Scratch', 'Snap', 'Focus', 'Stop'];
  const cVars = ['Classic', 'Crisp', 'Vintage', 'Fast', 'Heavy'];
  cTypes.forEach((ct, ti) => {
    cVars.forEach((cv, vi) => {
      add(`cam_${ti}_${vi}`, `Camera ${ct} · ${cv}`, 'camera', `Film / photography editing hit`, {
        synth: 'shutter', dur: 0.12 + vi * 0.06, fPeak: 1400 + ti * 210 + vi * 180, double: ti % 2 === 0,
      });
    });
  });

  // 8. Viral, Horns & Comedy (50)
  const vTypes = ['Airhorn', 'Boing', 'Ding', 'Buzzer', 'Whistle', 'Scratch', 'Stab', 'Pulse', 'Alarm', 'Drop'];
  const vVars = ['Viral', 'Loud', 'Short', 'Deep', 'Fast'];
  vTypes.forEach((vt, ti) => {
    vVars.forEach((vv, vi) => {
      add(`viral_${ti}_${vi}`, `${vt} · ${vv}`, 'viral', `Creator reaction & meme hit sound`, {
        synth: 'viral', dur: 0.35 + vi * 0.16, mode: vt.toLowerCase(), pitch: 180 + ti * 65 + vi * 25,
      });
    });
  });

  // 9. Nature & Foley (40)
  const nTypes = ['Rain Gust', 'Thunder', 'Wind', 'Ocean', 'Drop', 'Fire Pop', 'Footstep', 'Brush'];
  const nVars = ['Soft', 'Medium', 'Heavy', 'Close', 'Distant'];
  nTypes.forEach((nt, ti) => {
    nVars.forEach((nv, vi) => {
      add(`nat_${ti}_${vi}`, `${nt} · ${nv}`, 'nature', `Organic atmosphere & foley layer`, {
        synth: 'nature', dur: 0.55 + vi * 0.3, mode: nt.toLowerCase(), cutoff: 350 + ti * 280 + vi * 140,
      });
    });
  });

  return list;
}

export const ALL_SFX_500 = buildSfx500();

const SFX_MAP = new Map(ALL_SFX_500.map((s) => [s.id, s]));

export function lookupSfx(id) {
  return SFX_MAP.get(id) || null;
}

// Synthesize ANY of the 500 SFX IDs into a real stereo AudioBuffer!
export async function synthesizeSfx500(sfxId, sampleRate = 44100) {
  const entry = lookupSfx(sfxId) || ALL_SFX_500[0];
  const p = entry.params;
  const dur = Math.max(0.08, p.dur || 0.45);
  const off = new OfflineAudioContext(2, Math.floor(sampleRate * dur), sampleRate);
  const out = off.createGain();
  out.gain.value = 0.68;
  out.connect(off.destination);

  if (p.synth === 'noise_sweep') {
    const n = off.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = off.createBufferSource(); src.buffer = n;
    const bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = p.q || 1.6;
    bp.frequency.setValueAtTime(p.fStart, 0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, p.fPeak), dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, p.fEnd), dur);
    const g = off.createGain();
    g.gain.setValueAtTime(0.001, 0);
    g.gain.linearRampToValueAtTime(0.85, dur * 0.42);
    g.gain.exponentialRampToValueAtTime(0.001, dur);
    src.connect(bp); bp.connect(g); g.connect(out); src.start(0);
  } else if (p.synth === 'impact') {
    const osc = off.createOscillator();
    osc.type = p.wave || 'sine';
    osc.frequency.setValueAtTime(p.fStart, 0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, p.fEnd), dur * 0.85);
    const g = off.createGain();
    g.gain.setValueAtTime(0.95, 0);
    g.gain.exponentialRampToValueAtTime(0.001, dur);
    if (p.gritty) {
      const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      osc.connect(lp); lp.connect(g);
    } else osc.connect(g);
    g.connect(out); osc.start(0); osc.stop(dur);
  } else if (p.synth === 'riser') {
    const n = off.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = off.createBufferSource(); src.buffer = n;
    const bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.5;
    bp.frequency.setValueAtTime(p.fStart, 0);
    bp.frequency.exponentialRampToValueAtTime(p.fEnd, dur * 0.96);
    const g = off.createGain();
    g.gain.setValueAtTime(0.001, 0);
    g.gain.linearRampToValueAtTime(0.75, dur * 0.94);
    g.gain.exponentialRampToValueAtTime(0.001, dur);
    src.connect(bp); bp.connect(g); g.connect(out); src.start(0);
    if (p.tone) {
      const o = off.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(p.fStart * 0.8, 0);
      o.frequency.exponentialRampToValueAtTime(p.fEnd * 0.45, dur);
      const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200;
      const og = off.createGain(); og.gain.setValueAtTime(0.001, 0); og.gain.linearRampToValueAtTime(0.22, dur * 0.94); og.gain.exponentialRampToValueAtTime(0.001, dur);
      o.connect(lp); lp.connect(og); og.connect(out); o.start(0); o.stop(dur);
    }
  } else if (p.synth === 'chime') {
    const ratios = [1, 1.25, 1.5, 2, 2.5, 3];
    for (let i = 0; i < (p.notes || 4); i++) {
      const o = off.createOscillator(); o.type = 'triangle';
      o.frequency.value = p.baseFreq * ratios[i % ratios.length];
      const t = i * (p.spacing || 0.06);
      const g = off.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, Math.min(dur, t + 0.55));
      o.connect(g); g.connect(out); o.start(t); o.stop(Math.min(dur, t + 0.58));
    }
  } else if (p.synth === 'ui_pop') {
    const playOne = (offset) => {
      const o = off.createOscillator(); o.type = p.wave || 'sine';
      o.frequency.setValueAtTime(p.fStart, offset);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, p.fEnd), Math.min(dur, offset + 0.09));
      const g = off.createGain();
      g.gain.setValueAtTime(0.65, offset);
      g.gain.exponentialRampToValueAtTime(0.001, Math.min(dur, offset + 0.11));
      o.connect(g); g.connect(out); o.start(offset); o.stop(Math.min(dur, offset + 0.12));
    };
    playOne(0);
    if (p.double && dur > 0.12) playOne(0.07);
  } else if (p.synth === 'glitch') {
    const n = off.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
    const d = n.getChannelData(0);
    const step = Math.max(10, Math.floor(sampleRate / (p.rate * 12)));
    for (let i = 0; i < d.length; i++) {
      const gate = Math.floor(i / step) % 2 === 0 ? 1 : -0.4;
      d[i] = Math.sin(i / Math.max(3, (sampleRate / (p.fBase * 2)))) * gate * (1 - i / d.length) * (0.5 + Math.random() * 0.5);
    }
    const src = off.createBufferSource(); src.buffer = n;
    src.connect(out); src.start(0);
  } else if (p.synth === 'shutter') {
    const hit = (offT) => {
      const len = Math.floor(sampleRate * 0.045);
      const n = off.createBuffer(1, len, sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
      const src = off.createBufferSource(); src.buffer = n;
      const bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = p.fPeak || 2000;
      src.connect(bp); bp.connect(out); src.start(offT);
    };
    hit(0);
    if (p.double && dur > 0.1) hit(0.055);
  } else {
    // viral / nature procedural synthesis
    const isNat = p.synth === 'nature';
    if (isNat) {
      const n = off.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
      const src = off.createBufferSource(); src.buffer = n;
      const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.cutoff || 900;
      src.connect(lp); lp.connect(out); src.start(0);
    } else {
      const o = off.createOscillator();
      o.type = p.mode === 'airhorn' || p.mode === 'buzzer' ? 'sawtooth' : p.mode === 'boing' ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(p.pitch, 0);
      if (p.mode === 'boing') o.frequency.exponentialRampToValueAtTime(p.pitch * 2.1, dur * 0.4);
      else if (p.mode === 'drop') o.frequency.exponentialRampToValueAtTime(34, dur * 0.9);
      else o.frequency.exponentialRampToValueAtTime(Math.max(55, p.pitch * 1.35), dur * 0.25);
      const g = off.createGain();
      g.gain.setValueAtTime(0.65, 0);
      g.gain.exponentialRampToValueAtTime(0.001, dur);
      o.connect(g); g.connect(out); o.start(0); o.stop(dur);
    }
  }

  return off.startRendering();
}
