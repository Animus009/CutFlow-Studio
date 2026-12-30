// Reactive central state store with 50-step Undo/Redo history

import { ASPECT_MAP, deepClone, uid } from './utils.js';

export const DEFAULT_FOLDERS = [
  { id: 'all', name: 'All Media', icon: '🗂️', system: true },
  { id: 'raw', name: 'Raw Footage', icon: '📹', system: true },
  { id: 'broll', name: 'B-Roll', icon: '🎞️', system: true },
  { id: 'audio', name: 'Audio & Music', icon: '🎵', system: true },
  { id: 'sfx', name: 'Sound Effects', icon: '🔊', system: true },
  { id: 'assets', name: 'Assets & Graphics', icon: '🖼️', system: true },
  { id: 'scripts', name: 'Scripts & Plans', icon: '📜', system: true },
  { id: 'exports', name: 'Exports', icon: '📦', system: true },
];

export function createDefaultClipAdjustments() {
  return {
    brightness: 100,    // 0–200
    contrast: 100,      // 0–200
    saturation: 100,    // 0–200
    exposure: 0,        // -50 to +50
    temperature: 0,     // -50 (cool) to +50 (warm)
    tint: 0,            // -50 to +50
    hue: 0,             // -180 to +180
    blur: 0,            // 0 to 20
    vignette: 0,        // 0 to 100
    grain: 0,           // 0 to 100
    letterbox: 0,       // 0 to 100 (0 = off, 100 = 2.39:1)
    lut: 'none',        // LUT id from skills-presets
    fxOverlay: 'none',  // 3D / FX overlay id
    chromaEnabled: false,
    chromaColor: '#00ff00',
    chromaThreshold: 80,
  };
}

export function createDefaultTracks() {
  return [
    { id: 'track_t1', name: 'Titles & Hooks', badge: 'T1', type: 'text', muted: false, solo: false, hidden: false, locked: false, volume: 1 },
    { id: 'track_t2', name: 'Captions / Subs', badge: 'T2', type: 'text', muted: false, solo: false, hidden: false, locked: false, volume: 1 },
    { id: 'track_v2', name: 'Overlay / PIP', badge: 'V2', type: 'video', muted: false, solo: false, hidden: false, locked: false, volume: 1 },
    { id: 'track_v1', name: 'Main Video', badge: 'V1', type: 'video', muted: false, solo: false, hidden: false, locked: false, volume: 1 },
    { id: 'track_a1', name: 'Music & Bed', badge: 'A1', type: 'audio', muted: false, solo: false, hidden: false, locked: false, volume: 0.75 },
    { id: 'track_a2', name: 'SFX & Voiceover', badge: 'A2', type: 'audio', muted: false, solo: false, hidden: false, locked: false, volume: 1 },
  ];
}

export function makeClip(overrides = {}) {
  const duration = Number(overrides.duration ?? 5);
  return {
    id: overrides.id || uid('clip'),
    trackId: overrides.trackId || 'track_v1',
    assetId: overrides.assetId || null,
    type: overrides.type || 'video', // 'video' | 'image' | 'text' | 'audio' | 'sfx' | 'element'
    name: overrides.name || 'Untitled Clip',
    start: Number(overrides.start ?? 0),
    duration,
    sourceStart: Number(overrides.sourceStart ?? 0),
    sourceDuration: Number(overrides.sourceDuration ?? duration),
    speed: Number(overrides.speed ?? 1),
    // Transform
    x: Number(overrides.x ?? 0),          // offset px relative to center in base canvas coords
    y: Number(overrides.y ?? 0),
    scale: Number(overrides.scale ?? 1),
    rotation: Number(overrides.rotation ?? 0),
    opacity: Number(overrides.opacity ?? 1),
    flipX: Boolean(overrides.flipX),
    flipY: Boolean(overrides.flipY),
    blendMode: overrides.blendMode || 'source-over',
    fitMode: overrides.fitMode || 'contain', // 'contain' | 'cover' | 'blur-fill'
    cornerRadius: Number(overrides.cornerRadius ?? 0), // px
    crop: overrides.crop ? { ...overrides.crop } : { top: 0, bottom: 0, left: 0, right: 0 }, // 0–45 %
    keyframes: Array.isArray(overrides.keyframes) ? overrides.keyframes : [], // [{ t, x, y, scale, rotation, opacity }]
    notes: overrides.notes || '',
    // Color & FX
    adjust: { ...createDefaultClipAdjustments(), ...(overrides.adjust || {}) },
    // Shot Director Camera Move Preset
    cameraMove: overrides.cameraMove || 'static',
    cameraIntensity: Number(overrides.cameraIntensity ?? 1),
    // Transitions
    transitionIn: overrides.transitionIn || 'none',
    transitionInDur: Number(overrides.transitionInDur ?? 0.6),
    transitionOut: overrides.transitionOut || 'none',
    transitionOutDur: Number(overrides.transitionOutDur ?? 0.5),
    // Audio
    volume: Number(overrides.volume ?? 1),
    fadeIn: Number(overrides.fadeIn ?? 0),
    fadeOut: Number(overrides.fadeOut ?? 0),
    muted: Boolean(overrides.muted),
    eqBass: Number(overrides.eqBass ?? 0),
    eqTreble: Number(overrides.eqTreble ?? 0),
    waveform: overrides.waveform || null,
    // Text / Element specific
    text: overrides.text || '',
    fontFamily: overrides.fontFamily || 'Inter, system-ui, sans-serif',
    fontSize: Number(overrides.fontSize ?? 54),
    fontWeight: overrides.fontWeight || '800',
    textColor: overrides.textColor || '#ffffff',
    strokeColor: overrides.strokeColor || '#000000',
    strokeWidth: Number(overrides.strokeWidth ?? 4),
    bgColor: overrides.bgColor || 'transparent',
    bgRadius: Number(overrides.bgRadius ?? 12),
    textStyle: overrides.textStyle || 'clean', // 'clean' | 'lower-third' | 'box' | 'neon' | 'cinema' | 'subtitle' | 'sticker' | 'capcut'
    captionStyleId: overrides.captionStyleId || null,
    rtl: Boolean(overrides.rtl),
    textAnim: overrides.textAnim || 'fade',    // 'none' | 'fade' | 'slide-up' | 'pop' | 'typewriter' | 'zoom'
    textAlign: overrides.textAlign || 'center',
    subText: overrides.subText || '',
    // Procedural visual style for built-in demo / element clips
    procedural: overrides.procedural || null,
  };
}

