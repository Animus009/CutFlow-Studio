// Real Client-Side Video Export Engine
// Uses Canvas.captureStream() + Web Audio stream + MediaRecorder (WebM/MP4 where supported).
// Zero backend, 100% free, private in-browser rendering, saves directly into Downloads AND in-app Exports folder!

import { state, getTotalDuration, emit } from './state.js';
import { renderFrameAt, pauseAllVideoElements } from './renderer.js';
import { audioEngine } from './audio-engine.js';
import { downloadBlob, toast, uid } from './utils.js';

let cancelFlag = false;

export function cancelExport() {
  cancelFlag = true;
}

export function pickSupportedMime(preferMp4 = false) {
  const candidates = preferMp4
    ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  for (const m of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

export async function exportVideo(opts, onProgress = () => {}) {
  cancelFlag = false;
  pauseAllVideoElements();
  const prevPlaying = state.isPlaying;
  const prevPlayhead = state.playhead;
  state.isPlaying = false;

  const fullDur = Math.max(1, getTotalDuration());
  const startSec = Math.max(0, Math.min(fullDur - 0.5, Number(opts.startSec ?? 0)));
  const endSec = Math.max(startSec + 0.5, Math.min(fullDur, Number(opts.endSec ?? fullDur)));
  const duration = Math.max(0.5, endSec - startSec);
  const fps = Number(opts.fps || state.project.fps || 30);

  let outW, outH;
  if (opts.customWidth && opts.customHeight) {
    outW = Math.round(Number(opts.customWidth) / 2) * 2;
    outH = Math.round(Number(opts.customHeight) / 2) * 2;
  } else {
    const scale = Number(opts.scale || 1);
    outW = Math.round((state.project.width * scale) / 2) * 2;
    outH = Math.round((state.project.height * scale) / 2) * 2;
  }
  const bitrate = Number(opts.bitrate || 6_000_000);
  const includeAudio = opts.includeAudio !== false;
  const saveToFolder = opts.saveToFolder !== false;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = outW;
  exportCanvas.height = outH;

  const stream = exportCanvas.captureStream(fps);
  if (includeAudio) {
    const audioStream = audioEngine.getExportAudioStream();
    if (audioStream) {
      audioStream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    }
  }

  const mimeType = pickSupportedMime(opts.format === 'mp4');
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: bitrate,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const safeTitle = (opts.filename || state.project.title || 'cutflow-export')
    .replace(/[^a-z0-9\-_ ]/gi, '')
    .trim()
    .replace(/\s+/g, '-') || 'cutflow-export';
  const finalName = `${safeTitle}_${outW}x${outH}.${ext}`;

  return new Promise((resolve, reject) => {
    recorder.onerror = (e) => reject(e.error || new Error('Recorder failed'));
    recorder.onstop = () => {
      audioEngine.stopAllScheduled();
      state.isPlaying = prevPlaying;
      state.playhead = prevPlayhead;
      if (cancelFlag) {
        reject(new Error('Export cancelled'));
        return;
      }
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      downloadBlob(blob, finalName);
      if (saveToFolder) {
        const url = URL.createObjectURL(blob);
        state.assets.unshift({
          id: uid('exp'),
          name: finalName,
          type: 'video',
          folderId: 'exports',
          duration,
          size: blob.size,
          width: outW,
          height: outH,
          url,
          isObjectUrl: true,
          thumbUrl: exportCanvas.toDataURL('image/jpeg', 0.7),
          createdAt: Date.now(),
        });
        emit('assets');
      }
      resolve({ blob, filename: finalName, size: blob.size, mimeType, width: outW, height: outH });
    };

    recorder.start(250);
    if (includeAudio) {
      audioEngine.setMasterVolume(state.masterVolume, state.masterMuted);
      audioEngine.scheduleTimeline(state, startSec);
    }

    const startWall = performance.now();
    const tick = () => {
      if (cancelFlag) {
        try { recorder.stop(); } catch {}
        return;
      }
      const elapsed = (performance.now() - startWall) / 1000;
      const t = Math.min(endSec, startSec + elapsed);
      renderFrameAt(exportCanvas, t, { skipOverlay: true });
      const eta = Math.max(0, duration - elapsed);
      onProgress({
        time: elapsed,
        duration,
        eta,
        percent: Math.min(100, Math.round((elapsed / duration) * 100)),
      });
      if (elapsed >= duration) {
        setTimeout(() => {
          try { recorder.stop(); } catch {}
        }, 120);
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

// Export first active music/audio buffer as WAV (Audio-Only Export)
export function exportAudioOnlyWav() {
  const firstAudio = state.clips.find((c) => (c.type === 'audio' || c.type === 'sfx') && audioEngine.audioBuffers.has(c.assetId));
  if (!firstAudio) {
    toast('No audio clip found on timeline to export.', 'amber');
    return;
  }
  const buf = audioEngine.audioBuffers.get(firstAudio.assetId);
  const wav = audioEngine.audioBufferToWav(buf);
  const name = `${(state.project.title || 'audio').replace(/\s+/g, '-')}.wav`;
  downloadBlob(wav, name);
  toast(`Exported audio track "${name}"!`);
}

// Save single frame PNG snapshot + store in Exports folder
export function exportSnapshotPNG() {
  const canvas = document.getElementById('previewCanvas');
  if (!canvas) return;
  renderFrameAt(canvas, state.playhead, { skipOverlay: true });
  canvas.toBlob((blob) => {
    if (!blob) return;
    const name = `${(state.project.title || 'snapshot').replace(/[^a-z0-9-_]/gi, '_')}_${state.playhead.toFixed(2)}s.png`;
    downloadBlob(blob, name);
    state.assets.unshift({
      id: uid('snap'),
      name,
      type: 'image',
      folderId: 'exports',
      duration: 4,
      size: blob.size,
      width: canvas.width,
      height: canvas.height,
      url: URL.createObjectURL(blob),
      isObjectUrl: true,
      thumbUrl: canvas.toDataURL('image/jpeg', 0.7),
      createdAt: Date.now(),
    });
    emit('assets');
    toast(`Snapshot saved to Downloads & Exports folder!`);
  }, 'image/png');
}
