// Real-time HTML5 Canvas Compositor & Interactive Transform Overlay
// Renders video, images, procedural clips, 22 Shot Director camera moves,
// color grading LUTs, chroma key green screen, transitions, 3D FX overlays, and animated titles!

import { state, mediaCache, getAsset, getSelectedClip, pushHistory, emit } from './state.js';
import { computeCameraTransform } from './skills-presets.js';
import { renderProceduralFrame } from './media-generator.js';
import { drawStyledCaption } from './captions-studio.js';
import { computeTransitionState, drawTransitionOverlays } from './transitions-library.js';
import { clamp, easeOutBack, easeOutQuart, hexToRgb, lerp } from './utils.js';

// Interpolate keyframed transform properties (x, y, scale, rotation, opacity)
export function evalClipKeyframes(clip, localTime) {
  const kfs = clip.keyframes;
  if (!Array.isArray(kfs) || !kfs.length) {
    return {
      x: clip.x ?? 0,
      y: clip.y ?? 0,
      scale: clip.scale ?? 1,
      rotation: clip.rotation ?? 0,
      opacity: clip.opacity ?? 1,
    };
  }
  const sorted = [...kfs].sort((a, b) => a.t - b.t);
  if (localTime <= sorted[0].t) return { ...sorted[0] };
  if (localTime >= sorted[sorted.length - 1].t) return { ...sorted[sorted.length - 1] };
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (localTime >= a.t && localTime <= b.t) {
      const f = (localTime - a.t) / Math.max(0.001, b.t - a.t);
      const e = f * f * (3 - 2 * f); // smoothstep
      return {
        x: lerp(a.x ?? 0, b.x ?? 0, e),
        y: lerp(a.y ?? 0, b.y ?? 0, e),
        scale: lerp(a.scale ?? 1, b.scale ?? 1, e),
        rotation: lerp(a.rotation ?? 0, b.rotation ?? 0, e),
        opacity: lerp(a.opacity ?? 1, b.opacity ?? 1, e),
      };
    }
  }
  return { x: clip.x ?? 0, y: clip.y ?? 0, scale: clip.scale ?? 1, rotation: clip.rotation ?? 0, opacity: clip.opacity ?? 1 };
}

let offscreen = null;
let offCtx = null;

function ensureOffscreen(w, h) {
  if (!offscreen) {
    offscreen = document.createElement('canvas');
    offCtx = offscreen.getContext('2d', { willReadFrequently: true });
  }
  if (offscreen.width !== w || offscreen.height !== h) {
    offscreen.width = w;
    offscreen.height = h;
  }
  return { c: offscreen, ctx: offCtx };
}

function buildFilterString(adj) {
  if (!adj) return 'none';
  const bright = clamp((adj.brightness ?? 100) + (adj.exposure ?? 0) * 1.1, 0, 260);
  const contrast = clamp(adj.contrast ?? 100, 0, 260);
  const sat = clamp(adj.saturation ?? 100, 0, 260);
  const hue = (adj.hue ?? 0) + (adj.tint ?? 0) * 0.9;
  const blur = clamp(adj.blur ?? 0, 0, 24);
  const sepia = adj.temperature > 0 ? clamp(adj.temperature * 0.7, 0, 45) : 0;
  return `brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%) hue-rotate(${hue}deg) sepia(${sepia}%) blur(${blur}px)`;
}

function drawChromaKey(targetCtx, sourceEl, drawW, drawH, colorHex, threshold) {
  const sw = Math.min(640, Math.max(120, Math.round(drawW)));
  const sh = Math.min(360, Math.max(80, Math.round(drawH)));
  const { c, ctx } = ensureOffscreen(sw, sh);
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(sourceEl, 0, 0, sw, sh);
  const img = ctx.getImageData(0, 0, sw, sh);
  const d = img.data;
  const key = hexToRgb(colorHex || '#00ff00');
  const thr = clamp(threshold ?? 80, 10, 200);
  const soft = thr + 32;

  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - key.r;
    const dg = d[i + 1] - key.g;
    const db = d[i + 2] - key.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < thr) {
      d[i + 3] = 0;
    } else if (dist < soft) {
      d[i + 3] = Math.round(((dist - thr) / (soft - thr)) * d[i + 3]);
    }
  }
  ctx.putImageData(img, 0, 0);
  targetCtx.drawImage(c, -drawW / 2, -drawH / 2, drawW, drawH);
}

