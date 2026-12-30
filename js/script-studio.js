// Script / Topic -> Full Auto-Produced Video Studio Engine
// 100% Free & Local: turns a single topic, outline, script, or uploaded .txt/.md/.srt/.json
// into a complete multi-track video with scenes, Shot Director camera moves, LUT grades,
// transitions, hook titles, synced captions, Free Music Library bed, timed SFX hit-points,
// chapter markers, .SRT export, Shot List (.md) export, and optional browser TTS voiceover!

import { state, makeClip, pushHistory, emit, setAspectRatio } from './state.js';
import { CAMERA_MOVES, COLOR_LUTS, FX_OVERLAYS, TRANSITIONS, getAllPresets } from './skills-presets.js';
import { FREE_MUSIC_LIBRARY, FREE_SFX_LIBRARY, audioEngine } from './audio-engine.js';
import { PROCEDURAL_THEMES, generateProceduralAsset, generateSkillAsset, generateStarterAudio } from './media-generator.js';
import { BUNDLED_SKILLS_16, getBundledSkill, autoMatchBundledSkill, fetchSkillMarkdown } from './bundled-skills.js';
import { closeModal } from './modals.js';
import { clamp, downloadBlob, escapeHtml, toast, uid } from './utils.js';

export const SCRIPT_PRESETS = [
  // First 16 presets = EVERY real SKILL.md from the user's All Skils folder!
  ...BUNDLED_SKILLS_16.map((sk) => ({
    id: sk.id,
    isBundledSkill: true,
    skillId: sk.id,
    name: sk.name,
    emoji: sk.emoji,
    aspect: sk.aspect,
    wpm: sk.wpm,
    lut: sk.lut,
    musicId: sk.musicId,
    captionStyleId: sk.captionStyleId,
    fx: sk.fx || 'none',
    moves: sk.moves,
    transitions: sk.transitions,
    sfxCycle: sk.sfxCycle,
    captionStyle: 'capcut',
    captionBg: sk.palette[2] || '#00e8c6',
    captionColor: '#ffffff',
    defaultTheme: 'cyberpunk',
    palette: sk.palette,
    skillFile: sk.skillFile,
    desc: sk.desc,
  })),
  {
    id: 'viral-reel',
    name: 'Viral Reels / Shorts',
    emoji: '⚡',
    aspect: '9:16',
    wpm: 165,
    lut: 'teal-orange',
    musicId: 'trap-hype',
    fx: 'glow-pulse',
    moves: ['crash-zoom-in', 'whip-pan', 'speed-ramp', 'orbit-cw', 'crash-zoom-out'],
    transitions: ['flash', 'slide-left', 'zoom-in', 'blur', 'slide-right'],
    sfxCycle: ['impact', 'whoosh', 'glitch', 'pop', 'ding'],
    captionStyle: 'box',
    captionBg: '#00e8c6',
    captionColor: '#06211d',
    defaultTheme: 'cyberpunk',
    desc: 'Fast 9:16 vertical cuts, hook pill, hype beat, punchy zooms & flash SFX.',
  },
  {
    id: 'cinematic-trailer',
    name: 'Cinematic Trailer',
    emoji: '🎬',
    aspect: '21:9',
    wpm: 120,
    lut: 'nolan-steel',
    musicId: 'trailer',
    fx: 'embers',
    moves: ['push-in', 'dolly-zoom', 'crane-rise', 'drone-flyover', 'fpv-dive'],
    transitions: ['fade', 'dissolve', 'flash', 'fade'],
    sfxCycle: ['boom_hit', 'riser', 'impact', 'whoosh', 'bass_drop'],
    captionStyle: 'cinema',
    captionBg: 'rgba(0,0,0,0.72)',
    captionColor: '#f8fafc',
    defaultTheme: 'arctic',
    desc: 'Widescreen anamorphic bars, Nolan steel grade, embers, risers & braam hits.',
  },
  {
    id: 'youtube-explainer',
    name: 'YouTube Explainer',
    emoji: '🎓',
    aspect: '16:9',
    wpm: 145,
    lut: 'clean-broadcast',
    musicId: 'tech-corp',
    fx: 'none',
    moves: ['push-in', 'pan-right', 'truck-left', 'pull-out', 'static'],
    transitions: ['dissolve', 'slide-left', 'dissolve', 'wipe-left'],
    sfxCycle: ['pop', 'whoosh', 'sparkle', 'bell_soft', 'ding'],
    captionStyle: 'lower-third',
    captionBg: '#00d4b8',
    captionColor: '#ffffff',
    defaultTheme: 'studio',
    desc: 'Crisp tech pacing, clean lower thirds, subtitle track, soft UI pops & chimes.',
  },
  {
    id: 'documentary',
    name: 'Documentary Story',
    emoji: '📖',
    aspect: '16:9',
    wpm: 125,
    lut: 'warm-doc',
    musicId: 'ambient-doc',
    fx: 'bokeh',
    moves: ['push-in', 'pull-out', 'pan-left', 'tilt-up', 'crane-rise'],
    transitions: ['fade', 'dissolve'],
    sfxCycle: ['bell_soft', 'whoosh', 'riser', 'sparkle'],
    captionStyle: 'subtitle',
    captionBg: 'rgba(0,0,0,0.72)',
    captionColor: '#fde68a',
    defaultTheme: 'amber',
    desc: 'Emotional measured holds, warm grain, bokeh & reflective ambient score.',
  },
  {
    id: 'product-ad',
    name: 'Product Ad / SaaS Promo',
    emoji: '🚀',
    aspect: '16:9',
    wpm: 155,
    lut: 'cyber-neon',
    musicId: 'upbeat',
    fx: 'light-sweep',
    moves: ['crash-zoom-in', 'orbit-cw', 'truck-right', 'speed-ramp', 'pull-out'],
    transitions: ['zoom-in', 'slide-left', 'flash', 'wipe-left'],
    sfxCycle: ['whoosh', 'sparkle', 'pop', 'impact', 'ding'],
    captionStyle: 'box',
    captionBg: '#7c5cff',
    captionColor: '#ffffff',
    defaultTheme: 'galaxy',
    desc: 'High-converting promo flow: Problem → Solution → Proof → CTA + light sweep.',
  },
  {
    id: 'horror-mystery',
    name: 'Horror / Mystery Story',
    emoji: '🕵️',
    aspect: '16:9',
    wpm: 112,
    lut: 'noir',
    musicId: 'horror',
    fx: 'rain',
    moves: ['dolly-zoom', 'dutch-roll', 'handheld', 'push-in', 'tilt-down'],
    transitions: ['fade', 'blur', 'fade', 'flash'],
    sfxCycle: ['boom_hit', 'riser', 'glitch', 'bass_drop', 'shutter'],
    captionStyle: 'clean',
    captionBg: 'transparent',
    captionColor: '#fda4af',
    defaultTheme: 'horror',
    desc: 'High-contrast Noir grade, rain, Dutch angle tension, suspense drone & hits.',
  },
  {
    id: 'motivation',
    name: 'Motivation / Quotes',
    emoji: '🔥',
    aspect: '9:16',
    wpm: 122,
    lut: 'golden-kodak',
    musicId: 'emotional',
    fx: 'lens-flare',
    moves: ['push-in', 'crane-rise', 'drone-flyover', 'orbit-ccw', 'pull-out'],
    transitions: ['fade', 'dissolve', 'flash'],
    sfxCycle: ['impact', 'riser', 'bell_soft', 'sparkle'],
    captionStyle: 'clean',
    captionBg: 'transparent',
    captionColor: '#fde047',
    defaultTheme: 'sunset',
    desc: 'Inspiring piano score, golden hour LUT, bold centered impact quotes.',
  },
  {
    id: 'travel-vlog',
    name: 'Travel / Lifestyle Vlog',
    emoji: '✈️',
    aspect: '16:9',
    wpm: 140,
    lut: 'golden-kodak',
    musicId: 'acoustic',
    fx: 'lens-flare',
    moves: ['drone-flyover', 'pan-right', 'handheld', 'orbit-cw', 'pull-out'],
    transitions: ['dissolve', 'slide-right', 'wipe-left', 'fade'],
    sfxCycle: ['whoosh', 'shutter', 'pop', 'sparkle', 'ding'],
    captionStyle: 'lower-third',
    captionBg: '#f59e0b',
    captionColor: '#ffffff',
    defaultTheme: 'ocean',
    desc: 'Warm sunny acoustic music, aerial camera sweeps & camera shutter accents.',
  },
];

