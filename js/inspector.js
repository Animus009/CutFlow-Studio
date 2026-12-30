// Right-Hand Context Inspector Panel
// Adapts automatically to Video / Image / Text / Audio / Project settings

import { state, getSelectedClip, pushHistory, emit, setAspectRatio, createDefaultClipAdjustments } from './state.js';
import { CAMERA_MOVES, COLOR_LUTS, FX_OVERLAYS, TRANSITIONS, saveClipAsPreset } from './skills-presets.js';
import { CAPTION_STYLES } from './captions-studio.js';
import { ASPECT_MAP, escapeHtml, toast } from './utils.js';

function sliderRow(label, id, val, min, max, step = 1, unit = '') {
  return `
    <div class="field-row">
      <div class="field-head">
        <span>${label}</span>
        <span class="field-val" id="val_${id}">${val}${unit}</span>
      </div>
      <input type="range" data-bind="${id}" min="${min}" max="${max}" step="${step}" value="${val}" data-unit="${unit}" />
    </div>
  `;
}

export function renderInspector() {
  const panel = document.getElementById('inspectorPanel');
  if (!panel) return;
  const clip = getSelectedClip();

  if (!clip) {
    panel.innerHTML = `
      <div class="inspector-header">
        <div class="inspector-title-row">
          <span class="panel-label">PROJECT SETTINGS</span>
        </div>
      </div>
      <div class="inspector-body">
        <div class="insp-section">
          <div class="insp-section-title">Canvas & Format</div>
          <div class="field-row">
            <div class="field-head"><span>Aspect Ratio</span></div>
            <select class="select-input" id="inspAspect">
              ${Object.entries(ASPECT_MAP).map(([k, v]) => `<option value="${k}" ${state.project.aspect === k ? 'selected' : ''}>${v.label} (${v.width}×${v.height})</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <div class="field-head"><span>Frame Rate (FPS)</span></div>
            <select class="select-input" id="inspFps">
              ${[24, 25, 30, 60].map((f) => `<option value="${f}" ${state.project.fps === f ? 'selected' : ''}>${f} fps</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <div class="field-head"><span>Canvas Background</span></div>
            <input type="color" id="inspBg" value="${state.project.bgColor}" style="width:100%;height:30px;border:1px solid var(--border);border-radius:4px;background:var(--bg-input);" />
          </div>
        </div>
        <div class="empty-state">
          <div class="empty-state-icon">🎛️</div>
          <h4>Select a Clip to Inspect</h4>
          <p>Click any video, image, title, or audio clip on the timeline to adjust color grading, Shot Director camera moves, chroma key, transitions, speed, or audio EQ.</p>
        </div>
      </div>
    `;
    panel.querySelector('#inspAspect')?.addEventListener('change', (e) => setAspectRatio(e.target.value));
    panel.querySelector('#inspFps')?.addEventListener('change', (e) => { state.project.fps = Number(e.target.value); emit('aspect'); });
    panel.querySelector('#inspBg')?.addEventListener('input', (e) => { state.project.bgColor = e.target.value; emit('render-only'); });
    return;
  }

  const isText = clip.type === 'text' || clip.type === 'element';
  const isAudio = clip.type === 'audio' || clip.type === 'sfx';
  const isVisual = !isAudio;

  // Ensure valid tab for clip type
  const tabs = isText
    ? [{ id: 'text', label: 'Text' }, { id: 'basic', label: 'Transform' }]
    : isAudio
      ? [{ id: 'audio', label: 'Audio & EQ' }]
      : [
          { id: 'basic', label: 'Basic' },
          { id: 'color', label: 'Color' },
          { id: 'motion', label: 'Skills/FX' },
          { id: 'key', label: 'Key/Mask' },
          { id: 'audio', label: 'Audio' },
        ];

  if (!tabs.some((t) => t.id === state.inspectorTab)) {
    state.inspectorTab = tabs[0].id;
  }

  let bodyHtml = '';
  const adj = clip.adjust || createDefaultClipAdjustments();

  if (state.inspectorTab === 'basic' && isVisual) {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">
          <span>Transform</span>
          <button class="mini-btn" id="btnResetTransform">Reset</button>
        </div>
        ${sliderRow('Scale', 'scale', Math.round((clip.scale ?? 1) * 100), 10, 300, 1, '%')}
        ${sliderRow('Position X', 'x', clip.x ?? 0, -640, 640, 1, 'px')}
        ${sliderRow('Position Y', 'y', clip.y ?? 0, -360, 360, 1, 'px')}
        ${sliderRow('Rotation', 'rotation', clip.rotation ?? 0, -180, 180, 1, '°')}
        ${sliderRow('Opacity', 'opacity', Math.round((clip.opacity ?? 1) * 100), 0, 100, 1, '%')}
        <div class="field-grid-2" style="margin-top:6px;">
          <button class="btn-secondary btn-sm" id="btnFlipX">${clip.flipX ? '✓ ' : ''}Flip Horiz</button>
          <button class="btn-secondary btn-sm" id="btnFlipY">${clip.flipY ? '✓ ' : ''}Flip Vert</button>
        </div>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">
          <span>Keyframes (Motion Animation)</span>
          <button class="btn-primary btn-sm" id="btnAddKf">+ Keyframe</button>
        </div>
        <div style="font-size:10.5px;color:var(--text-muted);margin-bottom:6px;">
          ${(clip.keyframes || []).length ? `${clip.keyframes.length} keyframe(s) — yellow diamonds on clip.` : 'Add keyframes at different times to smoothly animate Scale, Position, Rotation & Opacity.'}
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px;">
          ${(clip.keyframes || []).sort((a, b) => a.t - b.t).map((kf, idx) => `
            <span class="clip-mini-tag move" style="cursor:pointer;" data-del-kf="${idx}" title="Click to remove keyframe">◆ ${kf.t.toFixed(1)}s ×</span>
          `).join('')}
        </div>
        ${(clip.keyframes || []).length ? `<button class="btn-secondary btn-sm" id="btnClearKf" style="width:100%;">Clear All Keyframes</button>` : ''}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Speed & Blending</div>
        ${sliderRow('Speed', 'speed', Number(clip.speed ?? 1).toFixed(2), 0.25, 4, 0.05, '×')}
        <div style="display:flex;gap:4px;margin-bottom:8px;">
          ${[0.5, 1, 1.5, 2, 4].map((sp) => `<button class="chip teal ${Math.abs((clip.speed || 1) - sp) < 0.05 ? 'active' : ''}" data-quick-speed="${sp}">${sp}×</button>`).join('')}
        </div>
        <div class="field-row">
          <div class="field-head"><span>Blend Mode</span></div>
          <select class="select-input" data-bind-str="blendMode">
            ${['source-over', 'screen', 'multiply', 'overlay', 'lighten', 'darken', 'difference'].map((m) => `<option value="${m}" ${clip.blendMode === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Clip Notes</div>
        <textarea class="textarea-input" id="inspNotes" rows="2" placeholder="Director note, edit reminder, or script cue…">${escapeHtml(clip.notes || '')}</textarea>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Transitions</div>
        <div class="field-row">
          <div class="field-head"><span>Transition In</span></div>
          <select class="select-input" data-bind-str="transitionIn">
            ${TRANSITIONS.map((t) => `<option value="${t.id}" ${clip.transitionIn === t.id ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}
          </select>
        </div>
        ${sliderRow('In Duration', 'transitionInDur', Number(clip.transitionInDur ?? 0.5).toFixed(2), 0.1, 2.5, 0.05, 's')}
        <div class="field-row">
          <div class="field-head"><span>Transition Out</span></div>
          <select class="select-input" data-bind-str="transitionOut">
            ${TRANSITIONS.map((t) => `<option value="${t.id}" ${clip.transitionOut === t.id ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}
          </select>
        </div>
      </div>
    `;
  } else if (state.inspectorTab === 'color' && isVisual) {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">
          <span>Film LUT (Still-to-Film)</span>
          <button class="mini-btn" id="btnResetColor">Reset</button>
        </div>
        <select class="select-input" id="inspLutSelect">
          ${COLOR_LUTS.map((l) => `<option value="${l.id}" ${adj.lut === l.id ? 'selected' : ''}>${l.name}</option>`).join('')}
        </select>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Color & Light</div>
        ${sliderRow('Exposure', 'adj.exposure', adj.exposure ?? 0, -50, 50, 1, '')}
        ${sliderRow('Brightness', 'adj.brightness', adj.brightness ?? 100, 0, 200, 1, '%')}
        ${sliderRow('Contrast', 'adj.contrast', adj.contrast ?? 100, 0, 200, 1, '%')}
        ${sliderRow('Saturation', 'adj.saturation', adj.saturation ?? 100, 0, 200, 1, '%')}
        ${sliderRow('Temperature', 'adj.temperature', adj.temperature ?? 0, -50, 50, 1, '')}
        ${sliderRow('Tint / Hue Shift', 'adj.tint', adj.tint ?? 0, -50, 50, 1, '')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Film Finish</div>
        ${sliderRow('Vignette', 'adj.vignette', adj.vignette ?? 0, 0, 100, 1, '%')}
        ${sliderRow('35mm Grain', 'adj.grain', adj.grain ?? 0, 0, 100, 1, '%')}
        ${sliderRow('Blur / Softness', 'adj.blur', adj.blur ?? 0, 0, 15, 0.5, 'px')}
        ${sliderRow('Cinemascope Bars', 'adj.letterbox', adj.letterbox ?? 0, 0, 100, 5, '%')}
        <button class="btn-secondary btn-sm" id="btnApplyColorAll" style="width:100%;margin-top:6px;">Apply Color Grade to ALL Clips</button>
      </div>
    `;
  } else if (state.inspectorTab === 'motion' && isVisual) {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">Shot Director Camera Move</div>
        <select class="select-input" data-bind-str="cameraMove" style="margin-bottom:8px;">
          ${CAMERA_MOVES.map((m) => `<option value="${m.id}" ${clip.cameraMove === m.id ? 'selected' : ''}>${m.icon} ${m.name}</option>`).join('')}
        </select>
        ${sliderRow('Move Intensity', 'cameraIntensity', Number(clip.cameraIntensity ?? 1).toFixed(2), 0.25, 2.2, 0.05, '×')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">3D & WebGL-Style FX Overlay</div>
        <select class="select-input" data-bind-str="adj.fxOverlay">
          ${FX_OVERLAYS.map((f) => `<option value="${f.id}" ${adj.fxOverlay === f.id ? 'selected' : ''}>${f.icon} ${f.name}</option>`).join('')}
        </select>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Save As Reusable Preset</div>
        <p style="margin:0 0 8px;color:var(--text-muted);font-size:11px;">Store this clip's camera move, LUT grade, transition & FX inside your ✦ Presets library.</p>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button class="btn-violet btn-sm" id="btnSaveAsPreset" style="width:100%;">⭐ Save Look as Preset</button>
          <button class="btn-secondary btn-sm" id="btnApplyMoveAll" style="width:100%;">Apply Move & FX to ALL Clips</button>
        </div>
      </div>
    `;
  } else if (state.inspectorTab === 'key' && isVisual) {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">Chroma Key (Green Screen)</div>
        <label class="checkbox-row">
          <span>Enable Chroma Key</span>
          <input type="checkbox" id="inspChromaOn" ${adj.chromaEnabled ? 'checked' : ''} />
        </label>
        <div class="field-row" style="margin-top:6px;">
          <div class="field-head"><span>Key Color</span></div>
          <input type="color" id="inspChromaColor" value="${adj.chromaColor || '#00ff00'}" style="width:100%;height:30px;border:1px solid var(--border);border-radius:4px;background:var(--bg-input);" />
        </div>
        ${sliderRow('Tolerance', 'adj.chromaThreshold', adj.chromaThreshold ?? 80, 15, 190, 1, '')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Fit Mode & Blur Background (Reels)</div>
        <select class="select-input" data-bind-str="fitMode" style="margin-bottom:8px;">
          <option value="contain" ${(clip.fitMode || 'contain') === 'contain' ? 'selected' : ''}>Contain (Show Full Frame)</option>
          <option value="cover" ${clip.fitMode === 'cover' ? 'selected' : ''}>Cover (Fill Canvas)</option>
          <option value="blur-fill" ${clip.fitMode === 'blur-fill' ? 'selected' : ''}>Blur Background Fill (Pro Vertical)</option>
        </select>
        ${sliderRow('Rounded Corners', 'cornerRadius', clip.cornerRadius ?? 0, 0, 140, 2, 'px')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Crop Frame (%)</div>
        <div class="field-grid-2">
          ${sliderRow('Top', 'crop.top', clip.crop?.top ?? 0, 0, 45, 1, '%')}
          ${sliderRow('Bottom', 'crop.bottom', clip.crop?.bottom ?? 0, 0, 45, 1, '%')}
          ${sliderRow('Left', 'crop.left', clip.crop?.left ?? 0, 0, 45, 1, '%')}
          ${sliderRow('Right', 'crop.right', clip.crop?.right ?? 0, 0, 45, 1, '%')}
        </div>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Quick Framing</div>
        ${sliderRow('Letterbox Crop', 'adj.letterbox', adj.letterbox ?? 0, 0, 100, 5, '%')}
        ${sliderRow('Edge Vignette', 'adj.vignette', adj.vignette ?? 0, 0, 100, 1, '%')}
      </div>
    `;
  } else if (state.inspectorTab === 'text' && isText) {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">Text Content</div>
        <div class="field-row">
          <div class="field-head"><span>Main Text</span></div>
          <input class="text-input" type="text" data-bind-text="text" value="${escapeHtml(clip.text)}" />
        </div>
        <div class="field-row">
          <div class="field-head"><span>Subtitle / Secondary</span></div>
          <input class="text-input" type="text" data-bind-text="subText" value="${escapeHtml(clip.subText || '')}" />
        </div>
        <div class="field-row">
          <div class="field-head"><span>Template Style</span></div>
          <select class="select-input" data-bind-str="textStyle">
            ${['clean', 'lower-third', 'box', 'neon', 'cinema', 'subtitle', 'sticker', 'capcut'].map((s) => `<option value="${s}" ${clip.textStyle === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <div class="field-head"><span>CapCut / VEED Style (80)</span></div>
          <select class="select-input" id="inspCapStyle">
            <option value="">None (use basic style)</option>
            ${CAPTION_STYLES.map((cs) => `<option value="${cs.id}" ${clip.captionStyleId === cs.id ? 'selected' : ''}>${escapeHtml(cs.name)}</option>`).join('')}
          </select>
        </div>
        <label class="checkbox-row">
          <span>RTL Direction (Arabic / Urdu / Hebrew)</span>
          <input type="checkbox" id="inspRtl" ${clip.rtl ? 'checked' : ''} />
        </label>
        <div class="field-row">
          <div class="field-head"><span>Entry Animation</span></div>
          <select class="select-input" data-bind-str="textAnim">
            ${['none', 'fade', 'slide-up', 'pop', 'zoom', 'typewriter'].map((s) => `<option value="${s}" ${clip.textAnim === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="insp-section">
        <div class="insp-section-title">Typography & Color</div>
        ${sliderRow('Font Size', 'fontSize', clip.fontSize ?? 54, 16, 140, 1, 'px')}
        <div class="field-grid-2">
          <div class="field-row">
            <div class="field-head"><span>Text Color</span></div>
            <input type="color" id="inspTextCol" value="${clip.textColor?.startsWith('#') ? clip.textColor : '#ffffff'}" style="width:100%;height:28px;border:1px solid var(--border);border-radius:4px;" />
          </div>
          <div class="field-row">
            <div class="field-head"><span>Box / Accent</span></div>
            <input type="color" id="inspBgCol" value="${clip.bgColor?.startsWith('#') ? clip.bgColor : '#00d4b8'}" style="width:100%;height:28px;border:1px solid var(--border);border-radius:4px;" />
          </div>
        </div>
        ${sliderRow('Outline Width', 'strokeWidth', clip.strokeWidth ?? 4, 0, 16, 1, 'px')}
      </div>
    `;
  } else if (state.inspectorTab === 'audio') {
    bodyHtml = `
      <div class="insp-section">
        <div class="insp-section-title">Volume & Fades</div>
        <label class="checkbox-row">
          <span>Mute Clip</span>
          <input type="checkbox" id="inspMuteClip" ${clip.muted ? 'checked' : ''} />
        </label>
        ${sliderRow('Volume', 'volume', Math.round((clip.volume ?? 1) * 100), 0, 200, 1, '%')}
        ${sliderRow('Fade In', 'fadeIn', Number(clip.fadeIn ?? 0).toFixed(2), 0, 4, 0.05, 's')}
        ${sliderRow('Fade Out', 'fadeOut', Number(clip.fadeOut ?? 0).toFixed(2), 0, 4, 0.05, 's')}
        ${sliderRow('Speed', 'speed', Number(clip.speed ?? 1).toFixed(2), 0.25, 4, 0.05, '×')}
      </div>
      <div class="insp-section">
        <div class="insp-section-title">2-Band Studio EQ</div>
        ${sliderRow('Bass (Low)', 'eqBass', clip.eqBass ?? 0, -15, 15, 1, ' dB')}
        ${sliderRow('Treble (High)', 'eqTreble', clip.eqTreble ?? 0, -15, 15, 1, ' dB')}
      </div>
    `;
  }

  panel.innerHTML = `
    <div class="inspector-header">
      <div class="inspector-title-row">
        <span class="panel-label" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(clip.name)}</span>
        <span class="clip-mini-tag">${clip.duration.toFixed(1)}s</span>
      </div>
      <div class="inspector-tabs">
        ${tabs.map((t) => `<button class="insp-tab ${state.inspectorTab === t.id ? 'active' : ''}" data-itab="${t.id}">${t.label}</button>`).join('')}
      </div>
    </div>
    <div class="inspector-body">${bodyHtml}</div>
  `;

  // Wire tab switch
  panel.querySelectorAll('.insp-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.inspectorTab = btn.dataset.itab;
      renderInspector();
    });
  });

  // Wire sliders
  panel.querySelectorAll('input[data-bind]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.bind;
      const val = Number(inp.value);
      const valEl = panel.querySelector(`#val_${CSS.escape(key)}`);
      if (valEl) valEl.textContent = `${val}${inp.dataset.unit || ''}`;

      if (key.startsWith('adj.')) {
        clip.adjust[key.slice(4)] = val;
      } else if (key.startsWith('crop.')) {
        if (!clip.crop) clip.crop = { top: 0, bottom: 0, left: 0, right: 0 };
        clip.crop[key.slice(5)] = val;
      } else if (key === 'scale' || key === 'opacity' || key === 'volume') {
        clip[key] = val / 100;
      } else {
        clip[key] = val;
      }
      emit('render-only');
    });
    inp.addEventListener('change', () => pushHistory());
  });

  // Wire selects
  panel.querySelectorAll('select[data-bind-str]').forEach((sel) => {
    sel.addEventListener('change', () => {
      pushHistory();
      const k = sel.dataset.bindStr;
      if (k.startsWith('adj.')) clip.adjust[k.slice(4)] = sel.value;
      else clip[k] = sel.value;
      emit('timeline');
    });
  });

  // Wire text inputs
  panel.querySelectorAll('input[data-bind-text]').forEach((inp) => {
    inp.addEventListener('input', () => {
      clip[inp.dataset.bindText] = inp.value;
      if (inp.dataset.bindText === 'text') clip.name = inp.value || 'Title';
      emit('render-only');
    });
    inp.addEventListener('change', () => { pushHistory(); emit('timeline'); });
  });

  // Special controls
  panel.querySelector('#inspLutSelect')?.addEventListener('change', (e) => {
    pushHistory();
    const lut = COLOR_LUTS.find((l) => l.id === e.target.value);
    clip.adjust = { ...createDefaultClipAdjustments(), ...(lut?.adjust || {}), lut: e.target.value };
    emit('clip');
  });
  panel.querySelector('#btnResetTransform')?.addEventListener('click', () => {
    pushHistory();
    Object.assign(clip, { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false });
    emit('clip');
  });
  panel.querySelector('#btnResetColor')?.addEventListener('click', () => {
    pushHistory();
    clip.adjust = createDefaultClipAdjustments();
    emit('clip');
  });
  panel.querySelector('#btnFlipX')?.addEventListener('click', () => { pushHistory(); clip.flipX = !clip.flipX; emit('clip'); });
  panel.querySelector('#btnFlipY')?.addEventListener('click', () => { pushHistory(); clip.flipY = !clip.flipY; emit('clip'); });
  panel.querySelector('#inspChromaOn')?.addEventListener('change', (e) => { pushHistory(); clip.adjust.chromaEnabled = e.target.checked; emit('render-only'); });
  panel.querySelector('#inspChromaColor')?.addEventListener('input', (e) => { clip.adjust.chromaColor = e.target.value; emit('render-only'); });
  panel.querySelector('#inspMuteClip')?.addEventListener('change', (e) => { pushHistory(); clip.muted = e.target.checked; emit('timeline'); });
  panel.querySelector('#inspTextCol')?.addEventListener('input', (e) => { clip.textColor = e.target.value; emit('render-only'); });
  panel.querySelector('#inspBgCol')?.addEventListener('input', (e) => { clip.bgColor = e.target.value; emit('render-only'); });
  panel.querySelector('#inspCapStyle')?.addEventListener('change', (e) => {
    pushHistory();
    clip.captionStyleId = e.target.value || null;
    if (clip.captionStyleId) clip.textStyle = 'capcut';
    emit('timeline');
  });
  panel.querySelector('#inspRtl')?.addEventListener('change', (e) => {
    pushHistory();
    clip.rtl = e.target.checked;
    emit('render-only');
  });
  panel.querySelector('#btnSaveAsPreset')?.addEventListener('click', async () => {
    const name = prompt('Name your custom preset:', `${clip.name} Look`);
    if (!name) return;
    await saveClipAsPreset(clip, name);
    toast(`Saved "${name}" to Presets library!`, 'violet');
  });

  // Keyframe controls
  panel.querySelector('#btnAddKf')?.addEventListener('click', () => {
    const lt = Math.max(0, Math.min(clip.duration, state.playhead - clip.start));
    pushHistory();
    if (!Array.isArray(clip.keyframes)) clip.keyframes = [];
    const existing = clip.keyframes.find((k) => Math.abs(k.t - lt) < 0.08);
    const snap = { t: Number(lt.toFixed(2)), x: clip.x, y: clip.y, scale: clip.scale, rotation: clip.rotation, opacity: clip.opacity };
    if (existing) Object.assign(existing, snap);
    else clip.keyframes.push(snap);
    emit('timeline');
    toast(`◆ Keyframe added at ${lt.toFixed(2)}s`);
  });
  panel.querySelector('#btnClearKf')?.addEventListener('click', () => {
    pushHistory();
    clip.keyframes = [];
    emit('timeline');
    toast('Cleared keyframes');
  });
  panel.querySelectorAll('[data-del-kf]').forEach((el) => el.addEventListener('click', () => {
    pushHistory();
    const sorted = [...clip.keyframes].sort((a, b) => a.t - b.t);
    sorted.splice(Number(el.dataset.delKf), 1);
    clip.keyframes = sorted;
    emit('timeline');
  }));

  // Quick speed pills
  panel.querySelectorAll('[data-quick-speed]').forEach((btn) => btn.addEventListener('click', () => {
    pushHistory();
    clip.speed = Number(btn.dataset.quickSpeed);
    emit('clip');
    toast(`Speed set to ${clip.speed}×`);
  }));

  // Batch apply color grade / motion
  panel.querySelector('#btnApplyColorAll')?.addEventListener('click', () => {
    pushHistory();
    const src = { ...clip.adjust };
    state.clips.forEach((c) => {
      if (c.type === 'video' || c.type === 'image') c.adjust = { ...src };
    });
    emit('timeline');
    toast('Applied color grade to ALL visual clips!');
  });
  panel.querySelector('#btnApplyMoveAll')?.addEventListener('click', () => {
    pushHistory();
    state.clips.forEach((c) => {
      if (c.type === 'video' || c.type === 'image') {
        c.cameraMove = clip.cameraMove;
        c.cameraIntensity = clip.cameraIntensity;
        c.adjust.fxOverlay = clip.adjust.fxOverlay;
      }
    });
    emit('timeline');
    toast('Applied camera move & FX overlay to ALL clips!');
  });

  // Clip notes
  panel.querySelector('#inspNotes')?.addEventListener('input', (e) => {
    clip.notes = e.target.value;
  });
}
