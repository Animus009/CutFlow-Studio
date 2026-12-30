// Complete All-Skills Presets Library for CutFlow Studio
// Includes: Shot Director (22 camera moves), Still-to-Film (LUTs & 2.5D),
// REA Video Breakdown (pacing blueprints), Three.js 3D/FX Studio,
// Watch & QA, and Custom Imported Skills Pack support!

import { clamp, easeInOutCubic, easeOutQuart, lerp, uid } from './utils.js';
import { kvGet, kvSet } from './storage.js';
import { state, makeClip, pushHistory, emit, getSelectedClip } from './state.js';
import { BUNDLED_SKILLS_16 } from './bundled-skills.js';

export const SKILL_PACKS = [
  { id: 'all', name: 'All Skills', icon: '✦' },
  { id: 'channel-skills', name: '16 Style Skills', icon: '📺' },
  { id: 'shot-director', name: 'Shot Director', icon: '🎬' },
  { id: 'still-to-film', name: 'Still-to-Film', icon: '🖼️' },
  { id: 'rea-video', name: 'REA Video', icon: '🔍' },
  { id: 'threejs-fx', name: 'Three.js 3D FX', icon: '🧊' },
  { id: 'watch-qa', name: 'Watch & QA', icon: '👁️' },
  { id: 'custom', name: 'My Skills', icon: '📦' },
];

// 22 Shot Director Camera Moves — mathematically executed on every preview & export frame!
export const CAMERA_MOVES = [
  { id: 'static', name: 'Static Lock', icon: '🔒', desc: 'Tripod locked-off frame, zero drift.', category: 'shot-director' },
  { id: 'push-in', name: 'Slow Push In', icon: '↗️', desc: 'Gradual dolly forward to build tension and focus.', category: 'shot-director' },
  { id: 'pull-out', name: 'Dolly Pull Out', icon: '↙️', desc: 'Slow pull back revealing surrounding environment.', category: 'shot-director' },
  { id: 'pan-left', name: 'Pan Left', icon: '⬅️', desc: 'Smooth horizontal camera sweep toward the left.', category: 'shot-director' },
  { id: 'pan-right', name: 'Pan Right', icon: '➡️', desc: 'Smooth horizontal camera sweep toward the right.', category: 'shot-director' },
  { id: 'tilt-up', name: 'Tilt Up', icon: '⬆️', desc: 'Vertical reveal rising from ground to sky.', category: 'shot-director' },
  { id: 'tilt-down', name: 'Tilt Down', icon: '⬇️', desc: 'Vertical descending reveal onto subject.', category: 'shot-director' },
  { id: 'truck-left', name: 'Truck Left', icon: '◀️', desc: 'Lateral dolly glide left with subtle zoom parallax.', category: 'shot-director' },
  { id: 'truck-right', name: 'Truck Right', icon: '▶️', desc: 'Lateral dolly glide right with subtle zoom parallax.', category: 'shot-director' },
  { id: 'crane-rise', name: 'Crane Rise', icon: '🏗️', desc: 'Epic vertical lift pulling slightly wide.', category: 'shot-director' },
  { id: 'pedestal-drop', name: 'Pedestal Drop', icon: '⏬', desc: 'Low hero drop for dramatic entrance.', category: 'shot-director' },
  { id: 'orbit-cw', name: 'Orbit CW', icon: '🔄', desc: 'Gentle arc orbiting clockwise around subject.', category: 'shot-director' },
  { id: 'orbit-ccw', name: 'Orbit CCW', icon: '🔃', desc: 'Gentle arc orbiting counter-clockwise.', category: 'shot-director' },
  { id: 'whip-pan', name: 'Whip Pan Entry', icon: '💨', desc: 'Fast kinetic whip arrival settling on subject.', category: 'shot-director' },
  { id: 'crash-zoom-in', name: 'Crash Zoom In', icon: '💥', desc: 'Punchy rapid zoom for hooks & comedic beats.', category: 'shot-director' },
  { id: 'crash-zoom-out', name: 'Crash Zoom Out', icon: '🎯', desc: 'Explosive reveal pulling out fast then settling.', category: 'shot-director' },
  { id: 'dolly-zoom', name: 'Dolly Zoom (Vertigo)', icon: '🌀', desc: 'Nolan/Hitchcock tension breathing warp pulse.', category: 'shot-director' },
  { id: 'handheld', name: 'Handheld Drift', icon: '📹', desc: 'Natural documentary breathing camera sway.', category: 'shot-director' },
  { id: 'drone-flyover', name: 'Drone Flyover', icon: '🛸', desc: 'Sweeping aerial push with subtle bank tilt.', category: 'shot-director' },
  { id: 'fpv-dive', name: 'FPV Dive', icon: '🦅', desc: 'High-energy swooping dive with roll ease-out.', category: 'shot-director' },
  { id: 'dutch-roll', name: 'Dutch Angle Roll', icon: '📐', desc: 'Uneasy slow roll angle for dramatic thrillers.', category: 'shot-director' },
  { id: 'speed-ramp', name: 'Speed Ramp Punch', icon: '⚡', desc: 'Slow glide accelerating into a kinetic zoom beat.', category: 'shot-director' },
];

