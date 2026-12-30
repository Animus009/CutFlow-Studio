// Pro Multi-Track Timeline Engine
// Supports: split/razor, edge trimming, drag/reorder across tracks, magnetic snap,
// waveforms, transition/camera/FX badges, track mute/solo/hide/lock, markers, and drag-from-folders!

import { state, emit, pushHistory, getTotalDuration, getSelectedClip, makeClip, mediaCache } from './state.js';
import { addAssetToTimeline } from './folders.js';
import { renderFrameAt } from './renderer.js';
import { clamp, downloadBlob, escapeHtml, formatShortTime, toast, uid } from './utils.js';

let seekCallback = null;
export function setSeekHandler(fn) {
  seekCallback = fn;
}

function getTimelineWidth() {
  const scroll = document.getElementById('timelineScroll');
  const dur = Math.max(getTotalDuration() + 8, 20);
  const px = dur * state.zoom;
  const minW = scroll ? scroll.clientWidth : 800;
  return Math.max(minW, px);
}

export function updatePlayheadPosition() {
  const ph = document.getElementById('playhead');
  if (!ph) return;
  ph.style.left = `${state.playhead * state.zoom}px`;
}

function drawWaveformCanvas(canvas, waveform, color = '#99f6e4') {
  if (!canvas || !waveform || !waveform.length) return;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = color;
  const step = w / waveform.length;
  for (let i = 0; i < waveform.length; i++) {
    const bh = Math.max(2, waveform[i] * (h * 0.72));
    ctx.fillRect(i * step, (h - bh) / 2, Math.max(1.2, step * 0.58), bh);
  }
}

