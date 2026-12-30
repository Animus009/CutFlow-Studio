// Studio Modals: Presets & All-Skills Library (with Import Folder),
// Auto Edit Wizard, Export Video Dialog, Voiceover Recorder, Storyboard & QA,
// Keyboard Shortcuts, and Procedural Demo Clip Generator

import { state, emit, pushHistory, getTotalDuration, getSelectedClip, makeClip, mediaCache } from './state.js';
import { SKILL_PACKS, getAllPresets, applyPreset, importSkillFiles, saveClipAsPreset } from './skills-presets.js';
import { AUTO_EDIT_STYLES, runAutoEdit } from './auto-edit.js';
import { exportVideo, cancelExport, exportSnapshotPNG, exportAudioOnlyWav } from './export-engine.js';
import { audioEngine, FREE_MUSIC_LIBRARY } from './audio-engine.js';
import { renderFrameAt } from './renderer.js';
import { PROCEDURAL_THEMES, generateProceduralAsset, generateStarterAudio } from './media-generator.js';
import { createFolder } from './folders.js';
import { exportTimelineSrt } from './timeline.js';
import { ASPECT_MAP, downloadBlob, escapeHtml, formatFileSize, formatShortTime, toast, uid } from './utils.js';
import { serializeProject, setAspectRatio } from './state.js';

export function closeModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;
  root.classList.add('hidden');
  root.innerHTML = '';
}

function openModal(html, sizeClass = '') {
  const root = document.getElementById('modalRoot');
  if (!root) return null;
  root.innerHTML = `<div class="modal-card ${sizeClass}">${html}</div>`;
  root.classList.remove('hidden');
  root.onclick = (e) => {
    if (e.target === root) closeModal();
  };
  root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
  return root.querySelector('.modal-card');
}