// Keyword-to-visual theme detector
function detectThemeFromText(text, fallback = 'cyberpunk') {
  const t = String(text || '').toLowerCase();
  if (/horror|ghost|dark|murder|secret|fear|scary|mystery|creep|nightmare|shadow/.test(t)) return 'horror';
  if (/space|galaxy|star|universe|planet|cosmos|nasa|mars|rocket|moon/.test(t)) return 'galaxy';
  if (/ocean|sea|water|wave|beach|island|travel|sky|rain|blue/.test(t)) return 'ocean';
  if (/money|gold|desert|history|ancient|pyramid|empire|war|story|legend|warm|sun/.test(t)) return 'amber';
  if (/ai|tech|code|app|saas|robot|future|cyber|software|neon|tool|digital|gaming/.test(t)) return 'cyberpunk';
  if (/nature|forest|health|calm|mind|green|growth|money|eco|plant|focus/.test(t)) return 'emerald';
  if (/sunset|love|dream|life|motivat|inspire|success|happy|win|hope/.test(t)) return 'sunset';
  if (/cold|ice|arctic|thriller|nolan|time|cinematic|science|winter/.test(t)) return 'arctic';
  if (/minimal|clean|guide|tip|step|lesson|business|corporate|fact/.test(t)) return 'minimal';
  return fallback;
}

// Auto-pick best SKILL.md preset from a topic/script text
export function autoDetectPreset(text) {
  const matched = autoMatchBundledSkill(text);
  if (matched) return matched.id;
  const t = String(text || '').toLowerCase();
  if (/horror|ghost|murder|mystery|scary|haunted|true crime|creepy/.test(t)) return 'horror-mystery';
  if (/product|launch|app|saas|buy|discount|offer|brand|ad |promo|introducing/.test(t)) return 'product-ad';
  if (/quote|never give up|success|discipline|motivat|dream|mindset|winner/.test(t)) return 'motivation';
  if (/travel|trip|vacation|vlog|beach|mountain|explore|city guide/.test(t)) return 'travel-vlog';
  if (/history|documentary|century|civilization|ancient|true story|biography/.test(t)) return 'documentary';
  if (/trailer|coming soon|teaser|epic|battle|cinematic/.test(t)) return 'cinematic-trailer';
  if (/how to|tutorial|guide|explain|step|tools|tips|mistakes|facts|top \d+/.test(t)) return 'youtube-explainer';
  return 'viral-reel';
}

