// In-app Folder & Asset Manager
// Users can create/rename/delete folders (Raw Footage, B-Roll, Audio, SFX, Assets, Exports, custom folders),
// drag files from OS desktop into folders, move assets between folders, and drag assets straight onto the timeline!

import { state, emit, pushHistory, mediaCache, makeClip } from './state.js';
import { saveBlob, deleteBlob, kvSet, kvGet } from './storage.js';
import { audioEngine } from './audio-engine.js';
import { uid, extractWaveformFromAudioBuffer, generatePseudoWaveform, toast } from './utils.js';

export async function loadFoldersFromStorage() {
  const saved = await kvGet('folders', null);
  if (Array.isArray(saved) && saved.length) {
    state.folders = saved;
  }
}

export async function saveFoldersToStorage() {
  await kvSet('folders', state.folders);
}

export async function createFolder(name, icon = '📁') {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const folder = { id: uid('fld'), name: clean, icon, system: false };
  state.folders.push(folder);
  state.activeFolderId = folder.id;
  await saveFoldersToStorage();
  pushHistory();
  emit('folders');
  toast(`Created folder "${clean}"`);
  return folder;
}

export async function renameFolder(folderId, newName) {
  const folder = state.folders.find((f) => f.id === folderId);
  if (!folder || folder.system) return false;
  const clean = String(newName || '').trim();
  if (!clean) return false;
  folder.name = clean;
  await saveFoldersToStorage();
  emit('folders');
  return true;
}

export async function deleteFolder(folderId) {
  const idx = state.folders.findIndex((f) => f.id === folderId);
  if (idx === -1 || state.folders[idx].system) return false;
  const name = state.folders[idx].name;
  // Move contained assets back to Raw Footage rather than deleting user files!
  state.assets.forEach((a) => {
    if (a.folderId === folderId) a.folderId = 'raw';
  });
  state.folders.splice(idx, 1);
  if (state.activeFolderId === folderId) state.activeFolderId = 'all';
  await saveFoldersToStorage();
  emit('folders');
  toast(`Deleted folder "${name}" (files moved to Raw Footage)`, 'amber');
  return true;
}

export function moveAssetToFolder(assetId, folderId) {
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset || folderId === 'all') return false;
  asset.folderId = folderId;
  emit('assets');
  const f = state.folders.find((x) => x.id === folderId);
  toast(`Moved "${asset.name}" → ${f?.name || 'folder'}`);
  return true;
}

export async function deleteAsset(assetId) {
  const idx = state.assets.findIndex((a) => a.id === assetId);
  if (idx === -1) return;
  const asset = state.assets[idx];
  if (asset.isObjectUrl && asset.url) {
    try { URL.revokeObjectURL(asset.url); } catch {}
  }
  mediaCache.delete(assetId);
  audioEngine.audioBuffers.delete(assetId);
  await deleteBlob(assetId);
  state.assets.splice(idx, 1);
  emit('assets');
  toast(`Removed "${asset.name}"`);
}

function inferFolderForType(type, activeFolderId) {
  if (activeFolderId && activeFolderId !== 'all' && activeFolderId !== 'exports') {
    return activeFolderId;
  }
  if (type === 'audio') return 'audio';
  if (type === 'image') return 'assets';
  return 'raw';
}

function captureVideoThumbnail(videoEl) {
  return new Promise((resolve) => {
    try {
      const c = document.createElement('canvas');
      c.width = 280;
      c.height = Math.max(120, Math.round((videoEl.videoHeight / Math.max(1, videoEl.videoWidth)) * 280)) || 158;
      const ctx = c.getContext('2d');
      ctx.drawImage(videoEl, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.78));
    } catch {
      resolve(null);
    }
  });
}

