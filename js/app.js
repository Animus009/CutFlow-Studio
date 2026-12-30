// CutFlow Studio — Main Application Orchestrator

import {
  state, subscribe, emit, pushHistory, undo, redo, canUndo, canRedo,
  getTotalDuration, getSelectedClip, setAspectRatio, makeClip, serializeProject,
} from './state.js';
import {
  SKILL_PACKS, getAllPresets, applyPreset, loadCustomPresets,
  COLOR_LUTS, FX_OVERLAYS, TITLE_TEMPLATES, ELEMENTS, importSkillFiles,
} from './skills-presets.js';
import {
  loadFoldersFromStorage, deleteFolder, moveAssetToFolder, deleteAsset,
  importMediaFiles, addAssetToTimeline,
} from './folders.js';
import { renderTimeline, updatePlayheadPosition, bindTimelineEvents, setSeekHandler, splitAtPlayhead, duplicateSelectedClip, deleteSelectedClip, addMarkerAtPlayhead, addTrack, freezeFrameAtPlayhead, exportTimelineSrt } from './timeline.js';
import { renderFrameAt, fitPreviewStage, pauseAllVideoElements } from './renderer.js';
import { renderInspector } from './inspector.js';
import { audioEngine, FREE_MUSIC_LIBRARY } from './audio-engine.js';
import { generateProceduralAsset, generateStarterAudio } from './media-generator.js';
import { exportSnapshotPNG } from './export-engine.js';
import { openScriptStudioModal } from './script-studio.js';
import { openCapcutCaptionsModal, CAPTION_STYLES, LANGUAGES_600 } from './captions-studio.js';
import { ALL_TRANSITIONS_700, TRANSITION_CATEGORIES } from './transitions-library.js';
import { ALL_SFX_500, SFX_CATEGORIES } from './sfx-library.js';
import { openLocalEngineModal } from './local-engine.js';
import {
  openPresetsModal, openAutoEditModal, openExportModal, openVoiceoverModal,
  openStoryboardModal, openQaAuditModal, runAutoChapterMarkers,
  openShortcutsModal, openNewFolderModal, openDemoGeneratorModal,
  openThumbnailModal,
} from './modals.js';
import { clamp, downloadBlob, escapeHtml, formatShortTime, formatTime, toast, uid } from './utils.js';

let mediaSearch = '';
let presetRailPack = 'all';
let presetRailSearch = '';
let transCat = 'all';
let transSearch = '';
let sfxCat = 'all';
let sfxSearch = '';
let rafId = null;
let lastFrameTs = 0;

// ===== LEFT BROWSER PANE RENDERERS =====
function renderBrowserPane() {
  const pane = document.getElementById('browserPane');
  if (!pane) return;

  if (state.activeRailTab === 'media') renderMediaTab(pane);
  else if (state.activeRailTab === 'presets') renderPresetsTab(pane);
  else if (state.activeRailTab === 'audio') renderAudioTab(pane);
  else if (state.activeRailTab === 'titles') renderTitlesTab(pane);
  else if (state.activeRailTab === 'transitions') renderTransitionsTab(pane);
  else if (state.activeRailTab === 'effects') renderEffectsTab(pane);
  else if (state.activeRailTab === 'elements') renderElementsTab(pane);
  else if (state.activeRailTab === 'qa') renderQaTab(pane);
}