// Draw real-time Three.js/WebGL-style FX overlays
function drawFxOverlay(ctx, fxId, w, h, t) {
  if (!fxId || fxId === 'none') return;
  ctx.save();
  switch (fxId) {
    case 'embers': {
      for (let i = 0; i < 42; i++) {
        const px = ((i * 89.7 + Math.sin(t * 1.1 + i * 2) * 18 + 1000) % 100) / 100 * w;
        const py = (1 - (((t * 0.14 + i * 0.07) % 1))) * h;
        const r = (i % 3 + 1.4) * (w / 620);
        const alpha = 0.28 + Math.sin(t * 5 + i) * 0.2;
        const g = ctx.createRadialGradient(px, py, 0, px, py, r * 3.5);
        g.addColorStop(0, `rgba(255, 220, 120, ${clamp(alpha + 0.3, 0, 1)})`);
        g.addColorStop(0.5, `rgba(255, 110, 20, ${clamp(alpha, 0, 1)})`);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'starfield': {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 95; i++) {
        const angle = (i * 2.39996);
        const speed = 0.18 + (i % 5) * 0.08;
        const dist = ((t * speed + (i / 95)) % 1) * Math.max(w, h) * 0.65;
        const px = w / 2 + Math.cos(angle) * dist;
        const py = h / 2 + Math.sin(angle) * dist;
        const sz = (dist / Math.max(w, h)) * 4.2 + 0.6;
        ctx.globalAlpha = clamp(dist / (w * 0.4), 0.15, 0.9);
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'lens-flare': {
      const fx = w * (0.3 + Math.sin(t * 0.5) * 0.28);
      const fy = h * 0.34;
      ctx.globalCompositeOperation = 'screen';
      const hg = ctx.createLinearGradient(0, fy, w, fy);
      hg.addColorStop(0, 'transparent');
      hg.addColorStop(clamp(fx / w - 0.18, 0, 1), 'rgba(56,189,248,0.08)');
      hg.addColorStop(clamp(fx / w, 0, 1), 'rgba(186,230,253,0.68)');
      hg.addColorStop(clamp(fx / w + 0.18, 0, 1), 'rgba(251,191,36,0.12)');
      hg.addColorStop(1, 'transparent');
      ctx.fillStyle = hg;
      ctx.fillRect(0, fy - h * 0.015, w, h * 0.03);
      const og = ctx.createRadialGradient(fx, fy, 4, fx, fy, w * 0.16);
      og.addColorStop(0, 'rgba(255,255,255,0.75)');
      og.addColorStop(0.35, 'rgba(56,189,248,0.28)');
      og.addColorStop(1, 'transparent');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(fx, fy, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bokeh': {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 18; i++) {
        const px = ((i * 63.3 + t * (8 + (i % 3) * 4)) % 100) / 100 * w;
        const py = ((i * 41.7 + Math.sin(t * 0.6 + i) * 14 + 100) % 100) / 100 * h;
        const r = (22 + (i % 5) * 16) * (w / 1280);
        const col = i % 3 === 0 ? '255,214,102' : i % 3 === 1 ? '0,224,198' : '244,114,182';
        ctx.fillStyle = `rgba(${col}, 0.11)`;
        ctx.strokeStyle = `rgba(${col}, 0.2)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'rain': {
      ctx.strokeStyle = 'rgba(200, 230, 255, 0.35)';
      ctx.lineWidth = 1.3;
      for (let i = 0; i < 110; i++) {
        const px = ((i * 47.9 + t * 240) % (w + 120)) - 60;
        const py = ((i * 93.1 + t * 880) % (h + 120)) - 60;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 8, py + 28);
        ctx.stroke();
      }
      break;
    }
    case 'scanlines': {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1.6);
      }
      const barY = ((t * 110) % (h + 90)) - 45;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, barY, w, 40);
      break;
    }
    case 'light-sweep': {
      ctx.globalCompositeOperation = 'screen';
      const sweep = ((t * 0.45) % 1.8) - 0.4;
      const sx = sweep * w;
      const g = ctx.createLinearGradient(sx - 120, 0, sx + 120, h * 0.5);
      g.addColorStop(0, 'transparent');
      g.addColorStop(0.5, 'rgba(0, 224, 198, 0.32)');
      g.addColorStop(0.65, 'rgba(139, 92, 246, 0.24)');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'glow-pulse': {
      const pulse = 0.25 + Math.abs(Math.sin(t * Math.PI * 2.0)) * 0.42;
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.65);
      g.addColorStop(0, 'transparent');
      g.addColorStop(1, `rgba(0, 224, 198, ${pulse * 0.45})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'chroma-split': {
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = 'rgba(255, 0, 110, 0.32)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.32)';
      ctx.strokeRect(-2, 0, w, h);
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawVignetteAndGrain(ctx, adj, w, h, t) {
  if (adj.temperature && adj.temperature < 0) {
    ctx.save();
    ctx.fillStyle = `rgba(30, 110, 200, ${clamp(Math.abs(adj.temperature) / 210, 0, 0.28)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (adj.temperature && adj.temperature > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 160, 40, ${clamp(adj.temperature / 260, 0, 0.22)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (adj.vignette > 0) {
    ctx.save();
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.68);
    g.addColorStop(0, 'transparent');
    g.addColorStop(1, `rgba(0,0,0,${clamp(adj.vignette / 115, 0, 0.88)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (adj.grain > 0) {
    ctx.save();
    const count = Math.round(adj.grain * 9);
    const seed = Math.floor(t * 24);
    for (let i = 0; i < count; i++) {
      const gx = ((Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1 * w;
      const gy = ((Math.sin(i * 93.9898 + seed * 41.123) * 29312.2312) % 1 + 1) % 1 * h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }

  if (adj.letterbox > 0) {
    const barH = Math.round((h * 0.12) * clamp(adj.letterbox / 100, 0, 1));
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }
}

function drawTextClip(ctx, clip, w, h, localTime, progress) {
  let content = clip.text || 'Title Text';
  const sub = clip.subText || '';
  const size = clamp((clip.fontSize || 54) * (w / 1280), 14, 180);
  const animDur = Math.min(0.65, clip.duration * 0.4);
  const ap = animDur > 0 ? clamp(localTime / animDur, 0, 1) : 1;

  let alpha = clip.opacity ?? 1;
  let animScale = 1;
  let animY = 0;

  if (clip.textAnim === 'fade') alpha *= easeOutQuart(ap);
  else if (clip.textAnim === 'slide-up') { alpha *= easeOutQuart(ap); animY = (1 - easeOutQuart(ap)) * 42 * (h / 720); }
  else if (clip.textAnim === 'pop') animScale = easeOutBack(ap);
  else if (clip.textAnim === 'zoom') { alpha *= easeOutQuart(ap); animScale = 1.4 - 0.4 * easeOutQuart(ap); }
  else if (clip.textAnim === 'typewriter') {
    const chars = Math.max(1, Math.ceil(content.length * clamp(localTime / Math.min(1.4, clip.duration * 0.7), 0, 1)));
    content = content.slice(0, chars);
  }

  // Smooth fade out at end
  const remain = clip.duration - localTime;
  if (remain < 0.25) alpha *= clamp(remain / 0.25, 0, 1);

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(w / 2 + clip.x * (w / 1280), h / 2 + clip.y * (h / 720) + animY);
  ctx.rotate(((clip.rotation || 0) * Math.PI) / 180);
  ctx.scale((clip.scale || 1) * animScale, (clip.scale || 1) * animScale);

  const fontFam = clip.fontFamily || 'Inter, system-ui, sans-serif';
  ctx.font = `${clip.fontWeight || 800} ${size}px ${fontFam}`;
  ctx.textAlign = clip.textAlign || 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(content);
  const padX = size * 0.55;
  const padY = size * 0.34;
  const boxW = metrics.width + padX * 2;
  const boxH = size + padY * 2;

  if (clip.textStyle === 'lower-third') {
    const ltW = Math.max(metrics.width, sub.length * size * 0.32) + size * 1.4;
    const ltH = size * (sub ? 2.15 : 1.55);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-ltW / 2, -ltH / 2, ltW, ltH, 10);
    ctx.fill();
    ctx.fillStyle = clip.bgColor && clip.bgColor !== 'transparent' ? clip.bgColor : '#00d4b8';
    ctx.fillRect(-ltW / 2, -ltH / 2, 8, ltH);
    ctx.textAlign = 'left';
    ctx.fillStyle = clip.textColor || '#fff';
    ctx.fillText(content, -ltW / 2 + 24, sub ? -size * 0.25 : 0);
    if (sub) {
      ctx.font = `500 ${size * 0.52}px ${fontFam}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(sub, -ltW / 2 + 24, size * 0.48);
    }
  } else if (clip.textStyle === 'box' || clip.textStyle === 'subtitle' || clip.textStyle === 'cinema') {
    ctx.fillStyle = clip.bgColor && clip.bgColor !== 'transparent' ? clip.bgColor : 'rgba(0,0,0,0.7)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, clip.bgRadius ?? 12);
    ctx.fill();
    ctx.fillStyle = clip.textColor || '#fff';
    ctx.fillText(content, 0, 2);
    if (sub && clip.textStyle === 'cinema') {
      ctx.font = `600 ${size * 0.42}px ${fontFam}`;
      ctx.fillStyle = '#00e0c6';
      ctx.fillText(sub, 0, boxH * 0.72);
    }
  } else if (clip.textStyle === 'neon') {
    ctx.shadowColor = clip.textColor || '#38f9ff';
    ctx.shadowBlur = 24;
    ctx.fillStyle = clip.textColor || '#38f9ff';
    ctx.fillText(content, 0, 0);
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(content, 0, 0);
    if (sub) {
      ctx.font = `600 ${size * 0.42}px ${fontFam}`;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#f472b6';
      ctx.fillText(sub, 0, size * 0.85);
    }
  } else if (clip.textStyle === 'sticker') {
    ctx.fillStyle = clip.textColor || '#ffffff';
    ctx.fillText(content, 0, 0);
  } else {
    // Clean / Impact style
    if ((clip.strokeWidth ?? 4) > 0) {
      ctx.strokeStyle = clip.strokeColor || 'rgba(0,0,0,0.85)';
      ctx.lineWidth = (clip.strokeWidth ?? 4) * (w / 1280);
      ctx.lineJoin = 'round';
      ctx.strokeText(content, 0, 0);
    }
    ctx.fillStyle = clip.textColor || '#fff';
    ctx.fillText(content, 0, 0);
    if (sub) {
      ctx.font = `600 ${size * 0.36}px ${fontFam}`;
      ctx.fillStyle = '#00e0c6';
      ctx.fillText(sub, 0, size * 0.78);
    }
  }

  ctx.restore();
}

export function renderFrameAt(canvas, timeSec, opts = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const skipOverlay = Boolean(opts.skipOverlay);

  ctx.save();
  ctx.fillStyle = state.project.bgColor || '#000000';
  ctx.fillRect(0, 0, w, h);

  // Order tracks bottom-to-top so T1 renders on top of V2 which renders on top of V1
  const visualTracks = [...state.tracks].filter((t) => !t.hidden && (t.type === 'video' || t.type === 'text')).reverse();

  let topAdj = null;

  for (const track of visualTracks) {
    const activeClips = state.clips.filter(
      (c) => c.trackId === track.id && timeSec >= c.start && timeSec < c.start + c.duration
    );

    for (const clip of activeClips) {
      const localTime = timeSec - clip.start;
      const progress = clamp(localTime / Math.max(0.01, clip.duration), 0, 1);

      if (clip.type === 'text' || clip.type === 'element') {
        if (clip.textStyle === 'capcut' || clip.captionStyleId) {
          drawStyledCaption(ctx, clip, w, h, localTime);
        } else {
          drawTextClip(ctx, clip, w, h, localTime, progress);
        }
        continue;
      }

      // Compute keyframes + 700-transition engine
      const kf = evalClipKeyframes(clip, localTime);
      let alpha = kf.opacity ?? 1;
      let trX = 0;
      let trY = 0;
      let trScale = 1;
      let trScaleX = 1;
      let trScaleY = 1;
      let trRot = 0;
      let trBlur = 0;
      let trStateIn = null;

      if (clip.transitionIn && clip.transitionIn !== 'none' && localTime < clip.transitionInDur) {
        const rawP = clamp(localTime / Math.max(0.05, clip.transitionInDur), 0, 1);
        trStateIn = computeTransitionState(clip.transitionIn, rawP, w, h);
        if (trStateIn) {
          alpha *= trStateIn.alpha;
          trX += trStateIn.tx;
          trY += trStateIn.ty;
          trScaleX *= trStateIn.scaleX;
          trScaleY *= trStateIn.scaleY;
          trRot += trStateIn.rot;
          trBlur += trStateIn.blur;
        }
      }
      const timeToEnd = clip.duration - localTime;
      let trStateOut = null;
      if (clip.transitionOut && clip.transitionOut !== 'none' && timeToEnd < clip.transitionOutDur) {
        const rawP = clamp(timeToEnd / Math.max(0.05, clip.transitionOutDur), 0, 1);
        trStateOut = computeTransitionState(clip.transitionOut, rawP, w, h);
        if (trStateOut) {
          alpha *= trStateOut.alpha;
          trX += trStateOut.tx;
          trY += trStateOut.ty;
          trScaleX *= trStateOut.scaleX;
          trScaleY *= trStateOut.scaleY;
          trRot += trStateOut.rot;
          trBlur += trStateOut.blur;
        }
      }

      // Compute Shot Director camera move
      const cam = computeCameraTransform(clip.cameraMove, progress, clip.cameraIntensity ?? 1);
      const adj = clip.adjust || {};
      if (track.id === 'track_v1' || !topAdj) topAdj = adj;

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.globalCompositeOperation = clip.blendMode || 'source-over';

      if (trStateIn?.clipFn) trStateIn.clipFn(ctx);
      else if (trStateOut?.clipFn) trStateOut.clipFn(ctx);

      ctx.translate(
        w / 2 + kf.x * (w / 1280) + cam.dx * w + trX,
        h / 2 + kf.y * (h / 720) + cam.dy * h + trY
      );
      ctx.rotate((((kf.rotation || 0) + cam.rot + trRot) * Math.PI) / 180);
      ctx.scale(
        (kf.scale || 1) * cam.scale * trScale * trScaleX * (clip.flipX ? -1 : 1),
        (kf.scale || 1) * cam.scale * trScale * trScaleY * (clip.flipY ? -1 : 1)
      );

      const filterStr = buildFilterString({ ...adj, blur: (adj.blur || 0) + trBlur });
      ctx.filter = filterStr;

      const asset = getAsset(clip.assetId);
      const mediaEl = asset ? mediaCache.get(asset.id) : null;
      const crop = clip.crop || { top: 0, bottom: 0, left: 0, right: 0 };
      const hasCrop = crop.top > 0 || crop.bottom > 0 || crop.left > 0 || crop.right > 0;
      const radius = clamp(clip.cornerRadius || 0, 0, 220);

      const applyClipMask = (dw, dh) => {
        if (!hasCrop && radius <= 0) return;
        const cx = -dw / 2 + (dw * (crop.left || 0)) / 100;
        const cy = -dh / 2 + (dh * (crop.top || 0)) / 100;
        const cw = Math.max(10, dw * (1 - ((crop.left || 0) + (crop.right || 0)) / 100));
        const ch = Math.max(10, dh * (1 - ((crop.top || 0) + (crop.bottom || 0)) / 100));
        ctx.beginPath();
        if (radius > 0 && ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, Math.min(radius, cw / 2, ch / 2));
        else ctx.rect(cx, cy, cw, ch);
        ctx.clip();
      };

      const computeFit = (srcW, srcH) => {
        const mode = clip.fitMode || 'contain';
        const s = mode === 'cover' ? Math.max(w / srcW, h / srcH) : Math.min(w / srcW, h / srcH);
        return { dw: srcW * s, dh: srcH * s };
      };

      if (clip.procedural || asset?.procedural) {
        applyClipMask(w, h);
        ctx.save();
        ctx.translate(-w / 2, -h / 2);
        renderProceduralFrame(ctx, w, h, clip.procedural || asset.procedural, clip.sourceStart + localTime * (clip.speed || 1));
        ctx.restore();
      } else if (mediaEl && mediaEl.tagName === 'VIDEO') {
        const vw = mediaEl.videoWidth || w;
        const vh = mediaEl.videoHeight || h;
        const { dw, dh } = computeFit(vw, vh);
        const targetVideoTime = clamp(clip.sourceStart + localTime * (clip.speed || 1), 0, Math.max(0, (mediaEl.duration || 10) - 0.02));
        if (Math.abs(mediaEl.currentTime - targetVideoTime) > (state.isPlaying ? 0.22 : 0.04)) {
          try { mediaEl.currentTime = targetVideoTime; } catch {}
        }
        if (state.isPlaying && mediaEl.paused) {
          mediaEl.playbackRate = clamp(clip.speed || 1, 0.25, 4);
          mediaEl.play().catch(() => {});
        } else if (!state.isPlaying && !mediaEl.paused) {
          mediaEl.pause();
        }
        if (clip.fitMode === 'blur-fill' && !adj.chromaEnabled) {
          const coverS = Math.max(w / vw, h / vh);
          ctx.save();
          ctx.filter = `${filterStr} blur(26px) brightness(72%)`;
          ctx.drawImage(mediaEl, -(vw * coverS) / 2, -(vh * coverS) / 2, vw * coverS, vh * coverS);
          ctx.restore();
        }
        applyClipMask(dw, dh);
        if (adj.chromaEnabled) {
          ctx.filter = 'none';
          drawChromaKey(ctx, mediaEl, dw, dh, adj.chromaColor, adj.chromaThreshold);
        } else {
          ctx.drawImage(mediaEl, -dw / 2, -dh / 2, dw, dh);
        }
      } else if (mediaEl && mediaEl.tagName === 'IMG' && mediaEl.complete) {
        const iw = mediaEl.naturalWidth || w;
        const ih = mediaEl.naturalHeight || h;
        const { dw, dh } = computeFit(iw, ih);
        if (clip.fitMode === 'blur-fill' && !adj.chromaEnabled) {
          const coverS = Math.max(w / iw, h / ih);
          ctx.save();
          ctx.filter = `${filterStr} blur(26px) brightness(72%)`;
          ctx.drawImage(mediaEl, -(iw * coverS) / 2, -(ih * coverS) / 2, iw * coverS, ih * coverS);
          ctx.restore();
        }
        applyClipMask(dw, dh);
        if (adj.chromaEnabled) {
          ctx.filter = 'none';
          drawChromaKey(ctx, mediaEl, dw, dh, adj.chromaColor, adj.chromaThreshold);
        } else {
          ctx.drawImage(mediaEl, -dw / 2, -dh / 2, dw, dh);
        }
      } else {
        // Placeholder card if asset missing after refresh
        ctx.fillStyle = '#1b2232';
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 26px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(clip.name || 'Media Clip', 0, 0);
      }

      ctx.restore();

      // Per-clip FX Overlay (Three.js / WebGL style)
      if (adj.fxOverlay && adj.fxOverlay !== 'none') {
        drawFxOverlay(ctx, adj.fxOverlay, w, h, timeSec);
      }

      // Transition overlay effects (light leaks, flashes, RGB glitch slices)
      if (trStateIn) drawTransitionOverlays(ctx, trStateIn, w, h);
      if (trStateOut) drawTransitionOverlays(ctx, trStateOut, w, h);
    }
  }

  // Apply post-grade vignette/grain/letterbox
  if (topAdj) {
    drawVignetteAndGrain(ctx, topAdj, w, h, timeSec);
  }

  ctx.restore();

  if (!skipOverlay) {
    updateInteractiveOverlay();
  }
}

export function pauseAllVideoElements() {
  mediaCache.forEach((el) => {
    if (el && el.tagName === 'VIDEO' && !el.paused) {
      try { el.pause(); } catch {}
    }
  });
}

// Keep previewStage sized to fit previewStageWrap with exact aspect ratio
export function fitPreviewStage() {
  const wrap = document.getElementById('previewStageWrap');
  const stage = document.getElementById('previewStage');
  const canvas = document.getElementById('previewCanvas');
  if (!wrap || !stage || !canvas) return;

  const pw = state.project.width;
  const ph = state.project.height;
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }

  const availW = Math.max(160, wrap.clientWidth - 28);
  const availH = Math.max(100, wrap.clientHeight - 28);
  const ratio = pw / ph;
  let dw = availW;
  let dh = availW / ratio;
  if (dh > availH) {
    dh = availH;
    dw = availH * ratio;
  }
  stage.style.width = `${Math.round(dw)}px`;
  stage.style.height = `${Math.round(dh)}px`;
  const meta = document.getElementById('previewMeta');
  if (meta) meta.textContent = `${pw}×${ph} · ${state.project.fps} fps`;
}

// Interactive transform bounding box directly on preview monitor
let overlayInit = false;
export function updateInteractiveOverlay() {
  const overlay = document.getElementById('previewOverlay');
  const stage = document.getElementById('previewStage');
  if (!overlay || !stage) return;

  const clip = getSelectedClip();
  const visible = clip && clip.type !== 'audio' && clip.type !== 'sfx' &&
    state.playhead >= clip.start && state.playhead < clip.start + clip.duration && !state.isPlaying;

  if (!visible) {
    overlay.innerHTML = '';
    return;
  }

  const sw = stage.clientWidth;
  const sh = stage.clientHeight;
  const sx = sw / state.project.width;
  const sy = sh / state.project.height;
  const boxW = clip.type === 'text' ? Math.max(160, sw * 0.42) * clip.scale : sw * 0.72 * clip.scale;
  const boxH = clip.type === 'text' ? Math.max(54, sh * 0.16) * clip.scale : sh * 0.72 * clip.scale;
  const cx = sw / 2 + clip.x * (state.project.width / 1280) * sx;
  const cy = sh / 2 + clip.y * (state.project.height / 720) * sy;

  let box = overlay.querySelector('.canvas-transform-box');
  if (!box) {
    overlay.innerHTML = `
      <div class="canvas-transform-box" data-role="move">
        <div class="transform-handle nw" data-role="scale"></div>
        <div class="transform-handle ne" data-role="scale"></div>
        <div class="transform-handle sw" data-role="scale"></div>
        <div class="transform-handle se" data-role="scale"></div>
        <div class="transform-handle rot" data-role="rot" title="Drag to rotate"></div>
      </div>
    `;
    box = overlay.querySelector('.canvas-transform-box');
  }
  box.style.width = `${boxW}px`;
  box.style.height = `${boxH}px`;
  box.style.left = `${cx - boxW / 2}px`;
  box.style.top = `${cy - boxH / 2}px`;
  box.style.transform = `rotate(${clip.rotation || 0}deg)`;

  if (!overlayInit) {
    overlayInit = true;
    overlay.addEventListener('pointerdown', (e) => {
      const role = e.target?.dataset?.role;
      const active = getSelectedClip();
      if (!role || !active) return;
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = active.x;
      const origY = active.y;
      const origScale = active.scale;
      const origRot = active.rotation;
      const stRect = stage.getBoundingClientRect();
      const centerX = stRect.left + stRect.width / 2 + active.x * (stRect.width / 1280);
      const centerY = stRect.top + stRect.height / 2 + active.y * (stRect.height / 720);
      const snapV = document.getElementById('snapGuideV');
      const snapH = document.getElementById('snapGuideH');
      let moved = false;

      const onMove = (ev) => {
        moved = true;
        if (role === 'move') {
          let nx = origX + (ev.clientX - startX) * (1280 / stRect.width);
          let ny = origY + (ev.clientY - startY) * (720 / stRect.height);
          if (Math.abs(nx) < 16) { nx = 0; snapV?.classList.remove('hidden'); } else snapV?.classList.add('hidden');
          if (Math.abs(ny) < 16) { ny = 0; snapH?.classList.remove('hidden'); } else snapH?.classList.add('hidden');
          active.x = Math.round(nx);
          active.y = Math.round(ny);
        } else if (role === 'scale') {
          const dist = Math.hypot(ev.clientX - centerX, ev.clientY - centerY);
          const base = Math.hypot(startX - centerX, startY - centerY) || 1;
          active.scale = clamp(+(origScale * (dist / base)).toFixed(2), 0.15, 4);
        } else if (role === 'rot') {
          const a1 = Math.atan2(startY - centerY, startX - centerX);
          const a2 = Math.atan2(ev.clientY - centerY, ev.clientX - centerX);
          active.rotation = Math.round(origRot + ((a2 - a1) * 180) / Math.PI);
        }
        renderFrameAt(document.getElementById('previewCanvas'), state.playhead);
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        snapV?.classList.add('hidden');
        snapH?.classList.add('hidden');
        if (moved) {
          pushHistory();
          emit('clip');
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }
}