export function renderTimeline() {
  const headerList = document.getElementById('trackHeaderList');
  const laneContainer = document.getElementById('trackLanes');
  const ruler = document.getElementById('timeRuler');
  const area = document.getElementById('timelineCanvasArea');
  if (!headerList || !laneContainer || !ruler || !area) return;

  const totalW = getTimelineWidth();
  area.style.width = `${totalW}px`;

  // 1) Track Headers
  headerList.innerHTML = state.tracks.map((tr) => `
    <div class="track-header ${state.selectedTrackId === tr.id ? 'selected' : ''}" data-track-id="${tr.id}">
      <div class="track-header-top">
        <div class="track-name-wrap">
          <span class="track-badge ${tr.type}">${escapeHtml(tr.badge)}</span>
          <span class="track-name" title="${escapeHtml(tr.name)}">${escapeHtml(tr.name)}</span>
        </div>
      </div>
      <div class="track-controls">
        ${tr.type === 'audio' ? `
          <button class="track-ctrl-btn ${tr.muted ? 'muted' : ''}" data-action="mute" data-track-id="${tr.id}" title="Mute Track">M</button>
          <button class="track-ctrl-btn ${tr.solo ? 'solo' : ''}" data-action="solo" data-track-id="${tr.id}" title="Solo Track">S</button>
        ` : `
          <button class="track-ctrl-btn ${tr.hidden ? 'muted' : ''}" data-action="hide" data-track-id="${tr.id}" title="Hide/Show Track">👁</button>
        `}
        <button class="track-ctrl-btn ${tr.locked ? 'on' : ''}" data-action="lock" data-track-id="${tr.id}" title="Lock Track">🔒</button>
      </div>
    </div>
  `).join('');

  // 2) Time Ruler
  const durSec = Math.ceil(totalW / state.zoom);
  const majorStep = state.zoom >= 110 ? 1 : state.zoom >= 45 ? 2 : state.zoom >= 24 ? 5 : 10;
  const minorDivs = majorStep === 1 ? 4 : 2;
  let rulerHtml = '';
  for (let s = 0; s <= durSec; s += majorStep) {
    const x = s * state.zoom;
    rulerHtml += `<div class="ruler-tick major" style="left:${x}px"></div>`;
    rulerHtml += `<div class="ruler-label" style="left:${x}px">${formatShortTime(s)}</div>`;
    for (let m = 1; m < minorDivs; m++) {
      const mx = (s + (majorStep * m) / minorDivs) * state.zoom;
      rulerHtml += `<div class="ruler-tick minor" style="left:${mx}px"></div>`;
    }
  }
  for (const mk of state.markers) {
    rulerHtml += `<div class="ruler-marker" data-marker-id="${mk.id}" style="left:${mk.time * state.zoom}px" title="${escapeHtml(mk.label || 'Marker')} (${formatShortTime(mk.time)}) — click to jump, right-click to remove"></div>`;
  }
  ruler.innerHTML = rulerHtml;

  // 3) Track Lanes & Clips
  laneContainer.innerHTML = state.tracks.map((tr) => {
    const clips = state.clips.filter((c) => c.trackId === tr.id);
    const clipsHtml = clips.map((c) => {
      const left = c.start * state.zoom;
      const width = Math.max(18, c.duration * state.zoom);
      const isSel = c.id === state.selectedClipId;
      const tags = [];
      if (c.transitionIn && c.transitionIn !== 'none') tags.push(`<span class="clip-mini-tag trans">${escapeHtml(c.transitionIn)}</span>`);
      if (c.cameraMove && c.cameraMove !== 'static') tags.push(`<span class="clip-mini-tag move">${escapeHtml(c.cameraMove)}</span>`);
      if (c.adjust?.fxOverlay && c.adjust.fxOverlay !== 'none') tags.push(`<span class="clip-mini-tag fx">${escapeHtml(c.adjust.fxOverlay)}</span>`);
      const kfDots = Array.isArray(c.keyframes) && c.keyframes.length
        ? c.keyframes.map((k) => `<span title="Keyframe @ ${k.t.toFixed(2)}s" style="position:absolute;bottom:3px;left:${clamp((k.t / Math.max(0.1, c.duration)) * 100, 1, 98)}%;width:7px;height:7px;background:#fde047;border:1px solid #000;transform:translateX(-50%) rotate(45deg);z-index:5;pointer-events:none;"></span>`).join('')
        : '';
      return `
        <div class="tl-clip type-${escapeHtml(c.type)} ${isSel ? 'selected' : ''} ${state.tool === 'razor' ? 'razor-hover' : ''}"
             data-clip-id="${c.id}"
             style="left:${left}px;width:${width}px;">
          ${(c.waveform && c.waveform.length) ? `<canvas class="tl-clip-wave" width="${Math.min(600, Math.max(80, Math.round(width)))}" height="42" data-wave-clip="${c.id}"></canvas>` : ''}
          <div class="trim-handle left" data-trim="left" data-clip-id="${c.id}"></div>
          <div class="tl-clip-header">
            <span class="tl-clip-title">${escapeHtml(c.name || c.text || 'Clip')}</span>
            <span style="font-family:var(--font-mono);font-size:9.5px;opacity:.85">${c.duration.toFixed(1)}s</span>
          </div>
          <div class="tl-clip-badges">${tags.join('')}</div>
          ${kfDots}
          <div class="trim-handle right" data-trim="right" data-clip-id="${c.id}"></div>
        </div>
      `;
    }).join('');
    return `<div class="track-lane ${tr.locked ? 'locked' : ''}" data-track-id="${tr.id}">${clipsHtml}</div>`;
  }).join('');

  // Render waveforms
  laneContainer.querySelectorAll('canvas[data-wave-clip]').forEach((cv) => {
    const clip = state.clips.find((c) => c.id === cv.dataset.waveClip);
    if (clip) {
      drawWaveformCanvas(cv, clip.waveform, clip.type === 'sfx' ? '#fde68a' : '#a7f3d0');
    }
  });

  updatePlayheadPosition();
}

function snapTime(t, ignoreClipId = null) {
  if (!state.snap) return Math.max(0, t);
  const thr = 8 / state.zoom;
  const targets = [0, state.playhead, ...state.markers.map((m) => m.time)];
  for (const c of state.clips) {
    if (c.id === ignoreClipId) continue;
    targets.push(c.start, c.start + c.duration);
  }
  for (const pt of targets) {
    if (Math.abs(t - pt) <= thr) return Math.max(0, pt);
  }
  return Math.max(0, t);
}

// Timeline operations
export function splitClipAt(clipId, splitTime) {
  const clip = state.clips.find((c) => c.id === clipId);
  if (!clip) return false;
  const t = clamp(splitTime, clip.start, clip.start + clip.duration);
  const leftDur = t - clip.start;
  const rightDur = clip.duration - leftDur;
  if (leftDur < 0.15 || rightDur < 0.15) {
    toast('Playhead is too close to clip edge to split.', 'amber');
    return false;
  }
  pushHistory();
  const second = makeClip({
    ...clip,
    id: uid('clip'),
    start: t,
    duration: rightDur,
    sourceStart: clip.sourceStart + leftDur * (clip.speed || 1),
    transitionIn: 'none',
  });
  clip.duration = leftDur;
  clip.transitionOut = 'none';
  state.clips.push(second);
  state.selectedClipId = second.id;
  emit('timeline');
  toast('Clip split!');
  return true;
}