export function computeCameraTransform(moveId, progress, intensity = 1) {
  const p = clamp(progress, 0, 1);
  const e = easeInOutCubic(p);
  const k = clamp(intensity, 0.2, 2.5);
  let scale = 1;
  let dx = 0; // fraction of frame width
  let dy = 0; // fraction of frame height
  let rot = 0; // degrees

  switch (moveId) {
    case 'push-in': scale = lerp(1.0, 1.0 + 0.16 * k, e); break;
    case 'pull-out': scale = lerp(1.0 + 0.18 * k, 1.0, e); break;
    case 'pan-left': scale = 1.0 + 0.12 * k; dx = lerp(0.05 * k, -0.05 * k, e); break;
    case 'pan-right': scale = 1.0 + 0.12 * k; dx = lerp(-0.05 * k, 0.05 * k, e); break;
    case 'tilt-up': scale = 1.0 + 0.12 * k; dy = lerp(0.05 * k, -0.05 * k, e); break;
    case 'tilt-down': scale = 1.0 + 0.12 * k; dy = lerp(-0.05 * k, 0.05 * k, e); break;
    case 'truck-left': scale = lerp(1.06, 1.06 + 0.09 * k, e); dx = lerp(0.055 * k, -0.055 * k, e); break;
    case 'truck-right': scale = lerp(1.06, 1.06 + 0.09 * k, e); dx = lerp(-0.055 * k, 0.055 * k, e); break;
    case 'crane-rise': scale = lerp(1.18 * (0.94 + 0.06 * k), 1.03, e); dy = lerp(0.05 * k, -0.04 * k, e); break;
    case 'pedestal-drop': scale = lerp(1.04, 1.04 + 0.14 * k, e); dy = lerp(-0.05 * k, 0.04 * k, e); break;
    case 'orbit-cw':
      scale = 1.08 + 0.05 * k;
      dx = Math.sin(e * Math.PI) * 0.04 * k;
      rot = lerp(-2.2 * k, 2.2 * k, e);
      break;
    case 'orbit-ccw':
      scale = 1.08 + 0.05 * k;
      dx = -Math.sin(e * Math.PI) * 0.04 * k;
      rot = lerp(2.2 * k, -2.2 * k, e);
      break;
    case 'whip-pan': {
      const w = easeOutQuart(clamp(p / 0.35, 0, 1));
      scale = 1.12;
      dx = lerp(-0.28 * k, 0, w);
      rot = lerp(-4 * k, 0, w);
      break;
    }
    case 'crash-zoom-in': {
      const z = easeOutQuart(clamp(p / 0.3, 0, 1));
      scale = lerp(1.0, 1.0 + 0.28 * k, z) + p * 0.04 * k;
      break;
    }
    case 'crash-zoom-out': {
      const z = easeOutQuart(clamp(p / 0.32, 0, 1));
      scale = lerp(1.0 + 0.32 * k, 1.02, z);
      break;
    }
    case 'dolly-zoom':
      scale = 1.0 + (0.09 + Math.sin(p * Math.PI) * 0.14) * k;
      dy = Math.sin(p * Math.PI) * -0.015 * k;
      break;
    case 'handheld':
      scale = 1.05 + 0.03 * k;
      dx = (Math.sin(p * 11.3) * 0.008 + Math.sin(p * 23.1) * 0.004) * k;
      dy = (Math.cos(p * 9.7) * 0.007 + Math.sin(p * 17.5) * 0.003) * k;
      rot = Math.sin(p * 7.4) * 0.7 * k;
      break;
    case 'drone-flyover':
      scale = lerp(1.02, 1.02 + 0.2 * k, e);
      dy = lerp(0.03 * k, -0.03 * k, e);
      rot = Math.sin(p * Math.PI) * 2.1 * k;
      break;
    case 'fpv-dive': {
      const d = easeOutQuart(p);
      scale = lerp(1.32, 1.04, d);
      dy = lerp(-0.08 * k, 0.02 * k, d);
      rot = lerp(7 * k, 0, d);
      break;
    }
    case 'dutch-roll':
      scale = 1.12 + 0.06 * k;
      rot = lerp(-5.5 * k, 4.5 * k, e);
      break;
    case 'speed-ramp': {
      const ramp = p < 0.7 ? p * 0.35 : 0.245 + Math.pow((p - 0.7) / 0.3, 2.1) * 0.755;
      scale = lerp(1.0, 1.0 + 0.26 * k, ramp);
      break;
    }
    default: break;
  }
  return { scale, dx, dy, rot };
}

