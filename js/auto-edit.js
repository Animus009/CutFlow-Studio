// One-Click Smart Auto Edit Engine
// Analyzes audio energy/silence (WebAudio RMS), builds beat-grid cuts, applies
// Shot Director camera moves, Still-to-Film LUT grades, transitions, title cards,
// and ducks background music! Fully undoable with Ctrl+Z.

import { state, makeClip, pushHistory, emit, setAspectRatio } from './state.js';
import { COLOR_LUTS } from './skills-presets.js';
import { audioEngine } from './audio-engine.js';
import { generateStarterAudio } from './media-generator.js';
import { uid } from './utils.js';

export const AUTO_EDIT_STYLES = [
  {
    id: 'reels',
    name: 'Viral Reels / TikTok',
    emoji: '⚡',
    desc: '9:16 vertical, fast 1.5–2.2s cuts, punchy zooms, flash/whip transitions, bold hook pill.',
    aspect: '9:16',
    bpm: 128,
    minSeg: 1.4,
    maxSeg: 2.3,
    lut: 'teal-orange',
    moves: ['crash-zoom-in', 'whip-pan', 'speed-ramp', 'orbit-cw', 'crash-zoom-out'],
    transitions: ['flash', 'slide-left', 'zoom-in', 'blur', 'slide-right'],
    fxOverlay: 'glow-pulse',
    musicStyle: 'upbeat',
    titleText: 'WATCH TILL THE END ⚡',
    titleStyle: 'box',
    titleBg: '#00e8c6',
    titleColor: '#06211d',
  },
  {
    id: 'trailer',
    name: 'Cinematic Trailer',
    emoji: '🎬',
    desc: '21:9 anamorphic widescreen, Nolan steel grade, slow-to-fast build, dramatic fades.',
    aspect: '21:9',
    bpm: 100,
    minSeg: 2.0,
    maxSeg: 4.0,
    lut: 'nolan-steel',
    moves: ['push-in', 'dolly-zoom', 'crane-rise', 'drone-flyover', 'fpv-dive'],
    transitions: ['fade', 'dissolve', 'flash', 'fade'],
    fxOverlay: 'embers',
    musicStyle: 'trailer',
    titleText: 'THE NEXT CHAPTER',
    titleStyle: 'cinema',
    titleBg: 'rgba(0,0,0,0.7)',
    titleColor: '#f8fafc',
  },
  {
    id: 'vlog',
    name: 'YouTube Vlog',
    emoji: '📹',
    desc: '16:9 vibrant warm grade, lively 3–4.5s pacing, smooth dissolves, lower-third intro.',
    aspect: '16:9',
    bpm: 112,
    minSeg: 2.6,
    maxSeg: 4.2,
    lut: 'golden-kodak',
    moves: ['handheld', 'push-in', 'pan-right', 'truck-left', 'pull-out'],
    transitions: ['dissolve', 'slide-left', 'dissolve', 'wipe-left'],
    fxOverlay: 'none',
    musicStyle: 'upbeat',
    titleText: 'DAY IN THE STUDIO',
    titleStyle: 'lower-third',
    titleBg: '#00d4b8',
    titleColor: '#ffffff',
  },
  {
    id: 'podcast',
    name: 'Podcast / Talking Head',
    emoji: '🎙️',
    desc: 'Removes dead-air silence, subtle alternating jump-cut zooms, clean broadcast grade.',
    aspect: '16:9',
    bpm: 92,
    minSeg: 3.0,
    maxSeg: 6.0,
    lut: 'clean-broadcast',
    moves: ['static', 'push-in', 'static', 'handheld'],
    transitions: ['none', 'dissolve', 'none'],
    fxOverlay: 'none',
    musicStyle: 'lofi',
    titleText: 'KEY TAKEAWAY',
    titleStyle: 'lower-third',
    titleBg: '#8b5cf6',
    titleColor: '#ffffff',
  },
  {
    id: 'doc',
    name: 'Documentary Film',
    emoji: '📖',
    desc: 'Measured 4.5–6.5s Ken Burns holds, warm documentary grade, film grain & chapter cards.',
    aspect: '16:9',
    bpm: 84,
    minSeg: 4.2,
    maxSeg: 6.2,
    lut: 'warm-doc',
    moves: ['push-in', 'pull-out', 'pan-left', 'tilt-up', 'crane-rise'],
    transitions: ['fade', 'dissolve'],
    fxOverlay: 'bokeh',
    musicStyle: 'cinematic',
    titleText: 'CHAPTER I — ORIGINS',
    titleStyle: 'cinema',
    titleBg: 'rgba(0,0,0,0.65)',
    titleColor: '#fde68a',
  },
  {
    id: 'montage',
    name: 'Music Beat Montage',
    emoji: '🎵',
    desc: 'Every cut locked mathematically to musical beats with lens flare & kinetic energy.',
    aspect: '16:9',
    bpm: 120,
    minSeg: 1.5,
    maxSeg: 2.0,
    lut: 'cyber-neon',
    moves: ['whip-pan', 'crash-zoom-in', 'orbit-ccw', 'fpv-dive', 'speed-ramp'],
    transitions: ['flash', 'zoom-in', 'slide-right', 'blur'],
    fxOverlay: 'lens-flare',
    musicStyle: 'upbeat',
    titleText: 'BEAT DROP 2026',
    titleStyle: 'neon',
    titleBg: 'transparent',
    titleColor: '#38f9ff',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runAutoEdit(options, onProgress = () => {}) {
  const style = AUTO_EDIT_STYLES.find((s) => s.id === options.styleId) || AUTO_EDIT_STYLES[0];
  const log = (msg, pct) => onProgress({ message: msg, percent: pct });

  log('Saving safety snapshot to Undo history…', 6);
  pushHistory();
  await sleep(180);

  // Gather source clips (either from selected folder or current timeline)
  let sourceItems = [];
  if (options.source === 'folder' && options.folderId) {
    const folderAssets = state.assets.filter(
      (a) => (options.folderId === 'all' || a.folderId === options.folderId) && (a.type === 'video' || a.type === 'image')
    );
    sourceItems = folderAssets.map((a) => ({
      assetId: a.id,
      type: a.type,
      name: a.name,
      duration: a.type === 'image' ? 5 : Math.max(1, a.duration || 5),
      sourceDuration: Math.max(1, a.duration || 5),
      procedural: a.procedural || null,
      waveform: a.waveform || null,
    }));
  } else {
    const vClips = state.clips
      .filter((c) => c.type === 'video' || c.type === 'image')
      .sort((a, b) => a.start - b.start);
    sourceItems = vClips.map((c) => ({
      assetId: c.assetId,
      type: c.type,
      name: c.name,
      duration: c.duration,
      sourceDuration: c.sourceDuration || c.duration,
      sourceStart: c.sourceStart || 0,
      procedural: c.procedural || null,
      waveform: c.waveform || null,
    }));
  }

  if (!sourceItems.length) {
    throw new Error('No video or image clips found! Import files into a folder or add clips to the timeline first.');
  }

  log(`Found ${sourceItems.length} visual clip${sourceItems.length > 1 ? 's' : ''}. Scanning audio energy & silence…`, 22);
  await sleep(240);

  // Step 1: Silence detection & pacing slice planning
  const plannedSegments = [];
  let trimmedCount = 0;

  for (const item of sourceItems) {
    let activeRanges = [{ start: item.sourceStart || 0, end: (item.sourceStart || 0) + item.duration }];
    if (options.removeSilence && item.assetId && item.type === 'video') {
      const detected = audioEngine.detectActiveSegments(item.assetId, 0.035, 0.45);
      if (detected && detected.length) {
        activeRanges = detected;
        trimmedCount++;
      }
    }

    for (const rng of activeRanges) {
      const totalLen = Math.max(0.8, rng.end - rng.start);
      const beatSec = 60 / (style.bpm || 120);
      const targetSeg = Math.max(style.minSeg, Math.min(style.maxSeg, Math.round(style.maxSeg / beatSec) * beatSec));

      if (totalLen > targetSeg * 1.45 && options.styleId !== 'podcast') {
        // Auto-slice long clips onto the beat grid!
        let cur = rng.start;
        while (cur < rng.end - 0.6) {
          const piece = Math.min(targetSeg, rng.end - cur);
          plannedSegments.push({ ...item, sourceStart: cur, duration: piece });
          cur += piece;
        }
      } else {
        plannedSegments.push({
          ...item,
          sourceStart: rng.start,
          duration: Math.min(totalLen, style.maxSeg + (options.styleId === 'podcast' ? 4 : 0.8)),
        });
      }
    }
  }

  // Enforce optional target duration limit
  let maxTotal = null;
  if (options.targetDuration && options.targetDuration !== 'auto' && options.targetDuration !== 'full') {
    maxTotal = Number(options.targetDuration);
  }
  const finalSegments = [];
  let acc = 0;
  for (const seg of plannedSegments) {
    if (maxTotal && acc >= maxTotal) break;
    let d = seg.duration;
    if (maxTotal && acc + d > maxTotal) d = Math.max(0.8, maxTotal - acc);
    finalSegments.push({ ...seg, duration: d });
    acc += d;
  }

  log(`Built ${finalSegments.length} beat-synced cuts (${acc.toFixed(1)}s total).${trimmedCount ? ` Trimmed dead air in ${trimmedCount} clip(s).` : ''}`, 42);
  await sleep(240);

  // Switch aspect ratio if user enabled it
  if (options.matchAspect && style.aspect) {
    setAspectRatio(style.aspect);
  }

  // Clear old visual & auto-title clips (keep user audio unless replacing music)
  const keptAudio = state.clips.filter((c) => c.type === 'audio' || c.type === 'sfx');
  state.clips = options.addMusic ? [] : keptAudio;
  state.markers = [];

  log(`Applying Still-to-Film LUT ("${style.lut}") & Shot Director camera moves…`, 62);
  await sleep(240);

  const lutPreset = COLOR_LUTS.find((l) => l.id === style.lut);
  let cursor = 0;

  finalSegments.forEach((seg, idx) => {
    const move = options.autoMotion ? style.moves[idx % style.moves.length] : 'static';
    const trans = options.autoTransitions ? style.transitions[idx % style.transitions.length] : 'none';
    const adjust = options.autoColor && lutPreset
      ? { ...lutPreset.adjust, lut: lutPreset.id }
      : {};
    if (options.autoColor && style.fxOverlay && style.fxOverlay !== 'none' && (idx % 2 === 0 || style.id === 'trailer')) {
      adjust.fxOverlay = style.fxOverlay;
    }

    const clip = makeClip({
      trackId: 'track_v1',
      assetId: seg.assetId,
      type: seg.type,
      name: seg.name,
      start: cursor,
      duration: seg.duration,
      sourceStart: seg.sourceStart || 0,
      sourceDuration: seg.sourceDuration || seg.duration,
      procedural: seg.procedural || null,
      waveform: seg.waveform || null,
      cameraMove: move,
      cameraIntensity: style.id === 'reels' || style.id === 'montage' ? 1.25 : 1.0,
      transitionIn: idx === 0 ? 'fade' : trans,
      transitionInDur: Math.min(0.45, seg.duration * 0.28),
      transitionOut: idx === finalSegments.length - 1 ? 'fade' : 'none',
      transitionOutDur: 0.6,
      adjust,
      volume: style.id === 'podcast' ? 1.0 : 0.65,
    });
    state.clips.push(clip);

    // Beat / Scene markers on ruler
    if (idx > 0) {
      state.markers.push({
        id: uid('mk'),
        time: cursor,
        label: `Cut ${idx + 1}`,
        color: '#f59e0b',
      });
    }
    cursor += seg.duration;
  });

  // Add intro title & optional outro card
  if (options.autoTitles) {
    log('Generating animated intro hook title & end card…', 78);
    await sleep(180);
    state.clips.push(makeClip({
      trackId: 'track_t1',
      type: 'text',
      name: style.titleText,
      text: style.titleText,
      subText: style.id === 'vlog' || style.id === 'podcast' ? 'Edited with CutFlow Auto Edit' : 'CUTFLOW STUDIO',
      start: 0.15,
      duration: Math.min(3.2, Math.max(1.5, cursor * 0.45)),
      textStyle: style.titleStyle,
      bgColor: style.titleBg,
      textColor: style.titleColor,
      fontSize: style.id === 'reels' ? 40 : 48,
      textAnim: style.id === 'reels' || style.id === 'montage' ? 'pop' : 'slide-up',
      y: style.titleStyle === 'lower-third' ? 210 : style.id === 'reels' ? -180 : 0,
    }));

    if (cursor > 6) {
      state.clips.push(makeClip({
        trackId: 'track_t1',
        type: 'text',
        name: 'Outro CTA',
        text: 'THANKS FOR WATCHING',
        subText: 'LIKE · SHARE · SUBSCRIBE',
        start: Math.max(3.5, cursor - 2.4),
        duration: Math.min(2.4, cursor * 0.35),
        textStyle: 'clean',
        textColor: '#ffffff',
        fontSize: 42,
        textAnim: 'fade',
        y: 0,
      }));
    }
  }

  // Add & auto-duck background music
  if (options.addMusic) {
    log('Synthesizing royalty-free beat-matched music bed & ducking volume…', 90);
    const musicDur = Math.max(6, Math.min(60, cursor + 0.5));
    const musicAsset = await generateStarterAudio(style.musicStyle, `${style.name} Beat.wav`, 'audio', musicDur);
    state.assets.unshift(musicAsset);
    state.clips.push(makeClip({
      trackId: 'track_a1',
      assetId: musicAsset.id,
      type: 'audio',
      name: musicAsset.name,
      start: 0,
      duration: Math.min(cursor, musicAsset.duration),
      sourceDuration: musicAsset.duration,
      waveform: musicAsset.waveform,
      volume: style.id === 'podcast' ? 0.22 : style.id === 'vlog' ? 0.36 : 0.62,
      fadeIn: 0.4,
      fadeOut: Math.min(1.6, cursor * 0.2),
    }));
  }

  // Also add subtle whoosh SFX at first cut if available
  const sfxBuf = await audioEngine.generateSfxBuffer('whoosh');
  const sfxMeta = audioEngine.createAudioAssetMeta('Auto Whoosh.wav', sfxBuf, 'sfx', 'sfx');
  if (finalSegments.length >= 2) {
    state.clips.push(makeClip({
      trackId: 'track_a2',
      assetId: sfxMeta.id,
      type: 'sfx',
      name: 'Transition Whoosh',
      start: Math.max(0, finalSegments[0].duration - 0.22),
      duration: Math.min(0.65, sfxBuf.duration),
      sourceDuration: sfxBuf.duration,
      volume: 0.45,
    }));
  }

  state.playhead = 0;
  state.selectedClipId = state.clips[0]?.id || null;
  log(`✅ Auto Edit complete! ${finalSegments.length} cuts, ${cursor.toFixed(1)}s timeline ready.`, 100);
  emit('timeline');
  emit('assets');

  return {
    cuts: finalSegments.length,
    duration: cursor,
    style: style.name,
    trimmedCount,
  };
}