// 1. ALL-SKILLS PRESETS MODAL
export function openPresetsModal(initialPack = 'all') {
  let activePack = initialPack;
  let query = '';
  let applyAll = false;

  const render = () => {
    const all = getAllPresets();
    const filtered = all.filter((p) => {
      const packOk = activePack === 'all' || p.pack === activePack;
      const q = query.trim().toLowerCase();
      const qOk = !q || p.name.toLowerCase().includes(q) || (p.desc || '').toLowerCase().includes(q) || (p.pack || '').toLowerCase().includes(q);
      return packOk && qOk;
    });

    const card = openModal(`
      <div class="modal-head">
        <div class="modal-title">✦ All-Skills Presets Library <span class="badge-count" style="background:var(--accent-violet-soft);color:#ddd6fe;">${all.length} Presets</span></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="btn-secondary btn-sm" id="btnImportSkillsFolder" title="Drop your entire 'All Skils' folder from Desktop">📂 Import Skills Folder</button>
          <button class="btn-secondary btn-sm" id="btnImportSkillsFile" title="Import JSON or SKILL.md files">📄 Import .md/.json</button>
          <button class="icon-btn" data-close-modal>✕</button>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border);background:#0f131b;flex-wrap:wrap;">
        <input id="presetModalSearch" class="pane-search" type="search" value="${escapeHtml(query)}" placeholder="Search camera moves, LUTs, 3D FX, blueprints, imported skills…" style="max-width:300px;" />
        <label class="checkbox-row" style="margin-left:auto;font-size:11px;">
          <input type="checkbox" id="presetApplyAll" ${applyAll ? 'checked' : ''} />
          <span>Apply to ALL clips on timeline</span>
        </label>
        <button class="btn-violet btn-sm" id="btnSaveCurrentLook">⭐ Save Current Clip Look</button>
      </div>
      <div class="chip-row" style="padding:8px 16px;">
        ${SKILL_PACKS.map((sp) => {
          const cnt = sp.id === 'all' ? all.length : all.filter((x) => x.pack === sp.id).length;
          return `<button class="chip ${activePack === sp.id ? 'active' : ''}" data-pack="${sp.id}">${sp.icon} ${sp.name} (${cnt})</button>`;
        }).join('')}
      </div>
      <div class="modal-body">
        ${filtered.length ? `
          <div class="preset-modal-grid">
            ${filtered.map((p) => `
              <div class="preset-card" data-preset-id="${escapeHtml(p.id)}">
                <div class="preset-card-preview" style="${p.swatch ? `background:${p.swatch}` : ''}">
                  <span>${p.icon || '✦'}</span>
                  <span class="preset-pack-badge">${escapeHtml(p.pack)}</span>
                </div>
                <div class="preset-title">${escapeHtml(p.name)}</div>
                <div class="preset-desc">${escapeHtml(p.desc || '')}</div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state">
            <div class="empty-state-icon">📦</div>
            <h4>No matching presets found</h4>
            <p>${activePack === 'custom' ? 'Click "Import Skills Folder" above to drop your All Skils folder right into CutFlow Studio!' : 'Try another search term or skill pack tab.'}</p>
          </div>
        `}
      </div>
      <div class="modal-foot" style="justify-content:space-between;">
        <span style="font-size:11px;color:var(--text-muted);">Tip: Imported skills are stored privately in your browser (IndexedDB) — 100% free & works on Vercel.</span>
        <button class="btn-secondary" data-close-modal>Done</button>
      </div>
    `, 'wide');

    card.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', () => { activePack = b.dataset.pack; render(); }));
    const searchEl = card.querySelector('#presetModalSearch');
    searchEl?.addEventListener('input', (e) => { query = e.target.value; render(); });
    if (query) { searchEl?.focus(); searchEl?.setSelectionRange(query.length, query.length); }
    card.querySelector('#presetApplyAll')?.addEventListener('change', (e) => { applyAll = e.target.checked; });

    card.querySelector('#btnImportSkillsFolder')?.addEventListener('click', () => {
      const inp = document.getElementById('skillsFolderInput');
      if (!inp) return;
      inp.onchange = async () => {
        const count = await importSkillFiles(inp.files);
        inp.value = '';
        toast(count > 0 ? `Imported ${count} skill presets from folder!` : 'No new SKILL.md / JSON files found.', count > 0 ? 'violet' : 'amber');
        activePack = 'custom';
        render();
      };
      inp.click();
    });

    card.querySelector('#btnImportSkillsFile')?.addEventListener('click', () => {
      const inp = document.getElementById('skillsJsonInput');
      if (!inp) return;
      inp.onchange = async () => {
        const count = await importSkillFiles(inp.files);
        inp.value = '';
        toast(count > 0 ? `Imported ${count} preset(s)!` : 'No presets found in file.', count > 0 ? 'violet' : 'amber');
        activePack = 'custom';
        render();
      };
      inp.click();
    });

    card.querySelector('#btnSaveCurrentLook')?.addEventListener('click', async () => {
      const clip = getSelectedClip();
      if (!clip) { toast('Select a clip on the timeline first.', 'amber'); return; }
      const name = prompt('Name your new preset:', `${clip.name} Preset`);
      if (!name) return;
      await saveClipAsPreset(clip, name);
      toast(`Saved "${name}"!`, 'violet');
      activePack = 'custom';
      render();
    });

    card.querySelectorAll('.preset-card').forEach((el) => {
      el.addEventListener('click', () => {
        const preset = all.find((p) => p.id === el.dataset.presetId);
        const res = applyPreset(preset, {
          applyToAll: applyAll,
          onSpecialAction: (act) => {
            closeModal();
            if (act === 'storyboard') openStoryboardModal();
            else if (act === 'qa-audit') openQaAuditModal();
            else if (act === 'auto-markers') runAutoChapterMarkers();
          },
        });
        toast(res.message, res.ok ? 'violet' : 'amber');
        if (res.ok && preset?.kind !== 'action') closeModal();
      });
    });
  };
  render();
}

// 2. AUTO EDIT STUDIO WIZARD
export function openAutoEditModal() {
  let selectedStyle = 'reels';

  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">⚡ Auto Edit Studio <span class="badge-count" style="background:var(--accent-soft);color:var(--accent);">100% Free & Local</span></div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div class="insp-section-title">1. Choose Source Clips</div>
      <div class="field-grid-2" style="margin-bottom:14px;">
        <div class="field-row">
          <div class="field-head"><span>Edit Source</span></div>
          <select id="aeSource" class="select-input">
            <option value="timeline">Current Timeline (${state.clips.filter((c) => c.type === 'video' || c.type === 'image').length} visual clips)</option>
            <option value="folder">From Folder…</option>
          </select>
        </div>
        <div class="field-row">
          <div class="field-head"><span>Folder (when selected)</span></div>
          <select id="aeFolder" class="select-input">
            ${state.folders.map((f) => `<option value="${f.id}" ${f.id === 'raw' ? 'selected' : ''}>${f.icon} ${escapeHtml(f.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="insp-section-title">2. Pick Editing Style</div>
      <div class="style-grid">
        ${AUTO_EDIT_STYLES.map((s) => `
          <div class="style-card ${s.id === selectedStyle ? 'selected' : ''}" data-ae-style="${s.id}">
            <div class="style-card-emoji">${s.emoji}</div>
            <div class="style-card-name">${escapeHtml(s.name)}</div>
            <div class="style-card-desc">${escapeHtml(s.desc)}</div>
          </div>
        `).join('')}
      </div>

      <div class="insp-section-title">3. Smart Automation Options</div>
      <div class="field-grid-2" style="margin-bottom:12px;">
        <label class="checkbox-row"><span>Detect & trim silence (dead air)</span><input type="checkbox" id="aeSilence" checked /></label>
        <label class="checkbox-row"><span>Match canvas aspect ratio</span><input type="checkbox" id="aeAspect" checked /></label>
        <label class="checkbox-row"><span>Auto Shot Director camera moves</span><input type="checkbox" id="aeMotion" checked /></label>
        <label class="checkbox-row"><span>Auto Still-to-Film color LUT</span><input type="checkbox" id="aeColor" checked /></label>
        <label class="checkbox-row"><span>Auto transitions synced to style</span><input type="checkbox" id="aeTrans" checked /></label>
        <label class="checkbox-row"><span>Auto intro hook title & outro card</span><input type="checkbox" id="aeTitles" checked /></label>
        <label class="checkbox-row"><span>Add royalty-free beat music & duck</span><input type="checkbox" id="aeMusic" checked /></label>
        <div class="field-row" style="margin:0;">
          <select id="aeDuration" class="select-input">
            <option value="auto">Target Duration: Auto</option>
            <option value="15">Short Reel (15s)</option>
            <option value="30">Standard Short (30s)</option>
            <option value="60">Full Minute (60s)</option>
            <option value="full">Keep Full Length</option>
          </select>
        </div>
      </div>

      <div id="aeProgressWrap" class="hidden">
        <div class="progress-track"><div class="progress-fill" id="aeProgressFill"></div></div>
        <div class="log-box" id="aeLogBox"></div>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" data-close-modal>Cancel</button>
      <button class="cta-auto-edit" id="btnRunAutoEdit">⚡ Run Auto Edit</button>
    </div>
  `, 'wide');

  card.querySelectorAll('.style-card').forEach((sc) => {
    sc.addEventListener('click', () => {
      selectedStyle = sc.dataset.aeStyle;
      card.querySelectorAll('.style-card').forEach((x) => x.classList.toggle('selected', x === sc));
    });
  });

  card.querySelector('#btnRunAutoEdit')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const pWrap = card.querySelector('#aeProgressWrap');
    const pFill = card.querySelector('#aeProgressFill');
    const logBox = card.querySelector('#aeLogBox');
    pWrap.classList.remove('hidden');
    logBox.innerHTML = '';

    try {
      const res = await runAutoEdit({
        styleId: selectedStyle,
        source: card.querySelector('#aeSource').value,
        folderId: card.querySelector('#aeFolder').value,
        removeSilence: card.querySelector('#aeSilence').checked,
        matchAspect: card.querySelector('#aeAspect').checked,
        autoMotion: card.querySelector('#aeMotion').checked,
        autoColor: card.querySelector('#aeColor').checked,
        autoTransitions: card.querySelector('#aeTrans').checked,
        autoTitles: card.querySelector('#aeTitles').checked,
        addMusic: card.querySelector('#aeMusic').checked,
        targetDuration: card.querySelector('#aeDuration').value,
      }, ({ message, percent }) => {
        pFill.style.width = `${percent}%`;
        logBox.innerHTML += `<div>› ${escapeHtml(message)}</div>`;
        logBox.scrollTop = logBox.scrollHeight;
      });
      toast(`Auto Edit done! ${res.cuts} cuts (${res.duration.toFixed(1)}s) — Undo anytime with Ctrl+Z.`);
      setTimeout(() => closeModal(), 700);
    } catch (err) {
      logBox.innerHTML += `<div style="color:#fda4af">✖ ${escapeHtml(err.message)}</div>`;
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });
}

// 3. DETAILED PRO EXPORT STUDIO
export function openExportModal() {
  const fullDur = getTotalDuration();
  const selClip = getSelectedClip();

  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">📤 Export Studio <span class="badge-count" style="background:var(--accent-soft);color:var(--accent);">100% Free & Local</span></div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:14px;">
        <div>
          <div class="field-row">
            <div class="field-head"><span>File Name</span></div>
            <input id="expName" class="text-input" type="text" value="${escapeHtml(state.project.title)}" />
          </div>
          <div class="field-grid-2">
            <div class="field-row">
              <div class="field-head"><span>Aspect Ratio</span></div>
              <select id="expAspect" class="select-input">
                ${Object.entries(ASPECT_MAP).map(([k, v]) => `<option value="${k}" ${state.project.aspect === k ? 'selected' : ''}>${v.label}</option>`).join('')}
              </select>
            </div>
            <div class="field-row">
              <div class="field-head"><span>Format / Codec</span></div>
              <select id="expFmt" class="select-input">
                <option value="webm">WebM (VP9 + Opus — Recommended)</option>
                <option value="mp4">MP4 (H.264 if browser supported)</option>
              </select>
            </div>
            <div class="field-row">
              <div class="field-head"><span>Resolution Preset</span></div>
              <select id="expScale" class="select-input">
                <option value="0.67">480p SD Fast</option>
                <option value="1" selected>720p HD</option>
                <option value="1.5">1080p Full HD</option>
                <option value="2">1440p 2K QHD</option>
                <option value="3">2160p 4K UHD</option>
                <option value="custom">Custom W × H…</option>
              </select>
            </div>
            <div class="field-row">
              <div class="field-head"><span>Frame Rate (FPS)</span></div>
              <select id="expFps" class="select-input">
                ${[24, 25, 30, 48, 50, 60].map((f) => `<option value="${f}" ${f === (state.project.fps || 30) ? 'selected' : ''}>${f} fps${f === 24 ? ' Cinema' : f === 60 ? ' Smooth' : ''}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="expCustomDims" class="field-grid-2 hidden" style="margin-bottom:8px;">
            <div class="field-row"><div class="field-head"><span>Width (px)</span></div><input id="expCW" class="text-input" type="number" min="320" max="3840" step="2" value="1920" /></div>
            <div class="field-row"><div class="field-head"><span>Height (px)</span></div><input id="expCH" class="text-input" type="number" min="320" max="3840" step="2" value="1080" /></div>
          </div>

          <div class="field-row">
            <div class="field-head"><span>Video Bitrate / Quality</span><span class="field-val" id="expBrVal">6.0 Mbps</span></div>
            <input id="expBitrate" type="range" min="1500000" max="25000000" step="500000" value="6000000" />
            <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;">
              ${[[2000000,'Draft'],[4000000,'Standard'],[6000000,'High'],[10000000,'Pro'],[16000000,'Studio'],[25000000,'Master']].map(([v,lbl]) => `<button class="chip teal" data-exp-br="${v}">${lbl}</button>`).join('')}
            </div>
          </div>

          <div class="insp-section-title" style="margin-top:10px;">Export Range</div>
          <div class="field-grid-2">
            <div class="field-row"><div class="field-head"><span>Start (sec)</span></div><input id="expStart" class="text-input" type="number" min="0" step="0.5" value="0" /></div>
            <div class="field-row"><div class="field-head"><span>End (sec)</span></div><input id="expEnd" class="text-input" type="number" min="0.5" step="0.5" value="${fullDur.toFixed(1)}" /></div>
          </div>
          ${selClip ? `<button class="btn-secondary btn-sm" id="expUseClip" style="margin-bottom:8px;">Use Selected Clip Range (${selClip.start.toFixed(1)}s – ${(selClip.start + selClip.duration).toFixed(1)}s)</button>` : ''}
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:12px;">
            <div class="insp-section-title" style="margin-bottom:8px;">Output Summary</div>
            <div class="shortcut-row"><span>Dimensions</span><strong id="expSumDim" style="color:var(--accent);font-family:var(--font-mono);">${state.project.width}×${state.project.height}</strong></div>
            <div class="shortcut-row"><span>Duration</span><strong id="expSumDur" style="font-family:var(--font-mono);">${fullDur.toFixed(1)}s</strong></div>
            <div class="shortcut-row"><span>Est. File Size</span><strong id="expSumSize" style="color:var(--accent-amber);font-family:var(--font-mono);">~${((6000000 * fullDur) / 8 / 1048576).toFixed(1)} MB</strong></div>
            <label class="checkbox-row" style="margin-top:8px;"><span>Include Mixed Audio</span><input id="expAudio" type="checkbox" checked /></label>
            <label class="checkbox-row"><span>Save copy to Exports folder</span><input id="expSaveFld" type="checkbox" checked /></label>
          </div>

          <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:12px;">
            <div class="insp-section-title" style="margin-bottom:8px;">Other Quick Exports</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button class="btn-secondary btn-sm" id="qxPng">📷 Frame PNG</button>
              <button class="btn-secondary btn-sm" id="qxWav">🎵 Audio WAV</button>
              <button class="btn-secondary btn-sm" id="qxSrt">CC Subtitles .SRT</button>
              <button class="btn-secondary btn-sm" id="qxJson">📦 Project JSON</button>
            </div>
          </div>

          <div id="expProgressWrap" class="hidden">
            <div class="field-head">
              <span id="expStatusText">Rendering…</span>
              <span class="field-val" id="expPct">0%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" id="expFill"></div></div>
            <div id="expEta" style="font-size:10.5px;color:var(--text-muted);text-align:right;">ETA: --</div>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" id="btnCancelExp" data-close-modal>Close</button>
      <button class="cta-export" id="btnStartExp">📤 Export Video Now</button>
    </div>
  `, 'wide');

  const updateSummary = () => {
    const sc = card.querySelector('#expScale').value;
    const isCustom = sc === 'custom';
    card.querySelector('#expCustomDims').classList.toggle('hidden', !isCustom);
    const asp = ASPECT_MAP[card.querySelector('#expAspect').value] || state.project;
    const outW = isCustom ? Math.round(Number(card.querySelector('#expCW').value || 1280) / 2) * 2 : Math.round((asp.width * Number(sc)) / 2) * 2;
    const outH = isCustom ? Math.round(Number(card.querySelector('#expCH').value || 720) / 2) * 2 : Math.round((asp.height * Number(sc)) / 2) * 2;
    const s = Math.max(0, Number(card.querySelector('#expStart').value || 0));
    const e = Math.max(s + 0.5, Number(card.querySelector('#expEnd').value || fullDur));
    const dur = e - s;
    const br = Number(card.querySelector('#expBitrate').value || 6000000);
    card.querySelector('#expBrVal').textContent = `${(br / 1000000).toFixed(1)} Mbps`;
    card.querySelector('#expSumDim').textContent = `${outW}×${outH}`;
    card.querySelector('#expSumDur').textContent = `${dur.toFixed(1)}s`;
    card.querySelector('#expSumSize').textContent = `~${Math.max(0.2, ((br + 128000) * dur) / 8 / 1048576).toFixed(1)} MB`;
  };

  ['#expAspect', '#expScale', '#expCW', '#expCH', '#expBitrate', '#expStart', '#expEnd'].forEach((id) => {
    card.querySelector(id)?.addEventListener('input', updateSummary);
    card.querySelector(id)?.addEventListener('change', updateSummary);
  });
  card.querySelectorAll('[data-exp-br]').forEach((b) => b.addEventListener('click', () => {
    card.querySelector('#expBitrate').value = b.dataset.expBr;
    updateSummary();
  }));
  card.querySelector('#expUseClip')?.addEventListener('click', () => {
    card.querySelector('#expStart').value = selClip.start.toFixed(1);
    card.querySelector('#expEnd').value = (selClip.start + selClip.duration).toFixed(1);
    updateSummary();
  });

  // Quick export buttons
  card.querySelector('#qxPng')?.addEventListener('click', exportSnapshotPNG);
  card.querySelector('#qxWav')?.addEventListener('click', exportAudioOnlyWav);
  card.querySelector('#qxSrt')?.addEventListener('click', exportTimelineSrt);
  card.querySelector('#qxJson')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(serializeProject(), null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${(state.project.title || 'cutflow-project').replace(/\s+/g, '-')}.json`);
    toast('Project JSON saved!');
  });

  let exporting = false;
  card.querySelector('#btnCancelExp')?.addEventListener('click', () => {
    if (exporting) cancelExport();
  });

  card.querySelector('#btnStartExp')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    exporting = true;
    const chosenAsp = card.querySelector('#expAspect').value;
    if (chosenAsp !== state.project.aspect) setAspectRatio(chosenAsp);
    const scVal = card.querySelector('#expScale').value;
    card.querySelector('#expProgressWrap').classList.remove('hidden');
    card.querySelector('#btnCancelExp').textContent = 'Cancel Render';
    try {
      const res = await exportVideo({
        filename: card.querySelector('#expName').value,
        scale: scVal === 'custom' ? 1 : Number(scVal),
        customWidth: scVal === 'custom' ? Number(card.querySelector('#expCW').value) : null,
        customHeight: scVal === 'custom' ? Number(card.querySelector('#expCH').value) : null,
        format: card.querySelector('#expFmt').value,
        fps: Number(card.querySelector('#expFps').value),
        bitrate: Number(card.querySelector('#expBitrate').value),
        startSec: Number(card.querySelector('#expStart').value || 0),
        endSec: Number(card.querySelector('#expEnd').value || fullDur),
        includeAudio: card.querySelector('#expAudio').checked,
        saveToFolder: card.querySelector('#expSaveFld').checked,
      }, ({ time, duration, eta, percent }) => {
        card.querySelector('#expFill').style.width = `${percent}%`;
        card.querySelector('#expPct').textContent = `${percent}%`;
        card.querySelector('#expStatusText').textContent = `Rendering ${time.toFixed(1)}s / ${duration.toFixed(1)}s`;
        card.querySelector('#expEta').textContent = `ETA: ~${Math.ceil(eta)}s remaining`;
      });
      toast(`Exported "${res.filename}" (${res.width}×${res.height}, ${formatFileSize(res.size)})!`);
      closeModal();
    } catch (err) {
      toast(err.message || 'Export stopped', 'amber');
      btn.disabled = false;
      exporting = false;
    }
  });
}