// Color Grading LUTs (Still-to-Film Skill)
export const COLOR_LUTS = [
  { id: 'none', name: 'Original (No LUT)', swatch: 'linear-gradient(135deg,#64748b,#94a3b8)', adjust: {} },
  { id: 'teal-orange', name: 'Teal & Orange Blockbuster', swatch: 'linear-gradient(135deg,#0e7490,#ea580c)', adjust: { contrast: 118, saturation: 118, temperature: 12, vignette: 24, brightness: 102 } },
  { id: 'nolan-steel', name: 'Nolan Cold Steel', swatch: 'linear-gradient(135deg,#0f172a,#475569,#93c5fd)', adjust: { contrast: 126, saturation: 72, temperature: -24, exposure: -3, vignette: 35, grain: 14, letterbox: 100 } },
  { id: 'golden-kodak', name: 'Golden Hour Kodak', swatch: 'linear-gradient(135deg,#7c2d12,#f59e0b,#fef08a)', adjust: { contrast: 108, saturation: 122, temperature: 28, brightness: 105, grain: 16, vignette: 18 } },
  { id: 'noir', name: 'Classic Film Noir', swatch: 'linear-gradient(135deg,#000,#525252,#e5e5e5)', adjust: { contrast: 145, saturation: 0, brightness: 98, vignette: 48, grain: 28 } },
  { id: 'cyber-neon', name: 'Cyberpunk Neon', swatch: 'linear-gradient(135deg,#3b0764,#ec4899,#06b6d4)', adjust: { contrast: 124, saturation: 145, temperature: -14, tint: 22, vignette: 26 } },
  { id: 'warm-doc', name: 'Warm Documentary', swatch: 'linear-gradient(135deg,#451a03,#a16207,#fde68a)', adjust: { contrast: 108, saturation: 94, temperature: 14, brightness: 102, grain: 12 } },
  { id: 'vhs-90s', name: 'Vintage 90s VHS', swatch: 'linear-gradient(135deg,#312e81,#c084fc,#fb7185)', adjust: { contrast: 96, saturation: 85, tint: 12, blur: 0.6, grain: 32, fxOverlay: 'scanlines' } },
  { id: 'moody-emerald', name: 'Moody Emerald', swatch: 'linear-gradient(135deg,#022c22,#059669,#6ee7b7)', adjust: { contrast: 118, saturation: 92, temperature: -12, tint: -16, vignette: 30 } },
  { id: 'bleach-bypass', name: 'Bleach Bypass', swatch: 'linear-gradient(135deg,#1f2937,#6b7280,#d1d5db)', adjust: { contrast: 138, saturation: 55, brightness: 103, grain: 20 } },
  { id: 'clean-broadcast', name: 'Clean Broadcast Pro', swatch: 'linear-gradient(135deg,#0ea5e9,#e0f2fe)', adjust: { contrast: 106, saturation: 108, brightness: 105, temperature: 3, vignette: 6 } },
];