// Import one or more real files from user's computer into the active folder
export async function importMediaFiles(fileList, targetFolderId = null) {
  const files = Array.from(fileList || []);
  let count = 0;
  for (const file of files) {
    const mime = file.type || '';
    let type = 'video';
    if (mime.startsWith('image/')) type = 'image';
    else if (mime.startsWith('audio/')) type = 'audio';
    else if (!mime.startsWith('video/')) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) type = 'image';
      else if (['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'].includes(ext)) type = 'audio';
      else if (!['mp4', 'webm', 'mov', 'mkv', 'm4v', 'avi'].includes(ext)) continue;
    }

    const id = uid('asset');
    const url = URL.createObjectURL(file);
    const folderId = inferFolderForType(type, targetFolderId || state.activeFolderId);
    let duration = 5;
    let width = 1280;
    let height = 720;
    let thumbUrl = null;
    let waveform = null;

    if (type === 'image') {
      const img = new Image();
      img.src = url;
      await new Promise((res) => { img.onload = res; img.onerror = res; });
      width = img.naturalWidth || 1280;
      height = img.naturalHeight || 720;
      thumbUrl = url;
      mediaCache.set(id, img);
    } else if (type === 'video') {
      const vid = document.createElement('video');
      vid.src = url;
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      await new Promise((res) => {
        const timer = setTimeout(res, 4000);
        vid.onloadedmetadata = () => { clearTimeout(timer); res(); };
        vid.onerror = () => { clearTimeout(timer); res(); };
      });
      duration = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 6;
      width = vid.videoWidth || 1280;
      height = vid.videoHeight || 720;
      // Seek briefly for thumbnail
      try {
        vid.currentTime = Math.min(0.4, duration * 0.15);
        await new Promise((res) => {
          const t = setTimeout(res, 1500);
          vid.onseeked = () => { clearTimeout(t); res(); };
        });
        thumbUrl = await captureVideoThumbnail(vid);
      } catch {}
      mediaCache.set(id, vid);
      // Try decoding audio track for silence detection & waveform!
      const buf = await audioEngine.decodeBlob(id, file);
      if (buf) waveform = extractWaveformFromAudioBuffer(buf, 80);
      else waveform = generatePseudoWaveform(file.name, 64);
    } else if (type === 'audio') {
      const buf = await audioEngine.decodeBlob(id, file);
      if (buf) {
        duration = buf.duration;
        waveform = extractWaveformFromAudioBuffer(buf, 96);
      } else {
        duration = 10;
        waveform = generatePseudoWaveform(file.name, 80);
      }
    }

    const asset = {
      id,
      name: file.name,
      type,
      folderId,
      duration,
      size: file.size,
      width,
      height,
      url,
      isObjectUrl: true,
      thumbUrl,
      waveform,
      procedural: null,
      createdAt: Date.now(),
    };
    state.assets.unshift(asset);
    saveBlob(id, file).catch(() => {}); // persist locally in IndexedDB
    count++;
  }
  if (count > 0) {
    emit('assets');
    toast(`Imported ${count} file${count > 1 ? 's' : ''} into folder!`);
  }
  return count;
}

// Add an asset from folder directly onto the best timeline track
export function addAssetToTimeline(assetId, targetTrackId = null, atTime = null) {
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) return null;
  pushHistory();

  let trackId = targetTrackId;
  if (!trackId) {
    if (asset.type === 'audio') trackId = 'track_a1';
    else if (asset.type === 'sfx') trackId = 'track_a2';
    else trackId = 'track_v1';
  }

  // Default placement: append to end of target track
  let start = atTime;
  if (start === null || start === undefined) {
    const onTrack = state.clips.filter((c) => c.trackId === trackId);
    start = onTrack.reduce((max, c) => Math.max(max, c.start + c.duration), 0);
  }

  const clip = makeClip({
    trackId,
    assetId: asset.id,
    type: asset.type === 'sfx' ? 'sfx' : asset.type,
    name: asset.name,
    start: Math.max(0, start),
    duration: asset.type === 'image' ? 4.5 : Math.max(0.5, asset.duration || 5),
    sourceDuration: Math.max(0.5, asset.duration || 5),
    waveform: asset.waveform,
    procedural: asset.procedural || null,
    volume: asset.type === 'audio' ? 0.65 : 1,
    fadeIn: asset.type === 'audio' ? 0.6 : 0,
    fadeOut: asset.type === 'audio' ? 1.0 : 0,
  });

  state.clips.push(clip);
  state.selectedClipId = clip.id;
  state.selectedTrackId = trackId;
  emit('timeline');
  toast(`Added "${asset.name}" to timeline`);
  return clip;
}