// 4. 3-IN-1 STUDIO RECORDER (Voiceover Mic + Screen Recorder + Webcam Recorder)
export function openVoiceoverModal() {
  let mode = 'mic'; // 'mic' | 'screen' | 'cam'
  let recording = false;
  let startTime = 0;
  let timer = null;
  let mediaRecorder = null;
  let activeStream = null;
  let chunks = [];

  const render = () => {
    const card = openModal(`
      <div class="modal-head">
        <div class="modal-title">● Studio Recorder (Free & Local)</div>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="chip-row" style="padding:10px 16px;">
        <button class="chip teal ${mode === 'mic' ? 'active' : ''}" data-rmode="mic">🎙️ Voiceover Mic</button>
        <button class="chip teal ${mode === 'screen' ? 'active' : ''}" data-rmode="screen">🖥️ Screen Capture</button>
        <button class="chip teal ${mode === 'cam' ? 'active' : ''}" data-rmode="cam">📷 Webcam Video</button>
      </div>
      <div class="modal-body" style="text-align:center;padding:22px;">
        <div id="voTimer" style="font-family:var(--font-mono);font-size:32px;font-weight:700;color:var(--accent);margin-bottom:8px;">00:00</div>
        <p id="voHint" style="color:var(--text-secondary);font-size:12px;margin-bottom:18px;">
          ${mode === 'mic' ? 'Records your microphone straight onto Track A2 and saves to Audio & Music.' : mode === 'screen' ? 'Records your screen/tab (+ audio if checked) directly into Raw Footage & Track V1.' : 'Records your webcam video straight into Raw Footage & Track V2 (PIP overlay).'}
        </p>
        <video id="recPrev" autoplay muted playsinline class="hidden" style="width:100%;max-height:200px;border-radius:8px;background:#000;margin-bottom:12px;border:1px solid var(--border);"></video>
        <button class="btn-danger" id="btnVoToggle" style="padding:10px 22px;font-size:13px;">● Start ${mode === 'mic' ? 'Voiceover' : mode === 'screen' ? 'Screen Recording' : 'Webcam Recording'}</button>
      </div>
    `, 'narrow');

    card.querySelectorAll('[data-rmode]').forEach((b) => b.addEventListener('click', () => {
      if (recording) return;
      mode = b.dataset.rmode;
      render();
    }));

    const stopStream = () => {
      if (timer) { clearInterval(timer); timer = null; }
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
      }
    };

    card.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => {
      if (mediaRecorder && recording) {
        mediaRecorder.onstop = () => stopStream();
        try { mediaRecorder.stop(); } catch {}
        recording = false;
      }
      stopStream();
    }));

    card.querySelector('#btnVoToggle')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!recording) {
        try {
          if (mode === 'mic') {
            activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          } else if (mode === 'screen') {
            activeStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
          } else {
            activeStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          }
          if (mode !== 'mic') {
            const pv = card.querySelector('#recPrev');
            if (pv) { pv.srcObject = activeStream; pv.classList.remove('hidden'); }
          }
          chunks = [];
          const mime = mode === 'mic' ? 'audio/webm' : (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus') ? 'video/webm;codecs=vp9,opus' : 'video/webm');
          mediaRecorder = new MediaRecorder(activeStream, MediaRecorder.isTypeSupported(mime) ? { mimeType: mime } : undefined);
          mediaRecorder.ondataavailable = (ev) => { if (ev.data?.size > 0) chunks.push(ev.data); };
          mediaRecorder.onstop = async () => {
            clearInterval(timer);
            stopStream();
            const blob = new Blob(chunks, { type: mime });
            const dur = Math.max(1, (Date.now() - startTime) / 1000);
            const assetId = uid('rec');
            const url = URL.createObjectURL(blob);
            const stamp = new Date().toLocaleTimeString().replace(/:/g, '-');

            if (mode === 'mic') {
              const buf = await audioEngine.decodeBlob(assetId, blob);
              const name = `Voiceover_${stamp}.webm`;
              state.assets.unshift({
                id: assetId, name, type: 'audio', folderId: 'audio', duration: buf?.duration || dur, size: blob.size,
                url, isObjectUrl: true, waveform: Array.from({ length: 48 }, () => 0.25 + Math.random() * 0.65), createdAt: Date.now(),
              });
              pushHistory();
              state.clips.push(makeClip({ trackId: 'track_a2', assetId, type: 'sfx', name, start: state.playhead, duration: buf?.duration || dur, sourceDuration: buf?.duration || dur, volume: 1 }));
            } else {
              const vid = document.createElement('video');
              vid.src = url; vid.muted = true; vid.playsInline = true; vid.preload = 'metadata';
              mediaCache.set(assetId, vid);
              const name = `${mode === 'screen' ? 'Screen' : 'Webcam'}_${stamp}.webm`;
              state.assets.unshift({
                id: assetId, name, type: 'video', folderId: 'raw', duration: dur, size: blob.size,
                width: 1280, height: 720, url, isObjectUrl: true, thumbUrl: null, createdAt: Date.now(),
              });
              pushHistory();
              state.clips.push(makeClip({
                trackId: mode === 'cam' ? 'track_v2' : 'track_v1', assetId, type: 'video', name,
                start: state.playhead, duration: dur, sourceDuration: dur,
                scale: mode === 'cam' ? 0.35 : 1, x: mode === 'cam' ? 380 : 0, y: mode === 'cam' ? 190 : 0,
                cornerRadius: mode === 'cam' ? 28 : 0,
              }));
            }
            emit('assets');
            emit('timeline');
            toast(`Saved ${mode} recording (${dur.toFixed(1)}s) to folder & timeline!`);
            closeModal();
          };
          mediaRecorder.start(250);
          recording = true;
          startTime = Date.now();
          btn.textContent = '■ Stop & Save to Timeline';
          timer = setInterval(() => {
            const sec = (Date.now() - startTime) / 1000;
            const el = card.querySelector('#voTimer');
            if (el) el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
          }, 200);
        } catch (err) {
          stopStream();
          toast(err.message || 'Permission denied or device unavailable.', 'error');
        }
      } else if (mediaRecorder) {
        btn.disabled = true;
        mediaRecorder.stop();
      }
    });
  };
  render();
}