// Three.js / WebGL-inspired Real-Time FX Overlays
export const FX_OVERLAYS = [
  { id: 'none', name: 'None', icon: '○', desc: 'Clean un-effected frame' },
  { id: 'embers', name: 'Floating Embers', icon: '🔥', desc: 'Rising glowing sparks & atmospheric dust' },
  { id: 'starfield', name: 'Starfield Drift', icon: '✨', desc: '3D parallax cosmic starfield particles' },
  { id: 'lens-flare', name: 'Anamorphic Flare', icon: '🌟', desc: 'Horizontal cinema blue/gold light streak' },
  { id: 'bokeh', name: 'Soft Bokeh Lights', icon: '🫧', desc: 'Warm dreamy floating bokeh circles' },
  { id: 'rain', name: 'Cinematic Rain', icon: '🌧️', desc: 'Diagonal falling rain streaks' },
  { id: 'scanlines', name: 'VHS Scanlines', icon: '📺', desc: 'Retro CRT horizontal scanlines & glow' },
  { id: 'light-sweep', name: 'Neon Light Sweep', icon: '🌈', desc: 'Animated diagonal prism gleam sweep' },
  { id: 'glow-pulse', name: 'Energy Glow Pulse', icon: '💫', desc: 'Rhythmic pulsing edge aura for music beats' },
  { id: 'chroma-split', name: 'RGB Chromatic Fringe', icon: '🪩', desc: 'Stylized cyan/magenta edge aberration vibe' },
];

// Transitions
export const TRANSITIONS = [
  { id: 'none', name: 'None (Hard Cut)', icon: '│' },
  { id: 'fade', name: 'Fade Black', icon: '◐' },
  { id: 'dissolve', name: 'Cross Dissolve', icon: '◩' },
  { id: 'flash', name: 'White Flash', icon: '⚡' },
  { id: 'slide-left', name: 'Slide Left', icon: '⬅' },
  { id: 'slide-right', name: 'Slide Right', icon: '➡' },
  { id: 'slide-up', name: 'Slide Up', icon: '⬆' },
  { id: 'wipe-left', name: 'Linear Wipe', icon: '◫' },
  { id: 'zoom-in', name: 'Zoom Punch', icon: '⊕' },
  { id: 'blur', name: 'Whip Blur', icon: '≋' },
];

// Text Title & Lower-Third Templates
export const TITLE_TEMPLATES = [
  { id: 'hero-title', name: 'Hero Title', style: 'clean', text: 'CINEMATIC STORY', subText: 'DIRECTED IN CUTFLOW', fontSize: 64, anim: 'zoom', textColor: '#ffffff', bgColor: 'transparent' },
  { id: 'lower-third', name: 'Pro Lower Third', style: 'lower-third', text: 'ALEX RIVERA', subText: 'Creative Director · Studio', fontSize: 34, anim: 'slide-up', textColor: '#ffffff', bgColor: '#00d4b8' },
  { id: 'hook-caption', name: 'Viral Hook Pill', style: 'box', text: 'WAIT FOR THE REVEAL 👀', subText: '', fontSize: 44, anim: 'pop', textColor: '#081214', bgColor: '#00e8c6' },
  { id: 'neon-glow', name: 'Neon Cyber Title', style: 'neon', text: 'NIGHT CITY', subText: '2026 REEL', fontSize: 62, anim: 'fade', textColor: '#38f9ff', bgColor: 'transparent' },
  { id: 'cinema-chapter', name: 'Chapter Card', style: 'cinema', text: 'CHAPTER 01', subText: 'THE BEGINNING', fontSize: 46, anim: 'fade', textColor: '#f8fafc', bgColor: 'rgba(0,0,0,0.65)' },
  { id: 'subtitle', name: 'Clean Subtitle', style: 'subtitle', text: 'Auto-generated caption text goes here', subText: '', fontSize: 30, anim: 'fade', textColor: '#ffffff', bgColor: 'rgba(0,0,0,0.68)' },
  { id: 'subscribe-cta', name: 'Subscribe Badge', style: 'box', text: 'SUBSCRIBE & LIKE', subText: '', fontSize: 32, anim: 'pop', textColor: '#ffffff', bgColor: '#f43f5e' },
  { id: 'bold-impact', name: 'Impact Yellow', style: 'clean', text: 'UNSTOPPABLE', subText: '', fontSize: 72, anim: 'pop', textColor: '#fde047', bgColor: 'transparent' },
];