function renderMediaTab(pane) {
  const activeFld = state.activeFolderId;
  const visibleAssets = state.assets.filter((a) => {
    const fOk = activeFld === 'all' || a.folderId === activeFld;
    const q = mediaSearch.trim().toLowerCase();
    const qOk = !q || a.name.toLowerCase().includes(q);
    return fOk && qOk;
  });

  pane.innerHTML = `
    <div class="pane-header">
      <div class="pane-title">📁 Media & Folders</div>
      <div style="display:flex;gap:4px;">
        <button class="btn-secondary btn-sm" id="btnGenDemo" title="Generate demo animated video or music">✨ Demo</button>
        <button class="btn-primary btn-sm" id="btnUploadMedia">+ Import</button>
      </div>
    </div>
    <div class="media-layout">
      <div class="folder-strip">
        <div class="folder-strip-head">
          <span class="folder-strip-label">PROJECT FOLDERS</span>
          <button class="mini-btn" id="btnNewFolder" title="Create New Folder">+ Folder</button>
        </div>
        <div class="folder-list">
          ${state.folders.map((f) => {
            const count = f.id === 'all' ? state.assets.length : state.assets.filter((a) => a.folderId === f.id).length;
            return `
              <div class="folder-item ${activeFld === f.id ? 'active' : ''}" data-folder-id="${f.id}">
                <div class="folder-item-left">
                  <span>${f.icon || '📁'}</span>
                  <span class="folder-item-name">${escapeHtml(f.name)}</span>
                </div>
                <div class="folder-item-meta">
                  <span>${count}</span>
                  ${!f.system ? `<button class="folder-del-btn" data-del-folder="${f.id}" title="Delete folder">✕</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="pane-toolbar">
        <input id="mediaSearchInput" class="pane-search" type="search" value="${escapeHtml(mediaSearch)}" placeholder="Search clips & assets…" />
      </div>

      <div class="dropzone-banner" id="mediaDropzone">
        Drop raw videos, images, or audio here — or click to browse
      </div>

      <div class="pane-scroll">
        ${visibleAssets.length ? `
          <div class="asset-grid">
            ${visibleAssets.map((a) => `
              <div class="asset-card" draggable="true" data-asset-id="${a.id}" title="Drag to timeline or folder, or click +">
                <div class="asset-thumb">
                  ${a.thumbUrl
                    ? `<img src="${a.thumbUrl}" alt="${escapeHtml(a.name)}" loading="lazy" />`
                    : `<span style="font-size:24px;opacity:.75;">${a.type === 'audio' || a.type === 'sfx' ? '🎵' : a.type === 'image' ? '🖼️' : '🎬'}</span>`}
                  <span class="asset-type-pill">${a.type}</span>
                  <span class="asset-dur">${formatShortTime(a.duration)}</span>
                  <button class="asset-add-btn" data-add-asset="${a.id}" title="Add to timeline">+</button>
                </div>
                <div class="asset-info">
                  <span class="asset-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>
                  <button class="asset-more" data-del-asset="${a.id}" title="Remove asset">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-state-icon">📂</div>
            <h4>This folder is empty</h4>
            <p>Upload raw files above, drag them from your computer, or click <strong>✨ Demo</strong> to create sample clips.</p>
          </div>
        `}
      </div>
    </div>
  `;

  pane.querySelector('#btnUploadMedia')?.addEventListener('click', () => document.getElementById('fileUploadInput')?.click());
  pane.querySelector('#mediaDropzone')?.addEventListener('click', () => document.getElementById('fileUploadInput')?.click());
  pane.querySelector('#btnGenDemo')?.addEventListener('click', openDemoGeneratorModal);
  pane.querySelector('#btnNewFolder')?.addEventListener('click', openNewFolderModal);

  const searchInp = pane.querySelector('#mediaSearchInput');
  searchInp?.addEventListener('input', (e) => {
    mediaSearch = e.target.value;
    renderMediaTab(pane);
  });
  if (mediaSearch) {
    searchInp?.focus();
    searchInp?.setSelectionRange(mediaSearch.length, mediaSearch.length);
  }

  // Folder selection, delete, and drop target to organize assets
  pane.querySelectorAll('.folder-item').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.dataset.delFolder) {
        e.stopPropagation();
        deleteFolder(e.target.dataset.delFolder);
        return;
      }
      state.activeFolderId = el.dataset.folderId;
      renderMediaTab(pane);
    });
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drag-over');
      const assetId = e.dataTransfer.getData('text/cutflow-asset');
      if (assetId) {
        moveAssetToFolder(assetId, el.dataset.folderId);
      } else if (e.dataTransfer.files?.length) {
        importMediaFiles(e.dataTransfer.files, el.dataset.folderId);
      }
    });
  });

  // OS file dropzone
  const dz = pane.querySelector('#mediaDropzone');
  dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag-over'); });
  dz?.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
  dz?.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('drag-over');
    if (e.dataTransfer.files?.length) importMediaFiles(e.dataTransfer.files);
  });

  // Asset drag to timeline or folder, quick +, and delete
  pane.querySelectorAll('.asset-card').forEach((card) => {
    const aid = card.dataset.assetId;
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/cutflow-asset', aid);
      e.dataTransfer.effectAllowed = 'copyMove';
    });
    card.addEventListener('dblclick', () => addAssetToTimeline(aid));
  });
  pane.querySelectorAll('[data-add-asset]').forEach((b) => {
    b.addEventListener('click', (e) => { e.stopPropagation(); addAssetToTimeline(b.dataset.addAsset); });
  });
  pane.querySelectorAll('[data-del-asset]').forEach((b) => {
    b.addEventListener('click', (e) => { e.stopPropagation(); deleteAsset(b.dataset.delAsset); });
  });
}

function renderPresetsTab(pane) {
  const all = getAllPresets();
  const filtered = all.filter((p) => {
    const okP = presetRailPack === 'all' || p.pack === presetRailPack;
    const q = presetRailSearch.trim().toLowerCase();
    const okQ = !q || p.name.toLowerCase().includes(q) || (p.desc || '').toLowerCase().includes(q);
    return okP && okQ;
  });

  pane.innerHTML = `
    <div class="pane-header">
      <div class="pane-title">✦ All Skills Presets</div>
      <button class="btn-violet btn-sm" id="btnOpenFullPresets">Full View</button>
    </div>
    <div class="pane-toolbar">
      <input id="railPresetSearch" class="pane-search" type="search" value="${escapeHtml(presetRailSearch)}" placeholder="Search presets & skills…" />
      <button class="btn-secondary btn-sm" id="btnQuickImportSkills" title="Import All Skils folder">📂</button>
    </div>
    <div class="chip-row">
      ${SKILL_PACKS.map((sp) => `<button class="chip ${presetRailPack === sp.id ? 'active' : ''}" data-rpack="${sp.id}">${sp.icon} ${sp.name}</button>`).join('')}
    </div>
    <div class="pane-scroll">
      <div class="asset-grid">
        ${filtered.map((p) => `
          <div class="preset-card" data-rpreset="${escapeHtml(p.id)}">
            <div class="preset-card-preview" style="${p.swatch ? `background:${p.swatch}` : ''}">
              <span>${p.icon || '✦'}</span>
              <span class="preset-pack-badge">${escapeHtml(p.pack === 'shot-director' ? 'CAM' : p.pack === 'still-to-film' ? 'FILM' : p.pack === 'threejs-fx' ? '3D FX' : p.pack)}</span>
            </div>
            <div class="preset-title">${escapeHtml(p.name)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  pane.querySelector('#btnOpenFullPresets')?.addEventListener('click', () => openPresetsModal(presetRailPack));
  pane.querySelector('#btnQuickImportSkills')?.addEventListener('click', () => {
    const inp = document.getElementById('skillsFolderInput');
    inp.onchange = async () => {
      const c = await importSkillFiles(inp.files);
      inp.value = '';
      toast(c ? `Imported ${c} skill presets!` : 'No SKILL.md / JSON files found.', c ? 'violet' : 'amber');
      presetRailPack = 'custom';
      renderPresetsTab(pane);
    };
    inp.click();
  });
  const si = pane.querySelector('#railPresetSearch');
  si?.addEventListener('input', (e) => { presetRailSearch = e.target.value; renderPresetsTab(pane); });
  if (presetRailSearch) { si?.focus(); si?.setSelectionRange(presetRailSearch.length, presetRailSearch.length); }
  pane.querySelectorAll('[data-rpack]').forEach((b) => b.addEventListener('click', () => { presetRailPack = b.dataset.rpack; renderPresetsTab(pane); }));
  pane.querySelectorAll('[data-rpreset]').forEach((el) => el.addEventListener('click', () => {
    const preset = all.find((p) => p.id === el.dataset.rpreset);
    const res = applyPreset(preset, {
      onSpecialAction: (act) => {
        if (act === 'storyboard') openStoryboardModal();
        else if (act === 'qa-audit') openQaAuditModal();
        else if (act === 'auto-markers') runAutoChapterMarkers();
      },
    });
    toast(res.message, res.ok ? 'violet' : 'amber');
  }));
}

function renderAudioTab(pane) {
  const sfxFiltered = ALL_SFX_500.filter((s) => {
    const okC = sfxCat === 'all' || s.category === sfxCat;
    const q = sfxSearch.trim().toLowerCase();
    const okQ = !q || s.name.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
    return okC && okQ;
  });
  const sfxShown = sfxFiltered.slice(0, 60);

  pane.innerHTML = `
    <div class="pane-header">
      <div class="pane-title">🎵 Music & 500 SFX</div>
      <div style="display:flex;gap:4px;">
        <button class="mini-btn" id="btnStopAudioPrev" title="Stop preview">■</button>
        <button class="btn-danger btn-sm" id="btnRailRecVO">● Rec</button>
      </div>
    </div>
    <div class="pane-scroll">
      <div class="insp-section-title">Free Music Library (${FREE_MUSIC_LIBRARY.length} Genres)</div>
      ${FREE_MUSIC_LIBRARY.map((m) => `
        <div class="list-card">
          <div class="list-card-info">
            <div class="list-card-title">🎵 ${escapeHtml(m.name)}</div>
            <div class="list-card-sub">${escapeHtml(m.genre)} · ${m.bpm} BPM · ${escapeHtml(m.mood)}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="mini-btn" data-prev-music="${m.id}" title="Preview 6s">▶</button>
            <button class="btn-primary btn-sm" data-add-music="${m.id}">+</button>
          </div>
        </div>
      `).join('')}

      <div class="insp-section-title" style="margin-top:14px;">Free SFX Library (${ALL_SFX_500.length} Sounds)</div>
      <input id="sfxSearchInp" class="pane-search" type="search" value="${escapeHtml(sfxSearch)}" placeholder="Search ${ALL_SFX_500.length} SFX (whoosh, boom, laser, airhorn…)" style="width:100%;margin-bottom:6px;" />
      <div class="chip-row" style="padding:2px 0 8px;border:none;">
        ${SFX_CATEGORIES.map((c) => `<button class="chip teal ${sfxCat === c.id ? 'active' : ''}" data-sfxcat="${c.id}">${c.name}</button>`).join('')}
      </div>
      <div style="font-size:10px;color:var(--text-muted);margin-bottom:6px;">Showing ${sfxShown.length} of ${sfxFiltered.length} matches — search to filter all 500!</div>
      ${sfxShown.map((s) => `
        <div class="list-card">
          <div class="list-card-info">
            <div class="list-card-title">🔊 ${escapeHtml(s.name)}</div>
            <div class="list-card-sub">${escapeHtml(s.desc)}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="mini-btn" data-prev-sfx="${s.id}" title="Preview sound">▶</button>
            <button class="btn-secondary btn-sm" data-add-sfx="${s.id}">+</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  pane.querySelector('#btnRailRecVO')?.addEventListener('click', openVoiceoverModal);
  pane.querySelector('#btnStopAudioPrev')?.addEventListener('click', () => audioEngine.stopPreview());
  const ss = pane.querySelector('#sfxSearchInp');
  ss?.addEventListener('input', (e) => { sfxSearch = e.target.value; renderAudioTab(pane); });
  if (sfxSearch) { ss?.focus(); ss?.setSelectionRange(sfxSearch.length, sfxSearch.length); }
  pane.querySelectorAll('[data-sfxcat]').forEach((b) => b.addEventListener('click', () => { sfxCat = b.dataset.sfxcat; renderAudioTab(pane); }));
  pane.querySelectorAll('[data-prev-music]').forEach((b) => b.addEventListener('click', () => {
    audioEngine.previewMusic(b.dataset.prevMusic, 6);
    toast(`Previewing "${b.dataset.prevMusic}"…`);
  }));
  pane.querySelectorAll('[data-prev-sfx]').forEach((b) => b.addEventListener('click', () => audioEngine.previewSfx(b.dataset.prevSfx)));
  pane.querySelectorAll('[data-add-sfx]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.addSfx;
    const metaInfo = ALL_SFX_500.find((x) => x.id === id);
    const buf = await audioEngine.generateSfx500(id);
    const meta = audioEngine.createAudioAssetMeta(`${metaInfo?.name || id}.wav`, buf, 'sfx', 'sfx');
    pushHistory();
    state.clips.push(makeClip({
      trackId: 'track_a2',
      assetId: meta.id,
      type: 'sfx',
      name: metaInfo?.name || id,
      start: state.playhead,
      duration: buf.duration,
      sourceDuration: buf.duration,
      waveform: Array.from({ length: 32 }, (_, i) => Math.sin((i / 32) * Math.PI) * 0.8 + 0.15),
    }));
    emit('timeline');
    toast(`Added "${metaInfo?.name || id}" SFX at playhead!`);
  }));
  pane.querySelectorAll('[data-add-music]').forEach((b) => b.addEventListener('click', async (e) => {
    const st = b.dataset.addMusic;
    e.currentTarget.disabled = true;
    const asset = await generateStarterAudio(st, `${st[0].toUpperCase() + st.slice(1)} Music.wav`, 'audio', Math.max(16, getTotalDuration()));
    state.assets.unshift(asset);
    pushHistory();
    state.clips.push(makeClip({
      trackId: 'track_a1',
      assetId: asset.id,
      type: 'audio',
      name: asset.name,
      start: 0,
      duration: asset.duration,
      sourceDuration: asset.duration,
      waveform: asset.waveform,
      volume: 0.45,
      fadeIn: 0.5,
      fadeOut: 1.5,
    }));
    emit('assets');
    emit('timeline');
    toast(`Added "${asset.name}" to Track A1!`);
  }));
}

function renderTitlesTab(pane) {
  pane.innerHTML = `
    <div class="pane-header">
      <div class="pane-title">T Titles & Captions</div>
      <button class="btn-primary btn-sm" id="btnOpenCapcutCC">CC ${CAPTION_STYLES.length} Styles</button>
    </div>
    <div class="pane-scroll">
      <div class="list-card" style="cursor:pointer;border-color:var(--accent-violet);background:var(--accent-violet-soft);" id="cardOpenCapcutStudio">
        <div class="list-card-info">
          <div class="list-card-title">✨ AI Captions (Hinglish & Benglish)</div>
          <div class="list-card-sub">${LANGUAGES_600.length} languages · ${CAPTION_STYLES.length} CapCut/VEED styles</div>
        </div>
        <button class="btn-violet btn-sm">Open</button>
      </div>
      ${TITLE_TEMPLATES.map((t) => `
        <div class="list-card" style="cursor:pointer;" data-add-title="${t.id}">
          <div class="list-card-info">
            <div class="list-card-title">${escapeHtml(t.name)}</div>
            <div class="list-card-sub">${escapeHtml(t.text)} · ${t.anim}</div>
          </div>
          <button class="btn-primary btn-sm">+ Add</button>
        </div>
      `).join('')}
    </div>
  `;
  pane.querySelector('#btnOpenCapcutCC')?.addEventListener('click', openCapcutCaptionsModal);
  pane.querySelector('#cardOpenCapcutStudio')?.addEventListener('click', openCapcutCaptionsModal);
  pane.querySelectorAll('[data-add-title]').forEach((el) => {
    el.addEventListener('click', () => {
      const tpl = TITLE_TEMPLATES.find((x) => x.id === el.dataset.addTitle);
      if (!tpl) return;
      pushHistory();
      const clip = makeClip({
        trackId: 'track_t1',
        type: 'text',
        name: tpl.name,
        text: tpl.text,
        subText: tpl.subText,
        textStyle: tpl.style,
        textAnim: tpl.anim,
        fontSize: tpl.fontSize,
        textColor: tpl.textColor,
        bgColor: tpl.bgColor,
        start: state.playhead,
        duration: 3.5,
        y: tpl.style === 'lower-third' || tpl.style === 'subtitle' ? 220 : 0,
      });
      state.clips.push(clip);
      state.selectedClipId = clip.id;
      state.inspectorTab = 'text';
      emit('timeline');
      toast(`Added "${tpl.name}" at playhead`);
    });
  });
}

function renderTransitionsTab(pane) {
  const filtered = ALL_TRANSITIONS_700.filter((tr) => {
    const okC = transCat === 'all' || tr.category === transCat;
    const q = transSearch.trim().toLowerCase();
    const okQ = !q || tr.name.toLowerCase().includes(q) || tr.category.toLowerCase().includes(q);
    return okC && okQ;
  });
  const shown = filtered.slice(0, 72);

  pane.innerHTML = `
    <div class="pane-header">
      <div class="pane-title">◩ Transitions (${ALL_TRANSITIONS_700.length})</div>
      <button class="btn-violet btn-sm" id="btnRandTransAll" title="Apply random transitions to ALL visual clips">🎲 Random All</button>
    </div>
    <div class="pane-toolbar">
      <input id="transSearchInp" class="pane-search" type="search" value="${escapeHtml(transSearch)}" placeholder="Search ${ALL_TRANSITIONS_700.length} transitions (iris, glitch, spin…)" />
    </div>
    <div class="chip-row">
      ${TRANSITION_CATEGORIES.map((c) => `<button class="chip ${transCat === c.id ? 'active' : ''}" data-tcat="${c.id}">${c.name}</button>`).join('')}
    </div>
    <div class="pane-scroll">
      <div style="font-size:10px;color:var(--text-muted);margin-bottom:6px;">Showing ${shown.length} of ${filtered.length} matches — search or pick a category!</div>
      <div class="asset-grid">
        ${shown.map((tr) => `
          <div class="preset-card" data-apply-trans="${tr.id}">
            <div class="preset-card-preview" style="font-size:20px;">
              <span>${tr.icon}</span>
              <span class="preset-pack-badge">${escapeHtml(tr.category)}</span>
            </div>
            <div class="preset-title" title="${escapeHtml(tr.name)}">${escapeHtml(tr.name)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  const ti = pane.querySelector('#transSearchInp');
  ti?.addEventListener('input', (e) => { transSearch = e.target.value; renderTransitionsTab(pane); });
  if (transSearch) { ti?.focus(); ti?.setSelectionRange(transSearch.length, transSearch.length); }
  pane.querySelectorAll('[data-tcat]').forEach((b) => b.addEventListener('click', () => { transCat = b.dataset.tcat; renderTransitionsTab(pane); }));
  pane.querySelector('#btnRandTransAll')?.addEventListener('click', () => {
    const vClips = state.clips.filter((c) => c.type === 'video' || c.type === 'image');
    if (!vClips.length) { toast('Add video/image clips first.', 'amber'); return; }
    pushHistory();
    const pool = filtered.length ? filtered : ALL_TRANSITIONS_700;
    vClips.forEach((c) => {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      c.transitionIn = pick.id;
      c.transitionInDur = 0.55;
    });
    emit('timeline');
    toast(`Applied random transitions across ${vClips.length} clips!`, 'violet');
  });
  pane.querySelectorAll('[data-apply-trans]').forEach((el) => {
    el.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || clip.type === 'audio' || clip.type === 'sfx') {
        toast('Select a video or image clip first.', 'amber');
        return;
      }
      const tr = ALL_TRANSITIONS_700.find((x) => x.id === el.dataset.applyTrans);
      pushHistory();
      clip.transitionIn = tr.id;
      clip.transitionInDur = 0.6;
      emit('timeline');
      toast(`Applied "${tr.name}"!`);
    });
  });
}

function renderEffectsTab(pane) {
  pane.innerHTML = `
    <div class="pane-header"><div class="pane-title">🎨 Color LUTs & 3D FX</div></div>
    <div class="pane-scroll">
      <div class="insp-section-title">Film Color Grades</div>
      <div class="asset-grid" style="margin-bottom:14px;">
        ${COLOR_LUTS.map((l) => `
          <div class="preset-card" data-apply-lut="${l.id}">
            <div class="preset-card-preview" style="background:${l.swatch};height:34px;"></div>
            <div class="preset-title">${escapeHtml(l.name)}</div>
          </div>
        `).join('')}
      </div>
      <div class="insp-section-title">Real-Time 3D / FX Overlays</div>
      <div class="asset-grid">
        ${FX_OVERLAYS.map((f) => `
          <div class="preset-card" data-apply-fx="${f.id}">
            <div class="preset-card-preview" style="height:36px;">${f.icon}</div>
            <div class="preset-title">${escapeHtml(f.name)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  pane.querySelectorAll('[data-apply-lut]').forEach((el) => {
    el.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || clip.type === 'audio' || clip.type === 'sfx') { toast('Select a video/image clip first.', 'amber'); return; }
      const lut = COLOR_LUTS.find((l) => l.id === el.dataset.applyLut);
      pushHistory();
      clip.adjust = { ...clip.adjust, ...(lut?.adjust || {}), lut: lut.id };
      emit('clip');
      toast(`Applied LUT: ${lut.name}`);
    });
  });
  pane.querySelectorAll('[data-apply-fx]').forEach((el) => {
    el.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || clip.type === 'audio' || clip.type === 'sfx') { toast('Select a video/image clip first.', 'amber'); return; }
      pushHistory();
      clip.adjust.fxOverlay = el.dataset.applyFx;
      emit('timeline');
      toast(`Applied FX overlay: ${el.dataset.applyFx}`);
    });
  });
}

function renderElementsTab(pane) {
  pane.innerHTML = `
    <div class="pane-header"><div class="pane-title">⭐ Stickers & Elements</div></div>
    <div class="pane-scroll">
      <div class="asset-grid">
        ${ELEMENTS.map((el) => `
          <div class="preset-card" data-add-el="${el.id}">
            <div class="preset-card-preview" style="font-size:24px;">${el.emoji}</div>
            <div class="preset-title">${escapeHtml(el.name)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  pane.querySelectorAll('[data-add-el]').forEach((card) => {
    card.addEventListener('click', () => {
      const el = ELEMENTS.find((x) => x.id === card.dataset.addEl);
      if (!el) return;
      pushHistory();
      const clip = makeClip({
        trackId: 'track_t1',
        type: 'element',
        name: el.name,
        text: el.emoji,
        textStyle: 'sticker',
        textAnim: 'pop',
        fontSize: el.emoji.length > 2 ? 36 : 76,
        textColor: el.color,
        start: state.playhead,
        duration: 2.5,
        x: 340,
        y: -180,
      });
      state.clips.push(clip);
      state.selectedClipId = clip.id;
      emit('timeline');
      toast(`Added ${el.name} sticker!`);
    });
  });
}

function renderQaTab(pane) {
  pane.innerHTML = `
    <div class="pane-header"><div class="pane-title">👁️ Watch & QA Studio</div></div>
    <div class="pane-scroll">
      <div class="list-card" style="cursor:pointer;" id="qaStoryboardBtn">
        <div class="list-card-info">
          <div class="list-card-title">🎞️ Storyboard Contact Sheet</div>
          <div class="list-card-sub">Capture 9-frame timeline overview strip</div>
        </div>
        <button class="btn-primary btn-sm">Open</button>
      </div>
      <div class="list-card" style="cursor:pointer;" id="qaAuditBtn">
        <div class="list-card-info">
          <div class="list-card-title">🛡️ Flash & Safe-Area QA</div>
          <div class="list-card-sub">Check pacing, loudness & transition safety</div>
        </div>
        <button class="btn-primary btn-sm">Audit</button>
      </div>
      <div class="list-card" style="cursor:pointer;" id="qaMarkersBtn">
        <div class="list-card-info">
          <div class="list-card-title">🚩 Auto Chapter Markers</div>
          <div class="list-card-sub">Tag every clip start on the timeline ruler</div>
        </div>
        <button class="btn-secondary btn-sm">Run</button>
      </div>
      <div class="list-card" style="cursor:pointer;" id="qaSnapshotBtn">
        <div class="list-card-info">
          <div class="list-card-title">📷 Export Frame PNG</div>
          <div class="list-card-sub">Save current monitor frame to Exports folder</div>
        </div>
        <button class="btn-secondary btn-sm">Save</button>
      </div>
      <div class="list-card" style="cursor:pointer;" id="qaThumbBtn">
        <div class="list-card-info">
          <div class="list-card-title">🖼️ Thumbnail Maker (1280×720)</div>
          <div class="list-card-sub">Design bold YouTube / Reels cover PNG</div>
        </div>
        <button class="btn-primary btn-sm">Design</button>
      </div>
      <div class="list-card" style="cursor:pointer;" id="qaSrtBtn">
        <div class="list-card-info">
          <div class="list-card-title">⬇ Export Timeline .SRT</div>
          <div class="list-card-sub">Download subtitle file from caption clips</div>
        </div>
        <button class="btn-secondary btn-sm">Export</button>
      </div>
    </div>
  `;
  pane.querySelector('#qaStoryboardBtn')?.addEventListener('click', openStoryboardModal);
  pane.querySelector('#qaAuditBtn')?.addEventListener('click', openQaAuditModal);
  pane.querySelector('#qaMarkersBtn')?.addEventListener('click', runAutoChapterMarkers);
  pane.querySelector('#qaSnapshotBtn')?.addEventListener('click', exportSnapshotPNG);
  pane.querySelector('#qaThumbBtn')?.addEventListener('click', openThumbnailModal);
  pane.querySelector('#qaSrtBtn')?.addEventListener('click', exportTimelineSrt);
}

// ===== PLAYBACK ENGINE =====
function updateTimecodes() {
  const cur = document.getElementById('tcCurrent');
  const tot = document.getElementById('tcTotal');
  if (cur) cur.textContent = formatTime(state.playhead, true);
  if (tot) tot.textContent = formatTime(getTotalDuration(), true);
}

function updateMeters() {
  const mL = document.getElementById('meterBarL');
  const mR = document.getElementById('meterBarR');
  if (!mL || !mR) return;
  if (!state.isPlaying) {
    mL.style.width = '6%';
    mR.style.width = '6%';
    return;
  }
  const lv = audioEngine.getMeterLevels();
  mL.style.width = `${Math.round(lv.l * 100)}%`;
  mR.style.width = `${Math.round(lv.r * 100)}%`;
}

function seekTo(t) {
  state.playhead = clamp(t, 0, Math.max(getTotalDuration(), 5));
  updatePlayheadPosition();
  updateTimecodes();
  renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
  if (state.isPlaying) {
    audioEngine.scheduleTimeline(state, state.playhead);
  }
}

function setPlaying(playing) {
  state.isPlaying = playing;
  const btn = document.getElementById('btnPlayPause');
  if (btn) btn.textContent = playing ? '⏸' : '▶';

  if (playing) {
    if (state.playhead >= getTotalDuration() - 0.05) state.playhead = 0;
    audioEngine.ensureContext();
    audioEngine.setMasterVolume(state.masterVolume, state.masterMuted);
    audioEngine.scheduleTimeline(state, state.playhead);
    lastFrameTs = performance.now();
    const tick = (now) => {
      if (!state.isPlaying) return;
      const dt = (now - lastFrameTs) / 1000;
      lastFrameTs = now;
      state.playhead += dt;
      const dur = getTotalDuration();
      if (state.playhead >= dur) {
        if (state.loop) {
          state.playhead = 0;
          audioEngine.scheduleTimeline(state, 0);
        } else {
          state.playhead = dur;
          setPlaying(false);
        }
      }
      renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
      updatePlayheadPosition();
      updateTimecodes();
      updateMeters();
      if (state.isPlaying) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  } else {
    if (rafId) cancelAnimationFrame(rafId);
    audioEngine.stopAllScheduled();
    pauseAllVideoElements();
    updateMeters();
    renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
  }
}

// ===== RESIZERS =====
function bindResizers() {
  const bindV = (id, cssVar, invert = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.classList.add('active');
      const startX = e.clientX;
      const rootStyle = document.documentElement.style;
      const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue(cssVar), 10) || 300;
      const onMove = (ev) => {
        const dx = invert ? startX - ev.clientX : ev.clientX - startX;
        rootStyle.setProperty(cssVar, `${clamp(cur + dx, 230, 560)}px`);
        fitPreviewStage();
      };
      const onUp = () => {
        el.classList.remove('active');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  };
  bindV('resizerLeft', '--left-w', false);
  bindV('resizerRight', '--right-w', true);

  const rH = document.getElementById('resizerTimeline');
  rH?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    rH.classList.add('active');
    const startY = e.clientY;
    const cur = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--timeline-h'), 10) || 270;
    const onMove = (ev) => {
      const dy = startY - ev.clientY;
      document.documentElement.style.setProperty('--timeline-h', `${clamp(cur + dy, 150, window.innerHeight * 0.55)}px`);
      fitPreviewStage();
    };
    const onUp = () => {
      rH.classList.remove('active');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

// ===== SYNC UI =====
function syncHeaderBadges() {
  const undoBtn = document.getElementById('btnUndo');
  const redoBtn = document.getElementById('btnRedo');
  if (undoBtn) undoBtn.disabled = !canUndo();
  if (redoBtn) redoBtn.disabled = !canRedo();
  const badge = document.getElementById('presetsCountBadge');
  if (badge) badge.textContent = String(getAllPresets().length);
  const aspectSel = document.getElementById('aspectSelect');
  if (aspectSel && aspectSel.value !== state.project.aspect) aspectSel.value = state.project.aspect;
}

// ===== GLOBAL EVENTS & SHORTCUTS =====
function bindGlobalControls() {
  // Rail tabs
  document.querySelectorAll('.rail-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.rail-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeRailTab = btn.dataset.tab;
      renderBrowserPane();
    });
  });

  // Topbar primary buttons
  document.getElementById('btnScriptStudio')?.addEventListener('click', openScriptStudioModal);
  document.getElementById('btnAutoEdit')?.addEventListener('click', openAutoEditModal);
  document.getElementById('btnPresets')?.addEventListener('click', () => openPresetsModal('all'));
  document.getElementById('btnFoldersQuick')?.addEventListener('click', () => {
    document.querySelectorAll('.rail-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'media'));
    state.activeRailTab = 'media';
    renderBrowserPane();
  });
  document.getElementById('btnRecordVO')?.addEventListener('click', openVoiceoverModal);
  document.getElementById('btnLocalEngine')?.addEventListener('click', openLocalEngineModal);
  document.getElementById('btnExport')?.addEventListener('click', openExportModal);
  document.getElementById('btnShortcuts')?.addEventListener('click', openShortcutsModal);
  document.getElementById('btnUndo')?.addEventListener('click', () => { if (undo()) toast('Undo'); });
  document.getElementById('btnRedo')?.addEventListener('click', () => { if (redo()) toast('Redo'); });
  document.getElementById('btnNewProject')?.addEventListener('click', () => {
    if (!confirm('Start a new empty project? (Uploaded folder media stays safe.)')) return;
    pushHistory();
    state.clips = [];
    state.markers = [];
    state.selectedClipId = null;
    state.playhead = 0;
    state.project.title = 'New Project';
    const ti = document.getElementById('projectTitleInput');
    if (ti) ti.value = 'New Project';
    emit('timeline');
    toast('Started new project — media folders preserved!');
  });

  document.getElementById('projectTitleInput')?.addEventListener('change', (e) => {
    state.project.title = e.target.value.trim() || 'Untitled Project';
    pushHistory();
  });
  document.getElementById('aspectSelect')?.addEventListener('change', (e) => setAspectRatio(e.target.value));

  // Save & Load project JSON
  document.getElementById('btnSaveProject')?.addEventListener('click', () => {
    const json = JSON.stringify(serializeProject(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    downloadBlob(blob, `${(state.project.title || 'cutflow-project').replace(/\s+/g, '-')}.json`);
    toast('Project JSON saved!');
  });
  document.getElementById('btnLoadProject')?.addEventListener('click', () => {
    document.getElementById('projectFileInput')?.click();
  });
  document.getElementById('projectFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.project) state.project = data.project;
      if (Array.isArray(data.tracks)) state.tracks = data.tracks;
      if (Array.isArray(data.clips)) state.clips = data.clips;
      if (Array.isArray(data.markers)) state.markers = data.markers;
      if (Array.isArray(data.folders)) state.folders = data.folders;
      if (Array.isArray(data.customPresets)) state.customPresets = data.customPresets;
      state.playhead = 0;
      state.selectedClipId = state.clips[0]?.id || null;
      document.getElementById('projectTitleInput').value = state.project.title || 'Loaded Project';
      pushHistory();
      emit('timeline');
      emit('assets');
      emit('aspect');
      toast('Project loaded!');
    } catch {
      toast('Invalid project JSON file.', 'error');
    }
    e.target.value = '';
  });

  // Hidden media uploader
  document.getElementById('fileUploadInput')?.addEventListener('change', (e) => {
    if (e.target.files?.length) importMediaFiles(e.target.files);
    e.target.value = '';
  });

  // Preview monitor buttons
  document.getElementById('btnToggleGrid')?.addEventListener('click', (e) => {
    state.showGrid = !state.showGrid;
    e.currentTarget.classList.toggle('active', state.showGrid);
    document.getElementById('guideGrid')?.classList.toggle('hidden', !state.showGrid);
  });
  document.getElementById('btnToggleSafe')?.addEventListener('click', (e) => {
    state.showSafe = !state.showSafe;
    e.currentTarget.classList.toggle('active', state.showSafe);
    document.getElementById('guideSafe')?.classList.toggle('hidden', !state.showSafe);
  });
  document.getElementById('btnSnapshot')?.addEventListener('click', exportSnapshotPNG);
  document.getElementById('btnFullscreenPreview')?.addEventListener('click', () => {
    const st = document.getElementById('previewStage');
    if (st?.requestFullscreen) st.requestFullscreen().catch(() => {});
  });

  // Transport controls
  document.getElementById('btnPlayPause')?.addEventListener('click', () => setPlaying(!state.isPlaying));
  document.getElementById('btnJumpStart')?.addEventListener('click', () => seekTo(0));
  document.getElementById('btnJumpEnd')?.addEventListener('click', () => seekTo(getTotalDuration()));
  document.getElementById('btnStepBack')?.addEventListener('click', () => seekTo(state.playhead - 1 / state.project.fps));
  document.getElementById('btnStepFwd')?.addEventListener('click', () => seekTo(state.playhead + 1 / state.project.fps));
  document.getElementById('btnLoop')?.addEventListener('click', (e) => {
    state.loop = !state.loop;
    e.currentTarget.classList.toggle('active', state.loop);
  });
  document.getElementById('btnMasterMute')?.addEventListener('click', (e) => {
    state.masterMuted = !state.masterMuted;
    e.currentTarget.textContent = state.masterMuted ? '🔇' : '🔊';
    audioEngine.setMasterVolume(state.masterVolume, state.masterMuted);
  });
  document.getElementById('masterVolumeSlider')?.addEventListener('input', (e) => {
    state.masterVolume = Number(e.target.value);
    audioEngine.setMasterVolume(state.masterVolume, state.masterMuted);
  });

  // Timeline toolbar
  const setTool = (tool) => {
    state.tool = tool;
    document.getElementById('toolSelect')?.classList.toggle('active', tool === 'select');
    document.getElementById('toolRazor')?.classList.toggle('active', tool === 'razor');
    renderTimeline();
  };
  document.getElementById('toolSelect')?.addEventListener('click', () => setTool('select'));
  document.getElementById('toolRazor')?.addEventListener('click', () => setTool('razor'));
  document.getElementById('btnSplit')?.addEventListener('click', splitAtPlayhead);
  document.getElementById('btnDuplicate')?.addEventListener('click', duplicateSelectedClip);
  document.getElementById('btnDeleteClip')?.addEventListener('click', () => deleteSelectedClip(false));
  document.getElementById('btnRippleDelete')?.addEventListener('click', () => deleteSelectedClip(true));
  document.getElementById('btnFreezeFrame')?.addEventListener('click', freezeFrameAtPlayhead);
  document.getElementById('btnCaptions')?.addEventListener('click', openCapcutCaptionsModal);
  document.getElementById('btnAddMarker')?.addEventListener('click', () => addMarkerAtPlayhead());
  document.getElementById('btnAddTrackVideo')?.addEventListener('click', () => addTrack('video'));
  document.getElementById('btnAddTrackAudio')?.addEventListener('click', () => addTrack('audio'));
  document.getElementById('btnSnapToggle')?.addEventListener('click', (e) => {
    state.snap = !state.snap;
    e.currentTarget.classList.toggle('active', state.snap);
  });
  document.getElementById('tlZoomSlider')?.addEventListener('input', (e) => {
    state.zoom = Number(e.target.value);
    renderTimeline();
  });
  document.getElementById('btnZoomIn')?.addEventListener('click', () => {
    state.zoom = clamp(state.zoom + 16, 15, 240);
    document.getElementById('tlZoomSlider').value = String(state.zoom);
    renderTimeline();
  });
  document.getElementById('btnZoomOut')?.addEventListener('click', () => {
    state.zoom = clamp(state.zoom - 16, 15, 240);
    document.getElementById('tlZoomSlider').value = String(state.zoom);
    renderTimeline();
  });
  document.getElementById('btnZoomFit')?.addEventListener('click', () => {
    const sc = document.getElementById('timelineScroll');
    const dur = Math.max(getTotalDuration() + 2, 10);
    state.zoom = clamp(Math.floor(((sc?.clientWidth || 900) - 40) / dur), 15, 240);
    document.getElementById('tlZoomSlider').value = String(state.zoom);
    renderTimeline();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.isPlaying); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); redo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); splitAtPlayhead(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelectedClip(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') { e.preventDefault(); openExportModal(); }
    else if (e.key.toLowerCase() === 's') splitAtPlayhead();
    else if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelectedClip(e.shiftKey); }
    else if (e.key.toLowerCase() === 'v') setTool('select');
    else if (e.key.toLowerCase() === 'c') setTool('razor');
    else if (e.key.toLowerCase() === 'm') addMarkerAtPlayhead();
    else if (e.key === 'ArrowLeft') seekTo(state.playhead - 1 / state.project.fps);
    else if (e.key === 'ArrowRight') seekTo(state.playhead + 1 / state.project.fps);
    else if (e.key === 'Home') seekTo(0);
    else if (e.key === 'End') seekTo(getTotalDuration());
    else if (e.key.toLowerCase() === 'j') seekTo(state.playhead - 1);
    else if (e.key.toLowerCase() === 'k') setPlaying(false);
    else if (e.key.toLowerCase() === 'l') setPlaying(true);
    else if (e.key === '?') openShortcutsModal();
  });

  window.addEventListener('resize', () => {
    fitPreviewStage();
    renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
  });
}

// ===== BOOTSTRAP STARTER DEMO PROJECT =====
async function loadStarterDemo() {
  state.project.title = 'CutFlow Demo Reel';
  const titleInp = document.getElementById('projectTitleInput');
  if (titleInp) titleInp.value = state.project.title;

  const scene1 = await generateProceduralAsset('cyberpunk', 'raw', '01_Neon_Skyline.mp4', 5.0);
  const scene2 = await generateProceduralAsset('sunset', 'raw', '02_Golden_Horizon.mp4', 4.5);
  const scene3 = await generateProceduralAsset('arctic', 'broll', '03_Nolan_Steel.mp4', 5.0);
  const scene4 = await generateProceduralAsset('emerald', 'broll', '04_Emerald_Mist.mp4', 4.0);
  state.assets.push(scene1, scene2, scene3, scene4);

  state.clips.push(
    makeClip({
      trackId: 'track_v1', assetId: scene1.id, type: 'video', name: scene1.name,
      start: 0, duration: 4.5, sourceDuration: 5.0, procedural: scene1.procedural,
      cameraMove: 'push-in', transitionIn: 'fade', transitionInDur: 0.6,
      adjust: { lut: 'cyber-neon', contrast: 120, saturation: 128, vignette: 24, fxOverlay: 'embers' },
    }),
    makeClip({
      trackId: 'track_v1', assetId: scene2.id, type: 'video', name: scene2.name,
      start: 4.5, duration: 4.0, sourceDuration: 4.5, procedural: scene2.procedural,
      cameraMove: 'orbit-cw', transitionIn: 'dissolve', transitionInDur: 0.55,
      adjust: { lut: 'golden-kodak', contrast: 112, saturation: 120, temperature: 22, grain: 14, fxOverlay: 'lens-flare' },
    }),
    makeClip({
      trackId: 'track_v1', assetId: scene3.id, type: 'video', name: scene3.name,
      start: 8.5, duration: 4.5, sourceDuration: 5.0, procedural: scene3.procedural,
      cameraMove: 'crane-rise', transitionIn: 'flash', transitionInDur: 0.4, transitionOut: 'fade', transitionOutDur: 0.8,
      adjust: { lut: 'nolan-steel', contrast: 126, saturation: 74, temperature: -20, vignette: 32, letterbox: 100, fxOverlay: 'starfield' },
    }),
    makeClip({
      trackId: 'track_t1', type: 'text', name: 'Hero Intro Title',
      text: 'CUTFLOW STUDIO', subText: 'FREE EDITOR · AUTO EDIT · ALL SKILLS',
      start: 0.4, duration: 3.6, textStyle: 'clean', textAnim: 'zoom', fontSize: 64,
      textColor: '#ffffff', y: -15,
    }),
    makeClip({
      trackId: 'track_t1', type: 'text', name: 'Lower Third',
      text: 'AUTO EDIT & PRESETS', subText: 'Shot Director · Still-to-Film · 3D FX',
      start: 4.9, duration: 3.2, textStyle: 'lower-third', textAnim: 'slide-up',
      fontSize: 32, textColor: '#ffffff', bgColor: '#00d4b8', y: 215,
    }),
    makeClip({
      trackId: 'track_t1', type: 'text', name: 'Outro CTA',
      text: 'READY TO CREATE', subText: 'DROP YOUR RAW FILES INTO FOLDERS',
      start: 9.2, duration: 3.5, textStyle: 'cinema', textAnim: 'fade',
      fontSize: 44, textColor: '#f8fafc', bgColor: 'rgba(0,0,0,0.68)', y: 0,
    }),
  );

  // Add subtle chapter markers
  state.markers = [
    { id: uid('mk'), time: 0, label: 'Intro Hook', color: '#f59e0b' },
    { id: uid('mk'), time: 4.5, label: 'Golden Cut', color: '#f59e0b' },
    { id: uid('mk'), time: 8.5, label: 'Cinemascope Finale', color: '#f59e0b' },
  ];

  // Attempt background royalty-free music generation (non-blocking)
  generateStarterAudio('cinematic', 'Demo_Cinematic_Bed.wav', 'audio', 13.5).then((music) => {
    state.assets.push(music);
    state.clips.push(makeClip({
      trackId: 'track_a1', assetId: music.id, type: 'audio', name: music.name,
      start: 0, duration: 13.0, sourceDuration: music.duration, waveform: music.waveform,
      volume: 0.48, fadeIn: 0.8, fadeOut: 1.8,
    }));
    emit('timeline');
    emit('assets');
  }).catch(() => {});
}

// ===== INIT =====
async function init() {
  await Promise.all([loadFoldersFromStorage(), loadCustomPresets()]);
  setSeekHandler(seekTo);
  bindTimelineEvents();
  bindGlobalControls();
  bindResizers();

  subscribe((reason) => {
    syncHeaderBadges();
    if (reason === 'render-only') {
      renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
      return;
    }
    if (reason === 'assets' || reason === 'folders' || reason === 'presets') {
      renderBrowserPane();
      return;
    }
    if (reason === 'aspect') {
      fitPreviewStage();
      renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
      renderInspector();
      return;
    }
    renderTimeline();
    renderInspector();
    updateTimecodes();
    renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
    if (reason === 'timeline' || reason === 'history') {
      renderBrowserPane();
    }
  });

  await loadStarterDemo();
  pushHistory();
  fitPreviewStage();
  renderBrowserPane();
  renderTimeline();
  renderInspector();
  updateTimecodes();
  syncHeaderBadges();
  renderFrameAt(document.getElementById('previewCanvas'), 0.6);
  state.playhead = 0.6;
  updatePlayheadPosition();
  updateTimecodes();
}

init();