export function splitAtPlayhead() {
  const sel = getSelectedClip();
  if (sel && state.playhead > sel.start + 0.15 && state.playhead < sel.start + sel.duration - 0.15) {
    return splitClipAt(sel.id, state.playhead);
  }
  const under = state.clips.find(
    (c) => state.playhead > c.start + 0.15 && state.playhead < c.start + c.duration - 0.15 &&
      (c.trackId === state.selectedTrackId || c.type === 'video' || c.type === 'audio')
  );
  if (!under) {
    toast('Move playhead inside a clip to split it.', 'amber');
    return false;
  }
  return splitClipAt(under.id, state.playhead);
}

export function duplicateSelectedClip() {
  const sel = getSelectedClip();
  if (!sel) return false;
  pushHistory();
  const copy = makeClip({
    ...sel,
    id: uid('clip'),
    start: sel.start + sel.duration + 0.1,
    name: `${sel.name} (Copy)`,
  });
  state.clips.push(copy);
  state.selectedClipId = copy.id;
  emit('timeline');
  toast('Clip duplicated');
  return true;
}

export function deleteSelectedClip(ripple = false) {
  const sel = getSelectedClip();
  if (!sel) return false;
  pushHistory();
  const removedTrack = sel.trackId;
  const removedStart = sel.start;
  const removedDur = sel.duration;
  state.clips = state.clips.filter((c) => c.id !== sel.id);
  if (ripple) {
    state.clips.forEach((c) => {
      if (c.trackId === removedTrack && c.start >= removedStart + removedDur - 0.05) {
        c.start = Math.max(0, c.start - removedDur);
      }
    });
  }
  state.selectedClipId = null;
  emit('timeline');
  toast(ripple ? 'Ripple deleted clip' : 'Clip deleted');
  return true;
}

export function addMarkerAtPlayhead(label = null) {
  pushHistory();
  state.markers.push({
    id: uid('mk'),
    time: state.playhead,
    label: label || `Marker ${state.markers.length + 1}`,
    color: '#f59e0b',
  });
  emit('timeline');
  toast(`Marker added at ${formatShortTime(state.playhead)}`);
}

export function addTrack(type = 'video') {
  pushHistory();
  const count = state.tracks.filter((t) => t.type === type).length + 1;
  const badge = type === 'video' ? `V${count}` : type === 'text' ? `T${count}` : `A${count}`;
  const tr = {
    id: uid('track'),
    name: `${type === 'video' ? 'Video' : type === 'text' ? 'Titles' : 'Audio'} ${count}`,
    badge,
    type,
    muted: false,
    solo: false,
    hidden: false,
    locked: false,
    volume: 1,
  };
  if (type === 'audio') state.tracks.push(tr);
  else state.tracks.unshift(tr);
  emit('timeline');
  toast(`Added track ${badge}`);
}

// Capture current frame at playhead as a 2.5s Freeze Frame image clip + save to Assets!
export function freezeFrameAtPlayhead() {
  const cv = document.getElementById('previewCanvas');
  if (!cv) return;
  renderFrameAt(cv, state.playhead, { skipOverlay: true });
  cv.toBlob((blob) => {
    if (!blob) return;
    const id = uid('frz');
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    mediaCache.set(id, img);
    const name = `Freeze_${state.playhead.toFixed(2)}s.png`;
    state.assets.unshift({
      id, name, type: 'image', folderId: 'assets', duration: 2.5, size: blob.size,
      width: cv.width, height: cv.height, url, isObjectUrl: true,
      thumbUrl: cv.toDataURL('image/jpeg', 0.7), createdAt: Date.now(),
    });
    pushHistory();
    const clip = makeClip({
      trackId: 'track_v2', assetId: id, type: 'image', name,
      start: state.playhead, duration: 2.5, sourceDuration: 2.5,
    });
    state.clips.push(clip);
    state.selectedClipId = clip.id;
    emit('timeline');
    emit('assets');
    toast(`🧊 Added 2.5s Freeze Frame on V2 & Assets folder!`);
  }, 'image/png');
}