// Stickers & Elements
export const ELEMENTS = [
  { id: 'el-fire', name: 'Fire Pop', emoji: '🔥', color: '#f97316' },
  { id: 'el-star', name: 'Sparkle Star', emoji: '⭐', color: '#facc15' },
  { id: 'el-rec', name: 'REC Badge', emoji: '🔴 REC', color: '#ef4444' },
  { id: 'el-arrow', name: 'Callout Arrow', emoji: '➜', color: '#00e8c6' },
  { id: 'el-check', name: 'Verified', emoji: '✅', color: '#10b981' },
  { id: 'el-heart', name: 'Heart Burst', emoji: '❤️', color: '#f43f5e' },
  { id: 'el-bolt', name: 'Lightning', emoji: '⚡', color: '#38bdf8' },
  { id: 'el-crown', name: 'Top Pick', emoji: '👑', color: '#fbbf24' },
];

// REA Video Pacing Blueprints (Restructure timeline rhythm!)
export const REA_BLUEPRINTS = [
  {
    id: 'rea-hook-reveal',
    name: '3s Hook → Fast Cut → Reveal',
    pack: 'rea-video',
    icon: '🪝',
    desc: 'Classic viral retention structure: punchy 1.8s opener, escalating cuts, slow-mo reveal.',
    durations: [1.8, 1.4, 1.2, 2.2, 3.8],
    moves: ['crash-zoom-in', 'whip-pan', 'speed-ramp', 'push-in', 'pull-out'],
    transitions: ['flash', 'slide-left', 'zoom-in', 'dissolve', 'fade'],
    hookText: 'STOP SCROLLING — WATCH THIS',
  },
  {
    id: 'rea-story-arc',
    name: 'Nolan Story Arc Build',
    pack: 'rea-video',
    icon: '⏳',
    desc: 'Converging timeline tension: measured openings speeding up into a climax hold.',
    durations: [4.5, 3.2, 2.0, 1.3, 4.2],
    moves: ['push-in', 'dolly-zoom', 'handheld', 'crash-zoom-in', 'crane-rise'],
    transitions: ['fade', 'dissolve', 'flash', 'fade', 'fade'],
    hookText: 'ACT I — THE SETUP',
  },
  {
    id: 'rea-montage-burst',
    name: 'High-Energy Montage',
    pack: 'rea-video',
    icon: '🔥',
    desc: 'Tight rhythmic 1.6s cuts with whip pans & neon glow pulse for reels & promos.',
    durations: [1.6, 1.6, 1.6, 1.6, 2.4],
    moves: ['whip-pan', 'crash-zoom-in', 'orbit-cw', 'fpv-dive', 'crash-zoom-out'],
    transitions: ['flash', 'slide-right', 'zoom-in', 'blur', 'fade'],
    hookText: 'HIGHLIGHTS 2026',
  },
  {
    id: 'rea-magic-reveal',
    name: 'Magic Reveal / Twist Cut',
    pack: 'rea-video',
    icon: '🪄',
    desc: 'Slow anticipation hold → flash impact → smooth reveal payoff.',
    durations: [3.6, 1.1, 4.0, 2.5],
    moves: ['push-in', 'dolly-zoom', 'crash-zoom-out', 'orbit-ccw'],
    transitions: ['fade', 'flash', 'dissolve', 'fade'],
    hookText: 'BEFORE → AFTER',
  },
];