// 10. AUTO-CAPTIONS & SRT STUDIO (Free Web Speech API Dictation + Import/Export SRT)
export function openCaptionsModal() {
  let listening = false;
  let recog = null;
  let lines = [];

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">CC Auto-Captions & SRT Subtitles</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <p style="font-size:11.5px;color:var(--text-secondary);margin-top:0;">
        Create styled subtitle clips directly on Track <strong>T2 (Captions / Subs)</strong> using free browser Speech-to-Text dictation, or import/export standard <code>.srt</code> files.
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <button class="btn-primary btn-sm" id="ccStartDict" ${!SR ? 'disabled' : ''}>🎙️ Start Live Dictation</button>
        <button class="btn-secondary btn-sm" id="ccImportSrt">📂 Import .SRT File</button>
        <button class="btn-secondary btn-sm" id="ccExportSrt">⬇ Export Timeline .SRT</button>
        <input id="ccSrtFile" type="file" accept=".srt,.txt" hidden />
      </div>
      ${!SR ? `<div style="font-size:11px;color:#fbbf24;margin-bottom:8px;">Live Speech-to-Text works in Chrome / Edge. You can still import/export .SRT files anytime!</div>` : ''}
      <textarea id="ccManualBox" class="textarea-input" rows="5" placeholder="Spoken captions appear here live — or type/paste lines (one caption per line) to add evenly timed subtitles to T2!"></textarea>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" data-close-modal>Close</button>
      <button class="cta-auto-edit" id="ccAddToTimeline">Add Captions to T2 Track</button>
    </div>
  `, 'narrow');

  const stopRecog = () => {
    listening = false;
    if (recog) { try { recog.stop(); } catch {} recog = null; }
  };
  card.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', stopRecog));

  card.querySelector('#ccStartDict')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!listening) {
      recog = new SR();
      recog.continuous = true;
      recog.interimResults = false;
      recog.lang = 'en-US';
      recog.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const txt = ev.results[i][0]?.transcript?.trim();
          if (txt) {
            lines.push(txt);
            const box = card.querySelector('#ccManualBox');
            if (box) box.value = lines.join('\n');
          }
        }
      };
      recog.onerror = () => stopRecog();
      recog.start();
      listening = true;
      btn.textContent = '■ Stop Dictation';
      toast('Listening… speak clearly!');
    } else {
      stopRecog();
      btn.textContent = '🎙️ Start Live Dictation';
    }
  });

  card.querySelector('#ccImportSrt')?.addEventListener('click', () => card.querySelector('#ccSrtFile')?.click());
  card.querySelector('#ccSrtFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const raw = await f.text();
    const cleaned = raw.replace(/\r/g, '').split(/\n\n+/).map((blk) => {
      const ls = blk.split('\n').map((l) => l.trim()).filter(Boolean);
      const ti = ls.findIndex((l) => l.includes('-->'));
      return ti >= 0 ? ls.slice(ti + 1).join(' ') : ls.join(' ');
    }).filter(Boolean);
    const box = card.querySelector('#ccManualBox');
    if (box) box.value = cleaned.join('\n');
    toast(`Loaded ${cleaned.length} lines from "${f.name}"!`);
  });
  card.querySelector('#ccExportSrt')?.addEventListener('click', exportTimelineSrt);

  card.querySelector('#ccAddToTimeline')?.addEventListener('click', () => {
    stopRecog();
    const box = card.querySelector('#ccManualBox');
    const items = (box?.value || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!items.length) { toast('Enter or dictate at least one caption line.', 'amber'); return; }
    pushHistory();
    if (!state.tracks.some((t) => t.id === 'track_t2')) {
      state.tracks.splice(1, 0, { id: 'track_t2', name: 'Captions / Subs', badge: 'T2', type: 'text', muted: false, solo: false, hidden: false, locked: false, volume: 1 });
    }
    let cursor = state.playhead;
    items.forEach((txt, i) => {
      const dur = Math.max(1.8, Math.min(5.0, txt.split(/\s+/).length * 0.42));
      state.clips.push(makeClip({
        trackId: 'track_t2', type: 'text', name: `Sub ${i + 1}`, text: txt,
        start: cursor, duration: dur, textStyle: 'subtitle', textColor: '#ffffff',
        bgColor: 'rgba(0,0,0,0.75)', fontSize: state.project.aspect === '9:16' ? 24 : 28,
        textAnim: 'fade', y: 280,
      }));
      cursor += dur;
    });
    emit('timeline');
    toast(`Added ${items.length} synced captions to Track T2!`);
    closeModal();
  });
}

// 11. YOUTUBE THUMBNAIL MAKER (1280×720 High-CTR Cover PNG)
export function openThumbnailModal() {
  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">🖼️ Thumbnail / Cover Maker (1280×720)</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <canvas id="thumbCanvas" width="1280" height="720" style="width:100%;border-radius:8px;border:1px solid var(--border);margin-bottom:10px;background:#000;"></canvas>
      <div class="field-grid-2">
        <div class="field-row">
          <div class="field-head"><span>Big Headline</span></div>
          <input id="thTitle" class="text-input" type="text" value="STOP DOING THIS!" />
        </div>
        <div class="field-row">
          <div class="field-head"><span>Badge Pill</span></div>
          <input id="thBadge" class="text-input" type="text" value="2026 GUIDE" />
        </div>
        <div class="field-row">
          <div class="field-head"><span>Headline Color</span></div>
          <input id="thColor" type="color" value="#fde047" style="width:100%;height:30px;border:1px solid var(--border);border-radius:4px;" />
        </div>
        <div class="field-row">
          <div class="field-head"><span>Border Glow Accent</span></div>
          <input id="thAccent" type="color" value="#00e8c6" style="width:100%;height:30px;border:1px solid var(--border);border-radius:4px;" />
        </div>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" data-close-modal>Close</button>
      <button class="btn-primary" id="thDownload">⬇ Download Thumbnail PNG</button>
    </div>
  `, 'wide');

  const cv = card.querySelector('#thumbCanvas');
  const draw = () => {
    renderFrameAt(cv, state.playhead, { skipOverlay: true });
    const ctx = cv.getContext('2d');
    const title = card.querySelector('#thTitle').value.toUpperCase();
    const badge = card.querySelector('#thBadge').value.toUpperCase();
    const col = card.querySelector('#thColor').value;
    const acc = card.querySelector('#thAccent').value;

    // Dramatic left-bottom contrast gradient
    const g = ctx.createLinearGradient(0, 0, cv.width, cv.height);
    g.addColorStop(0, 'rgba(0,0,0,0.72)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Outer glow frame
    ctx.strokeStyle = acc;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, cv.width - 14, cv.height - 14);

    if (badge) {
      ctx.font = '800 38px Inter, sans-serif';
      const bw = ctx.measureText(badge).width + 44;
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.roundRect(60, 56, bw, 62, 12);
      ctx.fill();
      ctx.fillStyle = '#061513';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, 82, 88);
    }

    if (title) {
      ctx.font = '900 112px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 18;
      ctx.strokeStyle = '#000';
      ctx.lineJoin = 'round';
      const words = title.split(' ');
      const mid = Math.ceil(words.length / 2);
      const line1 = words.slice(0, mid).join(' ');
      const line2 = words.slice(mid).join(' ');
      ctx.strokeText(line1, 60, line2 ? 540 : 620);
      ctx.fillStyle = col;
      ctx.fillText(line1, 60, line2 ? 540 : 620);
      if (line2) {
        ctx.strokeText(line2, 60, 660);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(line2, 60, 660);
      }
    }
  };

  ['#thTitle', '#thBadge', '#thColor', '#thAccent'].forEach((id) => card.querySelector(id)?.addEventListener('input', draw));
  draw();

  card.querySelector('#thDownload')?.addEventListener('click', () => {
    cv.toBlob((blob) => {
      if (!blob) return;
      const name = `${(state.project.title || 'thumbnail').replace(/\s+/g, '-')}_thumb.png`;
      downloadBlob(blob, name);
      state.assets.unshift({
        id: uid('th'), name, type: 'image', folderId: 'exports', duration: 4, size: blob.size,
        width: 1280, height: 720, url: URL.createObjectURL(blob), isObjectUrl: true,
        thumbUrl: cv.toDataURL('image/jpeg', 0.72), createdAt: Date.now(),
      });
      emit('assets');
      toast('Thumbnail PNG saved to Downloads & Exports folder!');
    }, 'image/png');
  });
}