// Expand a short topic line into a full structured 6-scene video script!
function expandTopicToScenes(topic) {
  const clean = topic.trim().replace(/[.!?]+$/, '');
  const upper = clean.toUpperCase();
  const isList = /\b(\d+|top|best|tips|ways|tools|facts|secrets|mistakes)\b/i.test(clean);

  if (isList) {
    return [
      { role: 'HOOK', heading: upper, narration: `Stop scrolling! Here is what nobody tells you about ${clean}.` },
      { role: 'SETUP', heading: 'WHY THIS MATTERS', narration: `Most people get this wrong, and it costs them massive time and results.` },
      { role: 'POINT 1', heading: 'KEY #1 — START SMART', narration: `Focus on the highest-impact step first instead of trying to do everything at once.` },
      { role: 'POINT 2', heading: 'KEY #2 — BUILD MOMENTUM', narration: `Turn the winning move into a repeatable system so progress compounds every day.` },
      { role: 'POINT 3', heading: 'KEY #3 — AVOID THE TRAP', narration: `Cut distractions, keep it simple, and double down on what actually shows results.` },
      { role: 'CTA', heading: 'SAVE & FOLLOW', narration: `Save this video for later and follow for more practical breakdowns on ${clean}!` },
    ];
  }

  return [
    { role: 'HOOK', heading: upper, narration: `Have you ever wondered the real truth behind ${clean}?` },
    { role: 'CONTEXT', heading: 'THE BIG PICTURE', narration: `At first glance it looks simple, but beneath the surface everything changes.` },
    { role: 'CONFLICT', heading: 'THE TURNING POINT', narration: `Here is the hidden challenge that almost everyone overlooks until it is too late.` },
    { role: 'INSIGHT', heading: 'WHAT ACTUALLY WORKS', narration: `When you shift your perspective and take action intentionally, the outcome transforms.` },
    { role: 'CLIMAX', heading: 'THE REVEAL', narration: `That single breakthrough is what separates average results from unforgettable success.` },
    { role: 'OUTRO', heading: 'SHARE YOUR THOUGHTS', narration: `Drop a comment with your take on ${clean}, and subscribe for the next story!` },
  ];
}