// Build unified catalog of ALL built-in presets
export function getAllBuiltInPresets() {
  const list = [];

  // All 16 Bundled YouTube Channel SKILL.md styles (pre-installed for everyone!)
  for (const sk of BUNDLED_SKILLS_16) {
    const lutObj = COLOR_LUTS.find((x) => x.id === sk.lut);
    list.push({
      id: `ch_${sk.id}`,
      pack: 'channel-skills',
      kind: 'channelSkill',
      name: sk.name,
      icon: sk.emoji,
      swatch: `linear-gradient(135deg, ${sk.palette[0]} 0%, ${sk.palette[1]} 55%, ${sk.palette[2]} 100%)`,
      desc: sk.desc,
      skillFile: sk.skillFile,
      payload: {
        skillId: sk.id,
        cameraMove: sk.moves[0],
        lut: sk.lut,
        adjust: { ...(lutObj?.adjust || {}), fxOverlay: sk.fx || 'none' },
        transitionIn: sk.transitions[0],
        transitionInDur: 0.45,
      },
    });
  }

  for (const m of CAMERA_MOVES) {
    list.push({
      id: `cam_${m.id}`,
      pack: 'shot-director',
      kind: 'cameraMove',
      name: m.name,
      icon: m.icon,
      desc: m.desc,
      payload: { cameraMove: m.id, cameraIntensity: 1 },
    });
  }

  for (const l of COLOR_LUTS) {
    if (l.id === 'none') continue;
    list.push({
      id: `lut_${l.id}`,
      pack: 'still-to-film',
      kind: 'lut',
      name: l.name,
      icon: '🎨',
      swatch: l.swatch,
      desc: 'Film-finish color grade & tone preset.',
      payload: { lut: l.id, adjust: l.adjust },
    });
  }

  // Still-to-Film 2.5D animatic combos
  list.push(
    {
      id: 'stf_kenburns',
      pack: 'still-to-film',
      kind: 'combo',
      name: '2.5D Parallax Push',
      icon: '🖼️',
      desc: 'Smooth slow push + warm Kodak grade + subtle film grain + vignette.',
      payload: { cameraMove: 'push-in', cameraIntensity: 1.1, adjust: { lut: 'golden-kodak', ...COLOR_LUTS.find((x) => x.id === 'golden-kodak').adjust }, transitionIn: 'dissolve' },
    },
    {
      id: 'stf_cinemascope',
      pack: 'still-to-film',
      kind: 'combo',
      name: '2.39:1 Cinemascope Finish',
      icon: '🎞️',
      desc: 'Anamorphic letterbox bars + Nolan steel grade + crane rise.',
      payload: { cameraMove: 'crane-rise', cameraIntensity: 1, adjust: { lut: 'nolan-steel', ...COLOR_LUTS.find((x) => x.id === 'nolan-steel').adjust, letterbox: 100 }, transitionIn: 'fade' },
    },
    {
      id: 'stf_beat_pulse',
      pack: 'still-to-film',
      kind: 'combo',
      name: 'Beat-Grid Animatic',
      icon: '🥁',
      desc: 'Snap clip to crisp 2.0s hold with crash zoom & flash entry.',
      payload: { duration: 2.0, cameraMove: 'crash-zoom-in', transitionIn: 'flash', transitionInDur: 0.25 },
    }
  );

  for (const bp of REA_BLUEPRINTS) {
    list.push({
      id: bp.id,
      pack: 'rea-video',
      kind: 'blueprint',
      name: bp.name,
      icon: bp.icon,
      desc: bp.desc,
      payload: bp,
    });
  }

  for (const fx of FX_OVERLAYS) {
    if (fx.id === 'none') continue;
    list.push({
      id: `fx_${fx.id}`,
      pack: 'threejs-fx',
      kind: 'fxOverlay',
      name: fx.name,
      icon: fx.icon,
      desc: fx.desc,
      payload: { fxOverlay: fx.id },
    });
  }

  list.push(
    {
      id: 'qa_storyboard',
      pack: 'watch-qa',
      kind: 'action',
      name: 'Generate Storyboard Strip',
      icon: '🎞️',
      desc: 'Capture timeline frame contact sheet for visual review.',
      payload: { action: 'storyboard' },
    },
    {
      id: 'qa_flash_audit',
      pack: 'watch-qa',
      kind: 'action',
      name: 'Run Flash & Safe-Area QA',
      icon: '🛡️',
      desc: 'Audit clip pacing, aspect safe margins & audio clipping.',
      payload: { action: 'qa-audit' },
    },
    {
      id: 'qa_chapter_markers',
      pack: 'watch-qa',
      kind: 'action',
      name: 'Auto-Create Chapter Markers',
      icon: '🚩',
      desc: 'Place timestamp markers at every clip boundary on timeline.',
      payload: { action: 'auto-markers' },
    }
  );

  return list;
}

export function getAllPresets() {
  return [...getAllBuiltInPresets(), ...(state.customPresets || [])];
}

// Load saved custom / imported skill presets from IndexedDB
export async function loadCustomPresets() {
  const saved = await kvGet('customPresets', []);
  if (Array.isArray(saved)) {
    state.customPresets = saved;
  }
}

export async function saveCustomPresets() {
  await kvSet('customPresets', state.customPresets);
}