// 5. STORYBOARD STRIP (Watch Skill)
export function openStoryboardModal() {
  const dur = getTotalDuration();
  const count = 9;
  const tiles = [];
  const temp = document.createElement('canvas');
  temp.width = 320;
  temp.height = Math.round((state.project.height / state.project.width) * 320);

  for (let i = 0; i < count; i++) {
    const t = (dur * i) / Math.max(1, count - 1);
    renderFrameAt(temp, Math.min(dur - 0.05, Math.max(0, t)), { skipOverlay: true });
    tiles.push({ time: t, dataUrl: temp.toDataURL('image/jpeg', 0.8) });
  }

  openModal(`
    <div class="modal-head">
      <div class="modal-title">🎞️ Storyboard Contact Sheet (Watch & QA Skill)</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div class="storyboard-grid">
        ${tiles.map((tl, i) => `
          <div class="storyboard-tile">
            <img src="${tl.dataUrl}" alt="Frame ${i + 1}" />
            <div class="storyboard-meta"><span>Shot ${i + 1}</span><span>${formatShortTime(tl.time)}</span></div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" data-close-modal>Close</button>
    </div>
  `, 'wide');
}

// 6. QA AUDIT (Still-to-Film & WebApp QA Skill)
export function openQaAuditModal() {
  const dur = getTotalDuration();
  const vClips = state.clips.filter((c) => c.type === 'video' || c.type === 'image');
  const aClips = state.clips.filter((c) => c.type === 'audio' || c.type === 'sfx');
  const flashCount = vClips.filter((c) => c.transitionIn === 'flash').length;
  const shortClips = vClips.filter((c) => c.duration < 0.7).length;
  const loudClips = aClips.filter((c) => c.volume > 1.2).length;
  const checks = [
    { ok: vClips.length > 0, label: `Visual track populated (${vClips.length} clip${vClips.length === 1 ? '' : 's'})` },
    { ok: flashCount <= 4, label: `Photosensitivity / Flash safety (${flashCount} flash transition${flashCount === 1 ? '' : 's'})` },
    { ok: shortClips === 0, label: `Minimum shot readability (${shortClips} ultra-short <0.7s clip${shortClips === 1 ? '' : 's'})` },
    { ok: loudClips === 0, label: `Audio loudness headroom (${loudClips} clip${loudClips === 1 ? '' : 's'} boosted above 120%)` },
    { ok: state.clips.some((c) => c.type === 'text'), label: `Titles / captions layer present` },
  ];

  openModal(`
    <div class="modal-head">
      <div class="modal-title">🛡️ Timeline & Export QA Inspector</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <p style="color:var(--text-secondary);font-size:12px;margin-top:0;">Automated pre-export quality check — duration <strong>${dur.toFixed(1)}s</strong> · ${state.project.width}×${state.project.height} @ ${state.project.fps}fps.</p>
      ${checks.map((ch) => `
        <div class="list-card">
          <div class="list-card-title">${ch.ok ? '✅' : '⚠️'} ${escapeHtml(ch.label)}</div>
          <span class="clip-mini-tag ${ch.ok ? 'fx' : 'trans'}">${ch.ok ? 'PASS' : 'REVIEW'}</span>
        </div>
      `).join('')}
    </div>
    <div class="modal-foot">
      <button class="btn-primary" data-close-modal>Got It</button>
    </div>
  `, 'narrow');
}

export function runAutoChapterMarkers() {
  const vClips = state.clips.filter((c) => c.trackId === 'track_v1' || c.type === 'video' || c.type === 'image').sort((a, b) => a.start - b.start);
  if (!vClips.length) { toast('Add video clips first.', 'amber'); return; }
  pushHistory();
  state.markers = vClips.map((c, idx) => ({ id: uid('mk'), time: c.start, label: `Scene ${idx + 1}: ${c.name}`, color: '#f59e0b' }));
  emit('timeline');
  toast(`Created ${state.markers.length} chapter markers!`);
}

// 7. KEYBOARD SHORTCUTS MODAL
export function openShortcutsModal() {
  const pairs = [
    ['Space', 'Play / Pause'],
    ['S / Ctrl+B', 'Split clip at playhead'],
    ['Delete', 'Delete selected clip'],
    ['Shift+Delete', 'Ripple delete clip'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'],
    ['Ctrl+D', 'Duplicate selected clip'],
    ['← / →', 'Step 1 frame back / fwd'],
    ['J / K / L', 'Shuttle rewind / stop / play'],
    ['V / C', 'Select / Razor tool'],
    ['M', 'Add marker at playhead'],
    ['Home / End', 'Jump to start / end'],
    ['Ctrl+E', 'Open Export Video dialog'],
    ['Ctrl + Wheel', 'Zoom timeline in/out'],
  ];
  openModal(`
    <div class="modal-head">
      <div class="modal-title">⌨️ Keyboard Shortcuts</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div class="shortcut-grid">
        ${pairs.map(([k, d]) => `<div class="shortcut-row"><span>${d}</span><span class="kbd">${k}</span></div>`).join('')}
      </div>
    </div>
  `);
}

// 8. NEW FOLDER MODAL
export function openNewFolderModal() {
  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">📁 Create New Folder</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div class="field-row">
        <div class="field-head"><span>Folder Name</span></div>
        <input id="nfName" class="text-input" type="text" placeholder="e.g. Client Clips, Logos, Intros, Raw Day 2" autofocus />
      </div>
      <div class="field-row">
        <div class="field-head"><span>Icon</span></div>
        <select id="nfIcon" class="select-input">
          <option value="📁">📁 Folder</option>
          <option value="📹">📹 Raw Footage</option>
          <option value="🎬">🎬 Scenes</option>
          <option value="🎵">🎵 Music</option>
          <option value="🔊">🔊 SFX</option>
          <option value="🖼️">🖼️ Images / Assets</option>
          <option value="⭐">⭐ Favorites</option>
        </select>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn-secondary" data-close-modal>Cancel</button>
      <button class="btn-primary" id="btnCreateFld">Create Folder</button>
    </div>
  `, 'narrow');

  const submit = async () => {
    const name = card.querySelector('#nfName').value.trim();
    if (!name) { toast('Enter a folder name', 'amber'); return; }
    await createFolder(name, card.querySelector('#nfIcon').value);
    closeModal();
  };
  card.querySelector('#btnCreateFld')?.addEventListener('click', submit);
  card.querySelector('#nfName')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
}