export const state = {
  project: {
    id: uid('proj'),
    title: 'Untitled Project',
    aspect: '16:9',
    fps: 30,
    width: 1280,
    height: 720,
    bgColor: '#000000',
  },
  folders: deepClone(DEFAULT_FOLDERS),
  activeFolderId: 'all',
  assets: [], // { id, name, type: 'video'|'image'|'audio'|'sfx', folderId, duration, size, width, height, url, thumbUrl, waveform, procedural, createdAt, isObjectUrl }
  tracks: createDefaultTracks(),
  clips: [],
  markers: [], // { id, time, label, color }
  customPresets: [], // user-created & imported skill presets

  // Runtime UI state (not pushed to undo stack)
  selectedClipId: null,
  selectedTrackId: 'track_v1',
  playhead: 0,
  isPlaying: false,
  loop: false,
  zoom: 62, // px per second
  tool: 'select', // 'select' | 'razor'
  snap: true,
  activeRailTab: 'media',
  inspectorTab: 'basic',
  masterVolume: 0.9,
  masterMuted: false,
  showGrid: false,
  showSafe: false,

  // History
  history: [],
  historyIndex: -1,
};

// Runtime media element cache (never serialized)
export const mediaCache = new Map(); // assetId -> HTMLVideoElement | HTMLImageElement | AudioBuffer

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(reason = 'change') {
  listeners.forEach((fn) => {
    try { fn(reason, state); } catch (e) { console.error(e); }
  });
}

function getSnapshot() {
  return deepClone({
    project: state.project,
    tracks: state.tracks,
    clips: state.clips,
    markers: state.markers,
    folders: state.folders,
  });
}

export function pushHistory() {
  const snap = getSnapshot();
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(snap);
  if (state.history.length > 50) {
    state.history.shift();
  }
  state.historyIndex = state.history.length - 1;
  persistLightweight();
}

export function undo() {
  if (state.historyIndex <= 0) return false;
  state.historyIndex--;
  const snap = deepClone(state.history[state.historyIndex]);
  state.project = snap.project;
  state.tracks = snap.tracks;
  state.clips = snap.clips;
  state.markers = snap.markers;
  state.folders = snap.folders;
  if (state.selectedClipId && !state.clips.find((c) => c.id === state.selectedClipId)) {
    state.selectedClipId = null;
  }
  emit('history');
  return true;
}

export function redo() {
  if (state.historyIndex >= state.history.length - 1) return false;
  state.historyIndex++;
  const snap = deepClone(state.history[state.historyIndex]);
  state.project = snap.project;
  state.tracks = snap.tracks;
  state.clips = snap.clips;
  state.markers = snap.markers;
  state.folders = snap.folders;
  emit('history');
  return true;
}

export function canUndo() {
  return state.historyIndex > 0;
}

export function canRedo() {
  return state.historyIndex < state.history.length - 1;
}

export function getSelectedClip() {
  return state.clips.find((c) => c.id === state.selectedClipId) || null;
}

export function getAsset(assetId) {
  return state.assets.find((a) => a.id === assetId) || null;
}

export function getTrack(trackId) {
  return state.tracks.find((t) => t.id === trackId) || null;
}

export function getTotalDuration() {
  if (!state.clips.length) return 10;
  let max = 0;
  for (const c of state.clips) {
    const end = c.start + c.duration;
    if (end > max) max = end;
  }
  return Math.max(5, max);
}

export function setAspectRatio(aspectKey) {
  const cfg = ASPECT_MAP[aspectKey] || ASPECT_MAP['16:9'];
  state.project.aspect = aspectKey;
  state.project.width = cfg.width;
  state.project.height = cfg.height;
  pushHistory();
  emit('aspect');
}

export function serializeProject() {
  return {
    version: '1.0.0',
    app: 'CutFlow Studio',
    project: state.project,
    folders: state.folders,
    tracks: state.tracks,
    clips: state.clips,
    markers: state.markers,
    assetsMeta: state.assets.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      folderId: a.folderId,
      duration: a.duration,
      size: a.size,
      width: a.width,
      height: a.height,
      procedural: a.procedural || null,
      waveform: a.waveform || null,
    })),
    customPresets: state.customPresets,
  };
}

let saveTimer = null;
export function persistLightweight() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem('cutflow_autosave', JSON.stringify(serializeProject()));
    } catch {
      // Ignore quota errors gracefully
    }
  }, 450);
}