// Parse an imported SKILL.md or JSON preset file (supports entire `All Skils` folder!)
function parseMarkdownSkill(filename, text) {
  const frontmatter = {};
  const fmMatch = text.match(/^---\s*\n([\s\S]*?)\n---/);
  if (fmMatch) {
    fmMatch[1].split('\n').forEach((line) => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        frontmatter[k] = v;
      }
    });
  }
  const cleanName = frontmatter.name || filename.replace(/SKILL\.md$/i, '').replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').trim() || 'Imported Skill';
  const desc = frontmatter.description || text.replace(/^---[\s\S]*?---/, '').trim().slice(0, 140) || 'Custom imported skill preset.';

  // Map keywords in skill description to real executable video preset actions!
  const lower = (cleanName + ' ' + desc).toLowerCase();
  const payload = {};
  if (lower.includes('shader') || lower.includes('glow') || lower.includes('bloom') || lower.includes('3d') || lower.includes('particle') || lower.includes('three')) {
    payload.fxOverlay = lower.includes('star') ? 'starfield' : lower.includes('rain') ? 'rain' : lower.includes('flare') ? 'lens-flare' : lower.includes('fire') ? 'embers' : 'glow-pulse';
  }
  if (lower.includes('camera') || lower.includes('shot') || lower.includes('film') || lower.includes('cinematic') || lower.includes('motion') || lower.includes('animat')) {
    payload.cameraMove = lower.includes('dolly') || lower.includes('vertigo') ? 'dolly-zoom'
      : lower.includes('orbit') ? 'orbit-cw'
        : lower.includes('whip') ? 'whip-pan'
          : lower.includes('handheld') ? 'handheld'
            : lower.includes('drone') ? 'drone-flyover'
              : 'push-in';
    payload.cameraIntensity = 1.05;
  }
  if (lower.includes('color') || lower.includes('grade') || lower.includes('lut') || lower.includes('light') || lower.includes('material')) {
    payload.lut = lower.includes('neon') || lower.includes('cyber') ? 'cyber-neon' : lower.includes('noir') ? 'noir' : 'teal-orange';
    const found = COLOR_LUTS.find((x) => x.id === payload.lut);
    if (found) payload.adjust = found.adjust;
  }
  if (lower.includes('cut') || lower.includes('pace') || lower.includes('edit') || lower.includes('video') || lower.includes('montage')) {
    payload.transitionIn = 'dissolve';
  }
  if (!Object.keys(payload).length) {
    payload.cameraMove = 'push-in';
    payload.fxOverlay = 'embers';
  }

  return {
    id: uid('skill'),
    pack: 'custom',
    kind: 'combo',
    name: cleanName.slice(0, 42),
    icon: lower.includes('audio') || lower.includes('music') ? '🎵' : lower.includes('3d') || lower.includes('three') ? '🧊' : lower.includes('shader') ? '✨' : '📦',
    desc: desc.slice(0, 140),
    sourceFile: filename,
    rawNotes: text.slice(0, 600),
    payload,
  };
}

export async function importSkillFiles(fileList) {
  const files = Array.from(fileList || []);
  let imported = 0;
  for (const file of files) {
    const name = file.webkitRelativePath || file.name;
    const isSkillMd = /\.md$/i.test(file.name) && (file.name.toLowerCase() === 'skill.md' || files.length <= 20);
    const isJson = /\.json$/i.test(file.name);
    if (!isSkillMd && !isJson && !/\.txt$/i.test(file.name)) continue;

    try {
      const text = await file.text();
      if (isJson) {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : (parsed.presets || [parsed]);
        for (const item of arr) {
          if (!item || !item.name) continue;
          state.customPresets.push({
            id: uid('skill'),
            pack: 'custom',
            kind: item.kind || 'combo',
            name: String(item.name).slice(0, 48),
            icon: item.icon || '📦',
            desc: String(item.desc || item.description || 'Imported JSON preset').slice(0, 140),
            payload: item.payload || { cameraMove: 'push-in' },
          });
          imported++;
        }
      } else {
        const label = file.webkitRelativePath
          ? file.webkitRelativePath.split('/').slice(-2).join(' / ')
          : name;
        const skill = parseMarkdownSkill(label, text);
        // Deduplicate by name
        const exists = state.customPresets.some((p) => p.name.toLowerCase() === skill.name.toLowerCase());
        if (!exists) {
          state.customPresets.push(skill);
          imported++;
        }
      }
    } catch {
      // Skip malformed files silently
    }
  }
  await saveCustomPresets();
  emit('presets');
  return imported;
}