// 9. PROCEDURAL DEMO CLIP GENERATOR
export function openDemoGeneratorModal() {
  const card = openModal(`
    <div class="modal-head">
      <div class="modal-title">✨ Generate Free Demo Clip / Music</div>
      <button class="icon-btn" data-close-modal>✕</button>
    </div>
    <div class="modal-body">
      <div class="insp-section-title">Animated Video Plates</div>
      <div class="preset-modal-grid" style="margin-bottom:14px;">
        ${PROCEDURAL_THEMES.map((th) => `
          <div class="preset-card" data-gen-theme="${th.id}">
            <div class="preset-card-preview" style="background:linear-gradient(135deg,${th.c1},${th.c2},${th.c3});"><span>🎥</span></div>
            <div class="preset-title">${escapeHtml(th.label)}</div>
            <div class="preset-desc">Add 6s animated scene to active folder</div>
          </div>
        `).join('')}
      </div>
      <div class="insp-section-title">Free Music Library (${FREE_MUSIC_LIBRARY.length} Tracks)</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${FREE_MUSIC_LIBRARY.map((m) => `
          <button class="btn-secondary btn-sm" data-gen-music="${m.id}" title="${escapeHtml(m.desc)}">🎵 ${escapeHtml(m.name)} (${m.bpm} BPM)</button>
        `).join('')}
      </div>
    </div>
  `, 'wide');

  card.querySelectorAll('[data-gen-theme]').forEach((el) => {
    el.addEventListener('click', async () => {
      const targetFld = state.activeFolderId === 'all' || state.activeFolderId === 'exports' ? 'raw' : state.activeFolderId;
      const asset = await generateProceduralAsset(el.dataset.genTheme, targetFld);
      state.assets.unshift(asset);
      emit('assets');
      toast(`Created "${asset.name}" inside folder!`);
      closeModal();
    });
  });

  card.querySelectorAll('[data-gen-music]').forEach((el) => {
    el.addEventListener('click', async () => {
      const st = el.dataset.genMusic;
      const asset = await generateStarterAudio(st, `${st[0].toUpperCase() + st.slice(1)} Beat.wav`, 'audio', 20);
      state.assets.unshift(asset);
      emit('assets');
      toast(`Generated "${asset.name}" in Audio & Music folder!`);
      closeModal();
    });
  });
}