// Export all text/caption clips on timeline as a standard .SRT subtitle file
export function exportTimelineSrt() {
  const textClips = state.clips
    .filter((c) => c.type === 'text' && (c.text || '').trim())
    .sort((a, b) => a.start - b.start);
  if (!textClips.length) {
    toast('No title or caption clips on the timeline yet.', 'amber');
    return;
  }
  const fmt = (sec) => {
    const s = Math.max(0, sec);
    const hh = String(Math.floor(s / 3600)).padStart(2, '0');
    const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const ss = String(Math.floor(s % 60)).padStart(2, '0');
    const ms = String(Math.round((s - Math.floor(s)) * 1000)).padStart(3, '0');
    return `${hh}:${mm}:${ss},${ms}`;
  };
  const srt = textClips.map((c, i) => `${i + 1}\n${fmt(c.start)} --> ${fmt(c.start + c.duration)}\n${c.text}\n`).join('\n');
  downloadBlob(new Blob([srt], { type: 'text/plain' }), `${(state.project.title || 'captions').replace(/\s+/g, '-')}.srt`);
  toast(`Exported ${textClips.length} captions to .SRT!`);
}

export function bindTimelineEvents() {
  const headerList = document.getElementById('trackHeaderList');
  const laneContainer = document.getElementById('trackLanes');
  const ruler = document.getElementById('timeRuler');
  const scroll = document.getElementById('timelineScroll');
  const phHandle = document.querySelector('.playhead-handle');

  // Keep headers scrolled in sync vertically with lanes
  scroll?.addEventListener('scroll', () => {
    headerList.scrollTop = scroll.scrollTop;
  });

  // Track header controls
  headerList?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) {
      const tr = state.tracks.find((t) => t.id === btn.dataset.trackId);
      if (!tr) return;
      const act = btn.dataset.action;
      if (act === 'mute') tr.muted = !tr.muted;
      else if (act === 'solo') tr.solo = !tr.solo;
      else if (act === 'hide') tr.hidden = !tr.hidden;
      else if (act === 'lock') tr.locked = !tr.locked;
      emit('timeline');
      return;
    }
    const hdr = e.target.closest('.track-header');
    if (hdr) {
      state.selectedTrackId = hdr.dataset.trackId;
      emit('track-select');
    }
  });

  // Ruler scrubbing & markers
  const scrubFromEvent = (ev) => {
    const rect = ruler.getBoundingClientRect();
    const x = Math.max(0, ev.clientX - rect.left);
    const t = clamp(x / state.zoom, 0, Math.max(getTotalDuration() + 6, 15));
    if (seekCallback) seekCallback(t);
    else { state.playhead = t; updatePlayheadPosition(); }
  };

  ruler?.addEventListener('pointerdown', (e) => {
    const mk = e.target.closest('.ruler-marker');
    if (mk) {
      const marker = state.markers.find((m) => m.id === mk.dataset.markerId);
      if (marker && seekCallback) seekCallback(marker.time);
      return;
    }
    scrubFromEvent(e);
    const onMove = (ev) => scrubFromEvent(ev);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  ruler?.addEventListener('contextmenu', (e) => {
    const mk = e.target.closest('.ruler-marker');
    if (!mk) return;
    e.preventDefault();
    pushHistory();
    state.markers = state.markers.filter((m) => m.id !== mk.dataset.markerId);
    emit('timeline');
    toast('Marker removed');
  });

  phHandle?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const onMove = (ev) => scrubFromEvent(ev);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  // Clip interactions: select, razor split, trim edges, move across tracks
  laneContainer?.addEventListener('pointerdown', (e) => {
    const clipEl = e.target.closest('.tl-clip');
    if (!clipEl) {
      // Clicking empty lane deselects clip & moves playhead
      const lane = e.target.closest('.track-lane');
      if (lane) {
        state.selectedClipId = null;
        state.selectedTrackId = lane.dataset.trackId;
        const rect = lane.getBoundingClientRect();
        const t = Math.max(0, (e.clientX - rect.left) / state.zoom);
        if (seekCallback) seekCallback(t);
        emit('selection');
      }
      return;
    }

    const clip = state.clips.find((c) => c.id === clipEl.dataset.clipId);
    if (!clip) return;

    // Razor mode: instant click split!
    if (state.tool === 'razor') {
      const rect = clipEl.getBoundingClientRect();
      const t = clip.start + (e.clientX - rect.left) / state.zoom;
      splitClipAt(clip.id, t);
      return;
    }

    state.selectedClipId = clip.id;
    state.selectedTrackId = clip.trackId;
    emit('selection');

    const trimSide = e.target.dataset.trim;
    const startX = e.clientX;
    const origStart = clip.start;
    const origDur = clip.duration;
    const origSourceStart = clip.sourceStart;
    let moved = false;

    const onMove = (ev) => {
      const dt = (ev.clientX - startX) / state.zoom;
      if (Math.abs(ev.clientX - startX) > 2) moved = true;

      if (trimSide === 'left') {
        let newStart = snapTime(origStart + dt, clip.id);
        const maxStart = origStart + origDur - 0.25;
        newStart = clamp(newStart, 0, maxStart);
        const delta = newStart - origStart;
        clip.start = newStart;
        clip.duration = origDur - delta;
        if (clip.type === 'video' || clip.type === 'audio' || clip.type === 'sfx') {
          clip.sourceStart = Math.max(0, origSourceStart + delta * (clip.speed || 1));
        }
        clipEl.style.left = `${clip.start * state.zoom}px`;
        clipEl.style.width = `${Math.max(18, clip.duration * state.zoom)}px`;
      } else if (trimSide === 'right') {
        let newEnd = snapTime(origStart + origDur + dt, clip.id);
        let newDur = Math.max(0.25, newEnd - origStart);
        if (clip.type === 'video' && clip.sourceDuration && !clip.procedural) {
          const maxDur = Math.max(0.25, (clip.sourceDuration - clip.sourceStart) / (clip.speed || 1));
          newDur = Math.min(newDur, maxDur);
        }
        clip.duration = newDur;
        clipEl.style.width = `${Math.max(18, clip.duration * state.zoom)}px`;
      } else {
        // Move clip horizontally (+ vertically onto compatible track!)
        clip.start = snapTime(origStart + dt, clip.id);
        clipEl.style.left = `${clip.start * state.zoom}px`;
        const elBelow = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.classList?.contains('track-lane'));
        if (elBelow && elBelow.dataset.trackId !== clip.trackId) {
          const targetTrack = state.tracks.find((t) => t.id === elBelow.dataset.trackId);
          if (targetTrack && !targetTrack.locked) {
            const isAudioClip = clip.type === 'audio' || clip.type === 'sfx';
            if ((isAudioClip && targetTrack.type === 'audio') || (!isAudioClip && targetTrack.type !== 'audio')) {
              clip.trackId = targetTrack.id;
              state.selectedTrackId = targetTrack.id;
            }
          }
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        pushHistory();
        emit('timeline');
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  // Drag & Drop assets from Folders straight onto any lane!
  laneContainer?.addEventListener('dragover', (e) => {
    const lane = e.target.closest('.track-lane');
    if (!lane) return;
    e.preventDefault();
    laneContainer.querySelectorAll('.track-lane').forEach((l) => l.classList.remove('drag-over'));
    lane.classList.add('drag-over');
  });
  laneContainer?.addEventListener('dragleave', (e) => {
    const lane = e.target.closest('.track-lane');
    if (lane) lane.classList.remove('drag-over');
  });
  laneContainer?.addEventListener('drop', (e) => {
    e.preventDefault();
    laneContainer.querySelectorAll('.track-lane').forEach((l) => l.classList.remove('drag-over'));
    const lane = e.target.closest('.track-lane');
    if (!lane) return;
    const assetId = e.dataTransfer.getData('text/cutflow-asset');
    if (!assetId) return;
    const rect = lane.getBoundingClientRect();
    const dropTime = snapTime((e.clientX - rect.left) / state.zoom);
    addAssetToTimeline(assetId, lane.dataset.trackId, dropTime);
  });

  // Ctrl + Wheel zoom on timeline
  scroll?.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      state.zoom = clamp(state.zoom + (e.deltaY < 0 ? 12 : -12), 15, 240);
      const sl = document.getElementById('tlZoomSlider');
      if (sl) sl.value = String(state.zoom);
      renderTimeline();
    }
  }, { passive: false });
}