// Save the currently selected clip's look/motion/FX as a reusable Custom Preset
export async function saveClipAsPreset(clip, name) {
  if (!clip || !name) return null;
  const preset = {
    id: uid('preset'),
    pack: 'custom',
    kind: 'combo',
    name: name.trim(),
    icon: '⭐',
    desc: `Saved from "${clip.name}" (${clip.cameraMove}, LUT: ${clip.adjust?.lut || 'none'})`,
    payload: {
      cameraMove: clip.cameraMove,
      cameraIntensity: clip.cameraIntensity,
      adjust: { ...clip.adjust },
      transitionIn: clip.transitionIn,
      transitionInDur: clip.transitionInDur,
      fxOverlay: clip.adjust?.fxOverlay || 'none',
    },
  };
  state.customPresets.unshift(preset);
  await saveCustomPresets();
  emit('presets');
  return preset;
}

// Apply any preset to selected clip (or whole track for blueprints!)
export function applyPreset(preset, { applyToAll = false, onSpecialAction = null } = {}) {
  if (!preset) return { ok: false, message: 'No preset found' };

  if (preset.kind === 'action') {
    if (onSpecialAction) onSpecialAction(preset.payload.action);
    return { ok: true, message: `Opened ${preset.name}` };
  }

  if (preset.kind === 'blueprint') {
    const bp = preset.payload;
    const vClips = state.clips
      .filter((c) => c.trackId === 'track_v1' || c.type === 'video' || c.type === 'image')
      .sort((a, b) => a.start - b.start);
    if (!vClips.length) {
      return { ok: false, message: 'Add at least 1 video or image clip to apply this pacing blueprint.' };
    }
    pushHistory();
    let cursor = 0;
    vClips.forEach((clip, idx) => {
      const dur = bp.durations[idx % bp.durations.length];
      clip.start = cursor;
      clip.duration = Math.min(dur, clip.type === 'video' && clip.sourceDuration ? Math.max(0.8, clip.sourceDuration) : dur);
      clip.cameraMove = bp.moves[idx % bp.moves.length];
      clip.transitionIn = bp.transitions[idx % bp.transitions.length];
      clip.transitionInDur = Math.min(0.45, clip.duration * 0.35);
      cursor += clip.duration;
    });
    // Add hook title if none starts near 0
    const hasHook = state.clips.some((c) => c.type === 'text' && c.start < 1);
    if (!hasHook && bp.hookText) {
      state.clips.push(makeClip({
        trackId: 'track_t1',
        type: 'text',
        name: bp.hookText,
        text: bp.hookText,
        start: 0.15,
        duration: Math.min(2.8, cursor),
        textStyle: 'box',
        bgColor: '#00e8c6',
        textColor: '#06211d',
        fontSize: 40,
        textAnim: 'pop',
        y: -180,
      }));
    }
    state.playhead = 0;
    emit('timeline');
    return { ok: true, message: `Applied blueprint: ${bp.name}` };
  }

  let targets = applyToAll
    ? state.clips.filter((c) => c.type === 'video' || c.type === 'image')
    : [getSelectedClip()].filter(Boolean);

  if (!targets.length) {
    // Helpful fallback: apply to the clip currently under the playhead!
    const under = state.clips.find(
      (c) => (c.type === 'video' || c.type === 'image') &&
        state.playhead >= c.start && state.playhead < c.start + c.duration
    ) || state.clips.find((c) => c.type === 'video' || c.type === 'image');
    if (under) {
      targets = [under];
      state.selectedClipId = under.id;
    }
  }

  if (!targets.length) {
    return { ok: false, message: 'Select a video or image clip on the timeline first.' };
  }

  pushHistory();
  for (const clip of targets) {
    const p = preset.payload || {};
    if (p.skillId) clip.procedural = { skillId: p.skillId };
    if (p.cameraMove) clip.cameraMove = p.cameraMove;
    if (p.cameraIntensity !== undefined) clip.cameraIntensity = p.cameraIntensity;
    if (p.lut) clip.adjust.lut = p.lut;
    if (p.adjust) {
      clip.adjust = { ...clip.adjust, ...p.adjust };
      if (p.lut) clip.adjust.lut = p.lut;
    }
    if (p.fxOverlay) clip.adjust.fxOverlay = p.fxOverlay;
    if (p.transitionIn) clip.transitionIn = p.transitionIn;
    if (p.transitionInDur) clip.transitionInDur = p.transitionInDur;
    if (p.duration && targets.length === 1) {
      clip.duration = p.duration;
    }
  }
  emit('clip');
  return {
    ok: true,
    message: `Applied "${preset.name}" to ${targets.length === 1 ? targets[0].name : `${targets.length} clips`}`,
  };
}