// Parse SRT subtitles if user uploads an .srt file
function parseSrtToScenes(srtText) {
  const blocks = srtText.replace(/\r/g, '').trim().split(/\n\n+/);
  const out = [];
  for (const blk of blocks) {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    const tsIdx = lines.findIndex((l) => l.includes('-->'));
    if (tsIdx === -1) continue;
    const [a, b] = lines[tsIdx].split('-->').map((s) => s.trim());
    const toSec = (ts) => {
      const m = ts.match(/(\d+):(\d+):(\d+)[,.](\d+)/);
      if (!m) return 0;
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
    };
    const start = toSec(a);
    const end = toSec(b);
    const text = lines.slice(tsIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;
    out.push({
      role: `LINE ${out.length + 1}`,
      heading: text.split(/\s+/).slice(0, 4).join(' ').toUpperCase(),
      narration: text,
      duration: Math.max(1.5, Math.min(8, end - start || 3)),
    });
  }
  return out;
}

// Universal parser: Topic, Script, Bullet List, Markdown, SRT, CSV, JSON
export function generateScenePlanFromInput(rawInput, presetId = 'viral-reel', opts = {}) {
  const preset = SCRIPT_PRESETS.find((p) => p.id === presetId) || SCRIPT_PRESETS[0];
  const raw = String(rawInput || '').trim();
  const wpm = Number(opts.wpm || preset.wpm || 145);
  const useFolderAssets = opts.useFolderAssets !== false;

  if (!raw) {
    throw new Error('Please enter a topic, paste a script, or upload a script file first.');
  }

  let rawScenes = [];

  // Detect JSON array/object
  if (raw.startsWith('[') || raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const arr = Array.isArray(parsed) ? parsed : (parsed.scenes || parsed.shots || []);
      if (Array.isArray(arr) && arr.length) {
        rawScenes = arr.map((s, i) => ({
          role: s.role || `SCENE ${i + 1}`,
          heading: s.heading || s.title || `SCENE ${i + 1}`,
          narration: s.narration || s.text || s.script || s.caption || String(s),
          duration: Number(s.duration) || null,
        }));
      }
    } catch {}
  }

  // Detect SRT
  if (!rawScenes.length && raw.includes('-->')) {
    rawScenes = parseSrtToScenes(raw);
  }

  // Detect multi-line script / markdown / bullets
  if (!rawScenes.length) {
    const wordCount = raw.split(/\s+/).filter(Boolean).length;
    if (wordCount <= 12 && !raw.includes('\n')) {
      rawScenes = expandTopicToScenes(raw);
    } else {
      const chunks = raw
        .replace(/\r/g, '')
        .split(/\n{2,}|\n(?=(?:#|scene\s*\d+|shot\s*\d+|[-*•]|\d+[.)]))/i)
        .map((c) => c.trim())
        .filter(Boolean);

      const finalChunks = chunks.length >= 2
        ? chunks
        : raw.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

      rawScenes = finalChunks.slice(0, 24).map((ch, idx) => {
        const clean = ch.replace(/^#+\s*/, '').replace(/^[-*•]\s*/, '').replace(/^\d+[.)]\s*/, '').trim();
        const colonIdx = clean.indexOf(':');
        let heading = '';
        let narration = clean;
        if (colonIdx > 1 && colonIdx < 34 && !clean.slice(0, colonIdx).includes('.')) {
          heading = clean.slice(0, colonIdx).replace(/[*_]/g, '').trim().toUpperCase();
          narration = clean.slice(colonIdx + 1).trim() || heading;
        } else {
          heading = clean.split(/\s+/).slice(0, 4).join(' ').replace(/[^\w\s'-]/g, '').toUpperCase() || `SCENE ${idx + 1}`;
        }
        const role = idx === 0 ? 'HOOK' : idx === finalChunks.length - 1 ? 'OUTRO' : `SCENE ${idx + 1}`;
        return { role, heading, narration };
      });
    }
  }

  // Gather candidate uploaded clips from Raw Footage / B-Roll / Assets
  const userAssets = useFolderAssets
    ? state.assets.filter((a) => (a.type === 'video' || a.type === 'image') && !a.procedural)
    : [];

  return rawScenes.map((rs, idx) => {
    const words = (rs.narration || '').split(/\s+/).filter(Boolean).length;
    const estDur = rs.duration || clamp(Math.round(((words / Math.max(80, wpm)) * 60 + 0.8) * 10) / 10, 2.2, 8.0);
    const assignedAsset = userAssets.length ? userAssets[idx % userAssets.length] : null;
    const theme = detectThemeFromText(`${rs.heading} ${rs.narration}`, preset.defaultTheme);
    const isLast = idx === rawScenes.length - 1;
    const sfx = idx === 0 ? preset.sfxCycle[0] : isLast ? 'ding' : preset.sfxCycle[idx % preset.sfxCycle.length];

    return {
      id: uid('sc'),
      index: idx + 1,
      role: rs.role,
      heading: rs.heading,
      narration: rs.narration,
      duration: estDur,
      theme,
      assetId: assignedAsset ? assignedAsset.id : null,
      cameraMove: preset.moves[idx % preset.moves.length],
      transition: idx === 0 ? 'fade' : preset.transitions[idx % preset.transitions.length],
      sfx,
    };
  });
}

// Convert Scene Plan into standard .SRT subtitle file
export function scenesToSrt(scenes) {
  const fmt = (sec) => {
    const s = Math.max(0, sec);
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(Math.floor(s % 60)).padStart(2, '0');
    const ms = String(Math.round((s - Math.floor(s)) * 1000)).padStart(3, '0');
    return `${hh}:${mm}:${ss},${ms}`;
  };
  let cursor = 0;
  return scenes.map((sc, i) => {
    const a = cursor;
    const b = cursor + sc.duration;
    cursor = b;
    return `${i + 1}\n${fmt(a)} --> ${fmt(b)}\n${sc.narration}\n`;
  }).join('\n');
}

// Convert Scene Plan into a Director Shot List (.md) using Shot Director metadata
export function scenesToShotListMarkdown(title, preset, scenes) {
  let cursor = 0;
  const lines = [
    `# Shot List & Director Plan: ${title}`,
    `**Preset:** ${preset.name} | **Aspect:** ${preset.aspect} | **Music:** ${preset.musicId} | **LUT:** ${preset.lut}`,
    '',
    '| # | Time | Role | On-Screen Hook | Narration / Caption | Camera Move | Transition | SFX | Visual Mood |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const sc of scenes) {
    const range = `${cursor.toFixed(1)}s–${(cursor + sc.duration).toFixed(1)}s`;
    cursor += sc.duration;
    lines.push(`| ${sc.index} | ${range} | ${sc.role} | ${sc.heading} | ${sc.narration.replace(/\|/g, '/')} | ${sc.cameraMove} | ${sc.transition} | ${sc.sfx} | ${sc.theme} |`);
  }
  return lines.join('\n');
}

// Build complete multi-track video timeline from the Scene Plan!
export async function buildVideoFromScenePlan(scenes, opts, onProgress = () => {}) {
  const preset = SCRIPT_PRESETS.find((p) => p.id === opts.presetId) || SCRIPT_PRESETS[0];
  const lut = COLOR_LUTS.find((l) => l.id === preset.lut);
  const customSkill = opts.customSkillId ? getAllPresets().find((p) => p.id === opts.customSkillId) : null;

  onProgress({ percent: 8, message: 'Saving Undo safety snapshot…' });
  pushHistory();

  if (opts.matchAspect && preset.aspect) {
    setAspectRatio(preset.aspect);
  }
  if (opts.projectTitle) {
    state.project.title = opts.projectTitle.slice(0, 48);
    const ti = document.getElementById('projectTitleInput');
    if (ti) ti.value = state.project.title;
  }

  state.clips = [];
  state.markers = [];

  onProgress({ percent: 25, message: `Creating ${scenes.length} visual scene plates & camera moves…` });

  let cursor = 0;
  const totalDur = scenes.reduce((sum, s) => sum + Number(s.duration || 3), 0);

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const dur = Math.max(1.2, Number(sc.duration || 3));
    let asset = sc.assetId ? state.assets.find((a) => a.id === sc.assetId) : null;

    if (!asset) {
      if (preset.isBundledSkill && preset.skillId) {
        asset = await generateSkillAsset(preset.skillId, 'broll', `${String(i + 1).padStart(2, '0')}_${preset.shortName || preset.skillId}_${sc.heading.replace(/[^a-z0-9]/gi, '_').slice(0, 14)}.mp4`, dur + 0.5);
      } else {
        asset = await generateProceduralAsset(sc.theme || preset.defaultTheme, 'broll', `${String(i + 1).padStart(2, '0')}_${sc.heading.replace(/[^a-z0-9]/gi, '_').slice(0, 18)}.mp4`, dur + 0.5);
      }
      state.assets.unshift(asset);
    }

    const baseAdj = lut ? { ...lut.adjust, lut: lut.id } : {};
    if (preset.fx && preset.fx !== 'none' && (i % 2 === 0 || preset.id === 'cinematic-trailer' || preset.id === 'horror-mystery')) {
      baseAdj.fxOverlay = preset.fx;
    }
    // Layer optional custom/imported Skill preset on top!
    if (customSkill?.payload?.adjust) Object.assign(baseAdj, customSkill.payload.adjust);
    if (customSkill?.payload?.fxOverlay) baseAdj.fxOverlay = customSkill.payload.fxOverlay;

    // V1 Visual Clip
    state.clips.push(makeClip({
      trackId: 'track_v1',
      assetId: asset.id,
      type: asset.type === 'image' ? 'image' : 'video',
      name: `${i + 1}. ${sc.heading}`,
      start: cursor,
      duration: dur,
      sourceDuration: Math.max(dur, asset.duration || dur),
      procedural: asset.procedural || null,
      cameraMove: customSkill?.payload?.cameraMove || sc.cameraMove || preset.moves[i % preset.moves.length],
      cameraIntensity: preset.id === 'viral-reel' ? 1.25 : 1.0,
      transitionIn: sc.transition || preset.transitions[i % preset.transitions.length],
      transitionInDur: Math.min(0.45, dur * 0.25),
      transitionOut: i === scenes.length - 1 ? 'fade' : 'none',
      transitionOutDur: 0.65,
      adjust: baseAdj,
      volume: 0.4,
    }));

    // Ruler Chapter Marker
    state.markers.push({
      id: uid('mk'),
      time: cursor,
      label: `${sc.role}: ${sc.heading}`,
      color: '#f59e0b',
    });

    // T1 Hook / Chapter Headline
    if (opts.addTitles) {
      const isHookOrLast = i === 0 || i === scenes.length - 1;
      state.clips.push(makeClip({
        trackId: 'track_t1',
        type: 'text',
        name: sc.heading,
        text: sc.heading,
        subText: isHookOrLast ? `${preset.name.toUpperCase()}` : sc.role,
        start: cursor + 0.08,
        duration: Math.min(dur - 0.16, isHookOrLast ? dur : Math.min(2.6, dur)),
        textStyle: isHookOrLast ? preset.captionStyle : 'lower-third',
        textColor: preset.captionColor,
        bgColor: preset.captionBg,
        fontSize: preset.aspect === '9:16' ? 38 : isHookOrLast ? 54 : 32,
        textAnim: preset.id === 'viral-reel' || preset.id === 'product-ad' ? 'pop' : 'slide-up',
        y: preset.aspect === '9:16' ? -240 : isHookOrLast ? -30 : 215,
      }));
    }

    // T2 Synced Bottom Subtitle Caption (uses the SKILL's matching CapCut style when bundled!)
    if (opts.addCaptions && sc.narration) {
      if (!state.tracks.some((t) => t.id === 'track_t2')) {
        state.tracks.splice(1, 0, { id: 'track_t2', name: 'Captions / Subs', badge: 'T2', type: 'text', muted: false, solo: false, hidden: false, locked: false, volume: 1 });
      }
      state.clips.push(makeClip({
        trackId: 'track_t2',
        type: 'text',
        name: `Caption ${i + 1}`,
        text: sc.narration.length > 64 ? sc.narration.slice(0, 62) + '…' : sc.narration,
        start: cursor + 0.05,
        duration: Math.max(0.9, dur - 0.1),
        textStyle: preset.captionStyleId ? 'capcut' : 'subtitle',
        captionStyleId: preset.captionStyleId || null,
        textColor: '#ffffff',
        bgColor: 'rgba(0,0,0,0.72)',
        fontSize: preset.aspect === '9:16' ? 28 : 28,
        textAnim: 'pop',
        y: preset.aspect === '9:16' ? 280 : 280,
      }));
    }

    // A2 Timed SFX Hit-Point
    if (opts.addSfx && sc.sfx && sc.sfx !== 'none') {
      const sfxBuf = await audioEngine.generateSfxBuffer(sc.sfx);
      const meta = audioEngine.createAudioAssetMeta(`SFX_${sc.sfx}_${i + 1}.wav`, sfxBuf, 'sfx', 'sfx');
      state.clips.push(makeClip({
        trackId: 'track_a2',
        assetId: meta.id,
        type: 'sfx',
        name: `SFX: ${sc.sfx}`,
        start: i === 0 ? 0 : Math.max(0, cursor - 0.12),
        duration: Math.min(sfxBuf.duration, Math.max(0.3, dur)),
        sourceDuration: sfxBuf.duration,
        volume: sc.sfx === 'impact' || sc.sfx === 'boom_hit' ? 0.62 : 0.45,
        waveform: Array.from({ length: 28 }, (_, k) => Math.sin((k / 28) * Math.PI) * 0.8 + 0.12),
      }));
    }

    cursor += dur;
    onProgress({ percent: Math.round(25 + ((i + 1) / scenes.length) * 45), message: `Built scene ${i + 1}/${scenes.length}: ${sc.heading}` });
  }

  // A1 Free Music Library Bed (auto-matched + ducked!)
  if (opts.addMusic) {
    const chosenMusicId = opts.musicId && opts.musicId !== 'auto' ? opts.musicId : preset.musicId;
    const mInfo = FREE_MUSIC_LIBRARY.find((m) => m.id === chosenMusicId) || FREE_MUSIC_LIBRARY[0];
    onProgress({ percent: 80, message: `Composing free music track "${mInfo.name}" (${mInfo.bpm} BPM) & auto-ducking…` });
    const musicAsset = await generateStarterAudio(mInfo.id, `${mInfo.name}.wav`, 'audio', Math.max(10, Math.min(90, totalDur + 1.5)));
    state.assets.unshift(musicAsset);
    state.clips.push(makeClip({
      trackId: 'track_a1',
      assetId: musicAsset.id,
      type: 'audio',
      name: `♪ ${mInfo.name}`,
      start: 0,
      duration: Math.min(totalDur, musicAsset.duration),
      sourceDuration: musicAsset.duration,
      waveform: musicAsset.waveform,
      volume: opts.duckMusic ? 0.34 : 0.62,
      fadeIn: 0.6,
      fadeOut: Math.min(2.2, totalDur * 0.2),
    }));
  }

  // Save script & shot list (+ real SKILL.md reference when using one of the 16 bundled skills!)
  let skillNotes = '';
  if (preset.isBundledSkill && preset.skillId) {
    const rawMd = await fetchSkillMarkdown(preset.skillId);
    if (rawMd) skillNotes = `\n\n---\n\n## Bundled Skill Bible (${preset.skillId})\n\n${rawMd.slice(0, 3500)}`;
  }
  const mdPlan = scenesToShotListMarkdown(state.project.title, preset, scenes) + skillNotes;
  const planBlob = new Blob([mdPlan], { type: 'text/markdown' });
  state.assets.unshift({
    id: uid('plan'),
    name: `${(state.project.title || 'script').replace(/[^a-z0-9-_]/gi, '_')}_Plan.md`,
    type: 'image', // displayed nicely in folder list
    folderId: 'scripts',
    duration: totalDur,
    size: planBlob.size,
    url: URL.createObjectURL(planBlob),
    isObjectUrl: true,
    thumbUrl: null,
    textContent: mdPlan,
    createdAt: Date.now(),
  });

  state.playhead = 0;
  state.selectedClipId = state.clips[0]?.id || null;
  onProgress({ percent: 100, message: `✅ Video assembled! ${scenes.length} scenes, ${totalDur.toFixed(1)}s ready to preview & export.` });
  emit('timeline');
  emit('assets');

  if (opts.speakPreview) {
    const fullNarration = scenes.map((s) => s.narration).join('. ');
    audioEngine.speakScript(fullNarration, 1.02);
  }

  return { scenesCount: scenes.length, duration: totalDur, preset: preset.name };
}

// ===== SCRIPT -> VIDEO STUDIO MODAL =====
export function openScriptStudioModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;

  let rawInput = '';
  let presetId = 'video-vox-editorial-explainer';
  let customSkillId = '';
  let musicId = 'auto';
  let wpm = 145;
  let useFolderAssets = true;
  let addTitles = true;
  let addCaptions = true;
  let addSfx = true;
  let addMusic = true;
  let duckMusic = true;
  let matchAspect = true;
  let speakPreview = false;
  let scenes = [];
  let step = 'input'; // 'input' | 'review'

  const render = () => {
    const allCustom = getAllPresets().filter((p) => p.pack === 'custom');
    const curPreset = SCRIPT_PRESETS.find((p) => p.id === presetId) || SCRIPT_PRESETS[0];
    const totalEst = scenes.reduce((s, x) => s + Number(x.duration || 0), 0);

    root.innerHTML = `
      <div class="modal-card wide" style="max-width:1060px;">
        <div class="modal-head">
          <div class="modal-title">📝 Script / Topic → Auto Video Studio <span class="badge-count" style="background:var(--accent-soft);color:var(--accent);">Free · Auto Music + SFX + Scenes</span></div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${step === 'review' ? `<button class="btn-secondary btn-sm" id="ssBackBtn">← Edit Script</button>` : ''}
            <button class="icon-btn" data-close-modal>✕</button>
          </div>
        </div>

        <div class="modal-body" style="padding:14px 16px;">
          ${step === 'input' ? `
            <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:14px;">
              <div>
                <div class="insp-section-title" style="margin-bottom:6px;">
                  <span>1. Upload Topic, Script, Outline or .SRT</span>
                  <div style="display:flex;gap:4px;">
                    <button class="btn-secondary btn-sm" id="ssSampleTopic">Sample Topic</button>
                    <button class="btn-secondary btn-sm" id="ssSampleScript">Sample Script</button>
                    <button class="btn-primary btn-sm" id="ssUploadFile">📄 Upload File</button>
                  </div>
                </div>
                <textarea id="ssInput" class="textarea-input" rows="8" placeholder="Type a short topic (e.g. '5 AI Tools That Save 10 Hours') OR paste your full video script, bullet points, Scene 1: ... or SRT captions!">${escapeHtml(rawInput)}</textarea>
                <input id="ssFileInp" type="file" accept=".txt,.md,.srt,.csv,.json" hidden />

                <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
                  <button class="btn-violet btn-sm" id="ssAutoPickPreset">✨ Auto-Detect Best Preset</button>
                  <span style="font-size:10.5px;color:var(--text-muted);">Detects mood, music genre, LUT color & camera moves automatically.</span>
                </div>

                <div class="insp-section-title" style="margin-top:14px;">3. Free Music Library (Auto-Added & Ducked)</div>
                <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;">
                  <select id="ssMusicSel" class="select-input">
                    <option value="auto" ${musicId === 'auto' ? 'selected' : ''}>✨ Auto-Match Best Free Music (${curPreset.musicId})</option>
                    ${FREE_MUSIC_LIBRARY.map((m) => `<option value="${m.id}" ${musicId === m.id ? 'selected' : ''}>🎵 ${m.name} — ${m.genre} (${m.bpm} BPM · ${m.mood})</option>`).join('')}
                  </select>
                  <button class="btn-secondary btn-sm" id="ssPreviewMusic" title="Preview 6s of selected track">▶ Preview</button>
                </div>

                <div class="insp-section-title">4. Production Controls</div>
                <div class="field-grid-2">
                  <label class="checkbox-row"><span>Use uploaded folder footage first</span><input type="checkbox" id="ssOptFolder" ${useFolderAssets ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Auto-match aspect ratio (${curPreset.aspect})</span><input type="checkbox" id="ssOptAspect" ${matchAspect ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Auto Hook Titles & Lower Thirds</span><input type="checkbox" id="ssOptTitles" ${addTitles ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Auto Synced Bottom Captions</span><input type="checkbox" id="ssOptCaps" ${addCaptions ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Auto SFX Hit-Points (Whoosh/Impact/Ding)</span><input type="checkbox" id="ssOptSfx" ${addSfx ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Auto-add Free Music & Duck Volume</span><input type="checkbox" id="ssOptMusic" ${addMusic ? 'checked' : ''} /></label>
                  <label class="checkbox-row"><span>Read aloud free Voiceover (TTS)</span><input type="checkbox" id="ssOptTts" ${speakPreview ? 'checked' : ''} /></label>
                  <div class="field-row" style="margin:0;">
                    <select id="ssWpm" class="select-input">
                      <option value="115" ${wpm === 115 ? 'selected' : ''}>Pacing: Slow / Dramatic (115 WPM)</option>
                      <option value="145" ${wpm === 145 ? 'selected' : ''}>Pacing: Natural (145 WPM)</option>
                      <option value="175" ${wpm === 175 ? 'selected' : ''}>Pacing: Fast Viral (175 WPM)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <div class="insp-section-title">2. Choose Video Preset</div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;max-height:305px;overflow-y:auto;padding-right:2px;">
                  ${SCRIPT_PRESETS.map((p) => `
                    <div class="style-card ${p.id === presetId ? 'selected' : ''}" data-ss-preset="${p.id}" style="padding:8px 10px;">
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span style="font-size:16px;">${p.emoji}</span>
                        <span class="clip-mini-tag">${p.aspect}</span>
                      </div>
                      <div class="style-card-name" style="font-size:11.5px;margin-top:3px;">${escapeHtml(p.name)}</div>
                      <div class="style-card-desc" style="font-size:10px;">${escapeHtml(p.desc)}</div>
                    </div>
                  `).join('')}
                </div>

                <div class="insp-section-title" style="margin-top:12px;">Optional: Layer Your Imported Skill</div>
                <select id="ssCustomSkill" class="select-input">
                  <option value="">None — use preset defaults</option>
                  ${allCustom.map((c) => `<option value="${c.id}" ${customSkillId === c.id ? 'selected' : ''}>📦 ${escapeHtml(c.name)}</option>`).join('')}
                </select>
                ${!allCustom.length ? `<div style="font-size:10px;color:var(--text-muted);margin-top:4px;">Tip: Import your <code>All Skils</code> folder via ✦ Presets to layer custom skills here too!</div>` : ''}
              </div>
            </div>
          ` : `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
              <div>
                <strong>${curPreset.emoji} ${escapeHtml(curPreset.name)}</strong> · ${scenes.length} Scenes · Est. <strong>${totalEst.toFixed(1)}s</strong> · Free Music: <strong>${musicId === 'auto' ? curPreset.musicId : musicId}</strong>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn-secondary btn-sm" id="ssAddSceneBtn">+ Add Scene</button>
                <button class="btn-secondary btn-sm" id="ssExportSrt">⬇ Export .SRT</button>
                <button class="btn-secondary btn-sm" id="ssExportPlan">⬇ Shot List (.md)</button>
                <button class="btn-secondary btn-sm" id="ssSpeakBtn">🔊 Test Narration</button>
              </div>
            </div>

            <div class="scene-table-wrap">
              ${scenes.map((sc, idx) => `
                <div class="scene-row" data-scene-idx="${idx}">
                  <div class="scene-row-head">
                    <span class="track-badge video">#${idx + 1} · ${escapeHtml(sc.role)}</span>
                    <input class="text-input" data-sf="heading" value="${escapeHtml(sc.heading)}" style="flex:1;padding:3px 6px;font-weight:700;" />
                    <input class="text-input" type="number" step="0.5" min="1" max="15" data-sf="duration" value="${sc.duration}" style="width:62px;padding:3px 6px;text-align:center;" title="Duration (seconds)" />
                    <span style="font-size:10px;color:var(--text-muted);">sec</span>
                    <button class="mini-btn" data-del-scene="${idx}" title="Remove scene" style="color:var(--accent-rose);">✕</button>
                  </div>
                  <textarea class="textarea-input" data-sf="narration" rows="2" style="margin:5px 0;font-size:11px;">${escapeHtml(sc.narration)}</textarea>
                  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
                    <select class="select-input" data-sf="theme" title="Visual plate mood">
                      ${PROCEDURAL_THEMES.map((t) => `<option value="${t.id}" ${sc.theme === t.id ? 'selected' : ''}>🎨 ${t.label}</option>`).join('')}
                    </select>
                    <select class="select-input" data-sf="cameraMove" title="Shot Director camera move">
                      ${CAMERA_MOVES.map((m) => `<option value="${m.id}" ${sc.cameraMove === m.id ? 'selected' : ''}>${m.icon} ${m.name}</option>`).join('')}
                    </select>
                    <select class="select-input" data-sf="transition" title="Transition">
                      ${TRANSITIONS.map((t) => `<option value="${t.id}" ${sc.transition === t.id ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}
                    </select>
                    <select class="select-input" data-sf="sfx" title="Sound effect hit">
                      <option value="none" ${sc.sfx === 'none' ? 'selected' : ''}>🔇 No SFX</option>
                      ${FREE_SFX_LIBRARY.map((s) => `<option value="${s.id}" ${sc.sfx === s.id ? 'selected' : ''}>🔊 ${s.name}</option>`).join('')}
                    </select>
                  </div>
                </div>
              `).join('')}
            </div>

            <div id="ssBuildProgress" class="hidden" style="margin-top:10px;">
              <div class="progress-track"><div class="progress-fill" id="ssBuildFill"></div></div>
              <div class="log-box" id="ssBuildLog" style="max-height:110px;"></div>
            </div>
          `}
        </div>

        <div class="modal-foot" style="justify-content:space-between;">
          <span style="font-size:11px;color:var(--text-muted);">Saves Script & Shot List automatically inside your <strong>📜 Scripts & Plans</strong> folder.</span>
          <div style="display:flex;gap:8px;">
            <button class="btn-secondary" data-close-modal>Cancel</button>
            ${step === 'input'
              ? `<button class="btn-primary" id="ssPlanBtn">Review Scene Plan →</button>
                 <button class="cta-auto-edit" id="ssQuickBuildBtn">🚀 Generate Full Video Now</button>`
              : `<button class="cta-auto-edit" id="ssBuildNowBtn">🚀 Build Full Video on Timeline</button>`}
          </div>
        </div>
      </div>
    `;

    root.classList.remove('hidden');
    root.onclick = (e) => { if (e.target === root) { audioEngine.stopPreview(); audioEngine.stopSpeech(); closeModal(); } };
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => {
      audioEngine.stopPreview(); audioEngine.stopSpeech(); closeModal();
    }));

    const syncInputOpts = () => {
      const inp = root.querySelector('#ssInput');
      if (inp) rawInput = inp.value;
      const ms = root.querySelector('#ssMusicSel'); if (ms) musicId = ms.value;
      const cs = root.querySelector('#ssCustomSkill'); if (cs) customSkillId = cs.value;
      const wp = root.querySelector('#ssWpm'); if (wp) wpm = Number(wp.value);
      const g = (id, cur) => { const el = root.querySelector(id); return el ? el.checked : cur; };
      useFolderAssets = g('#ssOptFolder', useFolderAssets);
      matchAspect = g('#ssOptAspect', matchAspect);
      addTitles = g('#ssOptTitles', addTitles);
      addCaptions = g('#ssOptCaps', addCaptions);
      addSfx = g('#ssOptSfx', addSfx);
      addMusic = g('#ssOptMusic', addMusic);
      speakPreview = g('#ssOptTts', speakPreview);
    };

    if (step === 'input') {
      root.querySelector('#ssInput')?.addEventListener('input', (e) => { rawInput = e.target.value; });
      root.querySelectorAll('[data-ss-preset]').forEach((el) => el.addEventListener('click', () => {
        syncInputOpts();
        presetId = el.dataset.ssPreset;
        render();
      }));
      root.querySelector('#ssSampleTopic')?.addEventListener('click', () => {
        rawInput = '5 Free AI Tools That Save Creators 10 Hours Every Week';
        presetId = autoDetectPreset(rawInput);
        render();
      });
      root.querySelector('#ssSampleScript')?.addEventListener('click', () => {
        rawInput = `HOOK: Most creators waste 4 hours editing a single video.\n\nTHE PROBLEM: Between cutting silence, picking music, adding SFX, and styling captions, your energy disappears.\n\nTHE SOLUTION: Paste your topic or script into CutFlow Studio, select a preset, and let the engine build every scene automatically.\n\nPRO TIP: Drop your real raw clips into the Raw Footage folder first so it maps your footage onto every beat!\n\nCTA: Hit export and share your next viral video in minutes!`;
        presetId = 'viral-reel';
        render();
      });
      root.querySelector('#ssUploadFile')?.addEventListener('click', () => root.querySelector('#ssFileInp')?.click());
      root.querySelector('#ssFileInp')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        rawInput = await f.text();
        presetId = autoDetectPreset(rawInput);
        toast(`Loaded "${f.name}" — auto-selected "${presetId}" preset!`, 'violet');
        render();
      });
      root.querySelector('#ssAutoPickPreset')?.addEventListener('click', () => {
        syncInputOpts();
        if (!rawInput.trim()) { toast('Enter a topic or script first.', 'amber'); return; }
        presetId = autoDetectPreset(rawInput);
        toast(`Auto-selected preset: ${SCRIPT_PRESETS.find((p) => p.id === presetId)?.name}`, 'violet');
        render();
      });
      root.querySelector('#ssPreviewMusic')?.addEventListener('click', async () => {
        syncInputOpts();
        const mid = musicId === 'auto' ? curPreset.musicId : musicId;
        await audioEngine.previewMusic(mid, 6);
        toast(`Previewing "${mid}" from Free Music Library…`);
      });

      root.querySelector('#ssPlanBtn')?.addEventListener('click', () => {
        syncInputOpts();
        try {
          scenes = generateScenePlanFromInput(rawInput, presetId, { wpm, useFolderAssets });
          step = 'review';
          render();
        } catch (err) {
          toast(err.message, 'amber');
        }
      });

      root.querySelector('#ssQuickBuildBtn')?.addEventListener('click', async () => {
        syncInputOpts();
        try {
          scenes = generateScenePlanFromInput(rawInput, presetId, { wpm, useFolderAssets });
          step = 'review';
          render();
          // Auto-trigger build right after showing storyboard progress!
          setTimeout(() => root.querySelector('#ssBuildNowBtn')?.click(), 60);
        } catch (err) {
          toast(err.message, 'amber');
        }
      });
    } else {
      root.querySelector('#ssBackBtn')?.addEventListener('click', () => { step = 'input'; render(); });
      root.querySelectorAll('.scene-row').forEach((row) => {
        const idx = Number(row.dataset.sceneIdx);
        row.querySelectorAll('[data-sf]').forEach((field) => {
          field.addEventListener('change', () => {
            const k = field.dataset.sf;
            scenes[idx][k] = k === 'duration' ? Math.max(1, Number(field.value) || 3) : field.value;
          });
        });
      });
      root.querySelectorAll('[data-del-scene]').forEach((b) => b.addEventListener('click', () => {
        scenes.splice(Number(b.dataset.delScene), 1);
        render();
      }));
      root.querySelector('#ssAddSceneBtn')?.addEventListener('click', () => {
        scenes.push({
          id: uid('sc'), index: scenes.length + 1, role: `SCENE ${scenes.length + 1}`,
          heading: 'NEW BEAT', narration: 'Add your narration or caption line here.',
          duration: 3.0, theme: curPreset.defaultTheme, assetId: null,
          cameraMove: 'push-in', transition: 'dissolve', sfx: 'whoosh',
        });
        render();
      });
      root.querySelector('#ssExportSrt')?.addEventListener('click', () => {
        downloadBlob(new Blob([scenesToSrt(scenes)], { type: 'text/plain' }), `${(state.project.title || 'captions')}.srt`);
        toast('Exported .SRT subtitles!');
      });
      root.querySelector('#ssExportPlan')?.addEventListener('click', () => {
        downloadBlob(new Blob([scenesToShotListMarkdown(state.project.title || 'Video', curPreset, scenes)], { type: 'text/markdown' }), `${(state.project.title || 'shot-list')}.md`);
        toast('Exported Shot List (.md)!');
      });
      root.querySelector('#ssSpeakBtn')?.addEventListener('click', () => {
        audioEngine.speakScript(scenes.map((s) => s.narration).join('. '), 1.0);
        toast('Reading narration aloud with free browser TTS…');
      });

      root.querySelector('#ssBuildNowBtn')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        audioEngine.stopPreview();
        const prog = root.querySelector('#ssBuildProgress');
        const fill = root.querySelector('#ssBuildFill');
        const log = root.querySelector('#ssBuildLog');
        prog?.classList.remove('hidden');
        try {
          const titleGuess = (scenes[0]?.heading || 'Auto Video').slice(0, 32);
          const res = await buildVideoFromScenePlan(scenes, {
            presetId, customSkillId, musicId, matchAspect,
            addTitles, addCaptions, addSfx, addMusic, duckMusic, speakPreview,
            projectTitle: titleGuess,
          }, ({ percent, message }) => {
            if (fill) fill.style.width = `${percent}%`;
            if (log) { log.innerHTML += `<div>› ${escapeHtml(message)}</div>`; log.scrollTop = log.scrollHeight; }
          });
          toast(`🎬 Done! Built ${res.scenesCount} scenes (${res.duration.toFixed(1)}s) with Music & SFX! Press Space to play.`);
          setTimeout(() => closeModal(), 700);
        } catch (err) {
          toast(err.message, 'error');
          btn.disabled = false;
        }
      });
    }
  };

  render();
}
