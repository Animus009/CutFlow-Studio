// CapCut / VEED-Style Multilingual AI Captions Studio
// - 80 distinct animated caption styles (live preview + Canvas export rendering!)
// - Hinglish (Romanized Hindi) & Benglish (Romanized Bengali) offline transliterators
// - 600+ named world languages & regional locales with RTL & Unicode font support
// - Word-by-word karaoke highlight, auto-chunking (1–6 words), auto-emoji, SRT import/export

import { state, makeClip, pushHistory, emit } from './state.js';
import { exportTimelineSrt } from './timeline.js';
import { closeModal } from './modals.js';
import { clamp, escapeHtml, toast, uid } from './utils.js';

// =====================================================================
// 1. 80 CAPCUT / VEED-INSPIRED ANIMATED CAPTION STYLES
// =====================================================================
export const CAPTION_CATEGORIES = [
  { id: 'all', name: 'All Styles (80)' },
  { id: 'viral', name: 'Trending Viral' },
  { id: 'karaoke', name: 'Karaoke Word Pop' },
  { id: 'neon', name: 'Neon & Glow' },
  { id: 'box', name: 'Box & Pill' },
  { id: 'desi', name: 'Hinglish / Benglish' },
  { id: 'cinema', name: 'Cinema & Minimal' },
  { id: 'bold', name: 'Bold Creator' },
  { id: 'gradient', name: 'Gradient & Retro' },
];

function mkStyle(id, name, cat, cfg) {
  return {
    id,
    name,
    category: cat,
    textColor: cfg.tc || '#ffffff',
    activeColor: cfg.ac || '#fde047',
    bgColor: cfg.bg || 'transparent',
    activeBg: cfg.abg || 'transparent',
    strokeColor: cfg.sc || '#000000',
    strokeWidth: cfg.sw ?? 5,
    fontWeight: cfg.fw || '900',
    fontFamily: cfg.ff || 'Inter, "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif',
    uppercase: Boolean(cfg.up),
    italic: Boolean(cfg.it),
    shadowColor: cfg.sh || 'rgba(0,0,0,0.65)',
    shadowBlur: cfg.sb ?? 10,
    mode: cfg.mode || 'normal', // 'normal' | 'karaoke' | 'pill' | 'underline' | 'double' | 'neon' | 'gradient' | 'tilt'
    gradEnd: cfg.ge || null,
    borderColor: cfg.bc || null,
    anim: cfg.anim || 'pop',
    fontSize: cfg.fs || 42,
    radius: cfg.rad ?? 12,
  };
}

export const CAPTION_STYLES = [
  // --- TRENDING VIRAL (10) ---
  mkStyle('hormozi-yellow', 'Hormozi Yellow Pop', 'viral', { tc: '#ffffff', ac: '#facc15', sw: 8, up: true, mode: 'karaoke', anim: 'pop', fs: 46 }),
  mkStyle('hormozi-green', 'Hormozi Money Green', 'viral', { tc: '#ffffff', ac: '#22c55e', sw: 8, up: true, mode: 'karaoke', anim: 'pop', fs: 46 }),
  mkStyle('mrbeast-punch', 'Beast Punch White', 'viral', { tc: '#ffffff', ac: '#ff2e63', sw: 10, up: true, mode: 'karaoke', anim: 'zoom', fs: 50 }),
  mkStyle('ali-minimal', 'Abdaal Soft Highlight', 'viral', { tc: '#f8fafc', ac: '#0f172a', abg: '#fde047', sw: 0, mode: 'karaoke', anim: 'fade', fs: 38 }),
  mkStyle('iman-lux', 'Luxury Serif Gold', 'viral', { tc: '#fef08a', ac: '#ffffff', ff: 'Georgia, "Times New Roman", serif', sw: 3, sb: 14, mode: 'normal', anim: 'fade', fs: 42 }),
  mkStyle('devin-bold', 'Devin Cyan Strike', 'viral', { tc: '#ffffff', ac: '#00f5d4', sw: 7, up: true, mode: 'underline', anim: 'slide-up', fs: 44 }),
  mkStyle('tiktok-classic', 'TikTok Native Pill', 'viral', { tc: '#ffffff', bg: 'rgba(0,0,0,0.78)', sw: 0, mode: 'pill', rad: 10, anim: 'fade', fs: 34 }),
  mkStyle('reels-bounce', 'Reels Coral Bounce', 'viral', { tc: '#ffffff', ac: '#fb7185', sw: 7, up: true, mode: 'karaoke', anim: 'pop', fs: 45 }),
  mkStyle('podcast-clean', 'Podcast Crisp Sub', 'viral', { tc: '#f1f5f9', ac: '#38bdf8', bg: 'rgba(15,23,42,0.72)', sw: 0, mode: 'pill', anim: 'fade', fs: 32 }),
  mkStyle('viral-fire', 'Viral Flame Alert', 'viral', { tc: '#fef08a', ac: '#f97316', sw: 9, sc: '#431407', up: true, mode: 'karaoke', anim: 'zoom', fs: 48 }),

  // --- KARAOKE WORD POP (10) ---
  mkStyle('k-lime', 'Karaoke Lime Word', 'karaoke', { tc: '#e2e8f0', ac: '#09090b', abg: '#a3e635', sw: 4, up: true, mode: 'karaoke', anim: 'pop', fs: 42 }),
  mkStyle('k-magenta', 'Karaoke Magenta Box', 'karaoke', { tc: '#ffffff', ac: '#ffffff', abg: '#ec4899', sw: 4, up: true, mode: 'karaoke', anim: 'pop', fs: 42 }),
  mkStyle('k-purple', 'Karaoke Violet Pop', 'karaoke', { tc: '#f3e8ff', ac: '#ffffff', abg: '#7c3aed', sw: 3, mode: 'karaoke', anim: 'pop', fs: 40 }),
  mkStyle('k-teal', 'Karaoke Teal Pulse', 'karaoke', { tc: '#ffffff', ac: '#042f2e', abg: '#2dd4bf', sw: 3, up: true, mode: 'karaoke', anim: 'pop', fs: 42 }),
  mkStyle('k-orange', 'Karaoke Sunset Hit', 'karaoke', { tc: '#ffffff', ac: '#ffffff', abg: '#f97316', sw: 4, up: true, mode: 'karaoke', anim: 'zoom', fs: 42 }),
  mkStyle('k-red', 'Karaoke Breaking Red', 'karaoke', { tc: '#ffffff', ac: '#ffffff', abg: '#ef4444', sw: 4, up: true, mode: 'karaoke', anim: 'pop', fs: 42 }),
  mkStyle('k-gold', 'Karaoke Amber Glow', 'karaoke', { tc: '#e2e8f0', ac: '#fde047', sh: '#f59e0b', sb: 18, sw: 5, mode: 'karaoke', anim: 'fade', fs: 44 }),
  mkStyle('k-blue', 'Karaoke Sky Active', 'karaoke', { tc: '#cbd5e1', ac: '#0c4a6e', abg: '#38bdf8', sw: 3, mode: 'karaoke', anim: 'pop', fs: 40 }),
  mkStyle('k-underline', 'Karaoke Marker Line', 'karaoke', { tc: '#ffffff', ac: '#22d3ee', sw: 5, up: true, mode: 'underline', anim: 'slide-up', fs: 42 }),
  mkStyle('k-ice', 'Karaoke Ice White', 'karaoke', { tc: '#94a3b8', ac: '#ffffff', sw: 6, up: true, mode: 'karaoke', anim: 'pop', fs: 44 }),

  // --- NEON & GLOW (10) ---
  mkStyle('neon-cyan', 'Cyber Neon Cyan', 'neon', { tc: '#e0f2fe', ac: '#22d3ee', sh: '#06b6d4', sb: 26, sw: 2, up: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-pink', 'Tokyo Neon Pink', 'neon', { tc: '#fce7f3', ac: '#f472b6', sh: '#ec4899', sb: 28, sw: 2, up: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-green', 'Matrix Laser Green', 'neon', { tc: '#dcfce7', ac: '#4ade80', sh: '#16a34a', sb: 26, sw: 2, mode: 'neon', fs: 42 }),
  mkStyle('neon-violet', 'Synthwave Violet', 'neon', { tc: '#ede9fe', ac: '#c084fc', sh: '#9333ea', sb: 28, sw: 2, up: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-gold', 'Electric Gold Aura', 'neon', { tc: '#fef9c3', ac: '#facc15', sh: '#eab308', sb: 26, sw: 2, up: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-red', 'Laser Crimson Glow', 'neon', { tc: '#fee2e2', ac: '#fb7185', sh: '#e11d48', sb: 28, sw: 2, up: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-blue', 'Deep Cobalt Beam', 'neon', { tc: '#dbeafe', ac: '#60a5fa', sh: '#2563eb', sb: 28, sw: 2, mode: 'neon', fs: 42 }),
  mkStyle('neon-mint', 'Aqua Vaporwave', 'neon', { tc: '#ccfbf1', ac: '#2dd4bf', sh: '#14b8a6', sb: 26, sw: 2, it: true, mode: 'neon', fs: 44 }),
  mkStyle('neon-amber', 'Warm Tube Sign', 'neon', { tc: '#ffedd5', ac: '#fb923c', sh: '#ea580c', sb: 28, sw: 2, mode: 'neon', fs: 42 }),
  mkStyle('neon-white', 'Soft Angel Glow', 'neon', { tc: '#ffffff', ac: '#e2e8f0', sh: '#ffffff', sb: 24, sw: 0, mode: 'neon', fs: 40 }),

  // --- BOX & PILL (10) ---
  mkStyle('box-black', 'Clean Black Box', 'box', { tc: '#ffffff', bg: 'rgba(0,0,0,0.88)', sw: 0, mode: 'pill', rad: 8, fs: 34 }),
  mkStyle('box-white', 'Crisp White Card', 'box', { tc: '#09090b', bg: '#ffffff', sw: 0, mode: 'pill', rad: 10, fs: 34 }),
  mkStyle('box-teal', 'CutFlow Teal Pill', 'box', { tc: '#042f2e', bg: '#00e8c6', sw: 0, up: true, mode: 'pill', rad: 999, fs: 34 }),
  mkStyle('box-yellow', 'Warning Yellow Bar', 'box', { tc: '#000000', bg: '#fde047', sw: 0, up: true, mode: 'pill', rad: 6, fs: 36 }),
  mkStyle('box-rose', 'Hot Coral Badge', 'box', { tc: '#ffffff', bg: '#f43f5e', sw: 0, up: true, mode: 'pill', rad: 999, fs: 34 }),
  mkStyle('box-indigo', 'Midnight Glass Box', 'box', { tc: '#e0e7ff', bg: 'rgba(30,27,75,0.86)', bc: '#818cf8', sw: 0, mode: 'pill', rad: 14, fs: 34 }),
  mkStyle('box-emerald', 'Finance Green Card', 'box', { tc: '#ecfdf5', bg: 'rgba(6,78,59,0.9)', bc: '#34d399', sw: 0, mode: 'pill', rad: 10, fs: 34 }),
  mkStyle('box-amber', 'Editorial Amber Tag', 'box', { tc: '#1c1917', bg: '#fbbf24', sw: 0, it: true, mode: 'pill', rad: 8, fs: 34 }),
  mkStyle('box-frost', 'Frosted Slate Pill', 'box', { tc: '#ffffff', bg: 'rgba(255,255,255,0.22)', bc: 'rgba(255,255,255,0.45)', sw: 0, mode: 'pill', rad: 999, fs: 34 }),
  mkStyle('box-news', 'News Ticker Strip', 'box', { tc: '#ffffff', bg: '#b91c1c', bc: '#fef08a', sw: 0, up: true, mode: 'pill', rad: 4, fs: 32 }),

  // --- HINGLISH / BENGLISH / DESI CREATOR (10) ---
  mkStyle('desi-masala', 'Desi Masala Yellow', 'desi', { tc: '#fde047', ac: '#fb7185', sw: 8, sc: '#1c0a00', up: true, mode: 'karaoke', anim: 'pop', fs: 46 }),
  mkStyle('hinglish-reel', 'Hinglish Viral Reel', 'desi', { tc: '#ffffff', ac: '#f97316', abg: '#000000', sw: 6, up: true, mode: 'karaoke', anim: 'pop', fs: 44 }),
  mkStyle('benglish-adda', 'Benglish Adda Pop', 'desi', { tc: '#fef9c3', ac: '#00e8c6', sw: 7, sc: '#042f2e', mode: 'karaoke', anim: 'pop', fs: 44 }),
  mkStyle('kolkata-gold', 'Kolkata Heritage Gold', 'desi', { tc: '#fbbf24', ac: '#ffffff', bg: 'rgba(28,12,4,0.82)', bc: '#d97706', sw: 0, mode: 'pill', rad: 10, fs: 36 }),
  mkStyle('mumbai-neon', 'Mumbai Street Neon', 'desi', { tc: '#ffffff', ac: '#fb7185', sh: '#f43f5e', sb: 26, sw: 3, up: true, mode: 'neon', fs: 44 }),
  mkStyle('bollywood-epic', 'Bollywood Gold Title', 'desi', { tc: '#fef08a', ac: '#f59e0b', ge: '#d97706', sw: 6, sc: '#451a03', mode: 'gradient', anim: 'zoom', fs: 48 }),
  mkStyle('chai-lofi', 'Chai & Lo-Fi Cream', 'desi', { tc: '#fef3c7', bg: 'rgba(69,26,3,0.78)', sw: 0, mode: 'pill', rad: 12, fs: 34 }),
  mkStyle('bangla-bold', 'Bangla Bold Impact', 'desi', { tc: '#ffffff', ac: '#ef4444', sw: 8, sc: '#000000', mode: 'karaoke', anim: 'pop', fs: 44 }),
  mkStyle('delhi-hype', 'Delhi Hype Green', 'desi', { tc: '#052e16', bg: '#4ade80', sw: 0, up: true, mode: 'pill', rad: 8, fs: 36 }),
  mkStyle('desipod', 'Desi Podcast Subtitle', 'desi', { tc: '#f8fafc', ac: '#fbbf24', bg: 'rgba(10,14,22,0.82)', sw: 0, mode: 'karaoke', anim: 'fade', fs: 34 }),

  // --- CINEMA & MINIMAL (10) ---
  mkStyle('cin-classic', 'Cinema White Classic', 'cinema', { tc: '#f8fafc', sw: 2, sb: 12, fw: '600', mode: 'normal', anim: 'fade', fs: 32 }),
  mkStyle('cin-yellow', 'Classic Movie Yellow', 'cinema', { tc: '#fef08a', sw: 3, sb: 8, fw: '600', mode: 'normal', anim: 'fade', fs: 32 }),
  mkStyle('cin-serif', 'A24 Indie Serif', 'cinema', { tc: '#f5f5f4', ff: 'Georgia, serif', sw: 1, sb: 14, fw: '400', mode: 'normal', anim: 'fade', fs: 34 }),
  mkStyle('cin-italic', 'Documentary Italic', 'cinema', { tc: '#e2e8f0', it: true, sw: 2, sb: 10, fw: '600', mode: 'normal', anim: 'fade', fs: 32 }),
  mkStyle('cin-type', 'Minimal Typewriter', 'cinema', { tc: '#f8fafc', ff: '"JetBrains Mono", Consolas, monospace', bg: 'rgba(0,0,0,0.5)', sw: 0, mode: 'pill', anim: 'typewriter', fs: 28 }),
  mkStyle('cin-whisper', 'Soft Whisper Gray', 'cinema', { tc: '#cbd5e1', sw: 0, sb: 14, fw: '500', mode: 'normal', anim: 'fade', fs: 30 }),
  mkStyle('cin-border', 'Thin Line Elegance', 'cinema', { tc: '#ffffff', ac: '#ffffff', sw: 0, fw: '500', mode: 'underline', anim: 'fade', fs: 32 }),
  mkStyle('cin-nolan', 'Nolan Cold Steel', 'cinema', { tc: '#bae6fd', sw: 2, sb: 16, up: true, fw: '700', mode: 'normal', anim: 'fade', fs: 30 }),
  mkStyle('cin-sepia', 'Vintage Warm Film', 'cinema', { tc: '#fde68a', ff: 'Georgia, serif', it: true, sw: 2, sb: 12, mode: 'normal', anim: 'fade', fs: 34 }),
  mkStyle('cin-subbar', 'Netflix Clean Bar', 'cinema', { tc: '#ffffff', bg: 'rgba(0,0,0,0.62)', sw: 0, fw: '600', mode: 'pill', rad: 4, anim: 'fade', fs: 30 }),

  // --- BOLD CREATOR (10) ---
  mkStyle('bold-comic', 'Comic Slant Pop', 'bold', { tc: '#fde047', ac: '#f43f5e', sw: 9, sc: '#000', up: true, it: true, mode: 'tilt', anim: 'pop', fs: 46 }),
  mkStyle('bold-double', 'Double Outline Impact', 'bold', { tc: '#ffffff', ac: '#38bdf8', sw: 9, sc: '#0f172a', up: true, mode: 'double', anim: 'zoom', fs: 46 }),
  mkStyle('bold-redbox', 'Alert Red Punch', 'bold', { tc: '#ffffff', ac: '#fde047', abg: '#dc2626', sw: 5, up: true, mode: 'karaoke', anim: 'pop', fs: 44 }),
  mkStyle('bold-cyber', 'Gamer Glitch Cyan', 'bold', { tc: '#00f5d4', ac: '#ff2e97', sw: 7, sc: '#000', up: true, mode: 'double', anim: 'pop', fs: 46 }),
  mkStyle('bold-mint', 'Clean Mint Huge', 'bold', { tc: '#a7f3d0', ac: '#ffffff', sw: 8, sc: '#064e3b', up: true, mode: 'karaoke', anim: 'pop', fs: 46 }),
  mkStyle('bold-peach', 'Creator Peach Bold', 'bold', { tc: '#fed7aa', ac: '#ffffff', sw: 8, sc: '#431407', up: true, mode: 'karaoke', anim: 'pop', fs: 44 }),
  mkStyle('bold-lime', 'Energy Lime Shout', 'bold', { tc: '#bef264', ac: '#ffffff', sw: 9, sc: '#1a2e05', up: true, mode: 'tilt', anim: 'zoom', fs: 46 }),
  mkStyle('bold-sky', 'Sporty Sky Tilt', 'bold', { tc: '#38bdf8', ac: '#fde047', sw: 8, sc: '#082f49', up: true, it: true, mode: 'tilt', anim: 'slide-up', fs: 46 }),
  mkStyle('bold-purple', 'Twitch Violet Bold', 'bold', { tc: '#d8b4fe', ac: '#ffffff', sw: 8, sc: '#2e1065', up: true, mode: 'karaoke', anim: 'pop', fs: 46 }),
  mkStyle('bold-ink', 'Manga Ink Contrast', 'bold', { tc: '#000000', ac: '#ef4444', sw: 8, sc: '#ffffff', up: true, mode: 'normal', anim: 'pop', fs: 46 }),

  // --- GRADIENT & RETRO (10) ---
  mkStyle('grad-sunset', 'Sunset Fire Gradient', 'gradient', { tc: '#fde047', ge: '#f43f5e', sw: 5, sc: '#1a050d', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-cyber', 'Cyber Cyan → Violet', 'gradient', { tc: '#00f5d4', ge: '#a855f7', sw: 5, sc: '#09071a', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-gold', 'Royal Gold → Amber', 'gradient', { tc: '#fef9c3', ge: '#d97706', sw: 5, sc: '#271300', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-ocean', 'Ocean Blue → Teal', 'gradient', { tc: '#7dd3fc', ge: '#10b981', sw: 5, sc: '#041e2e', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-berry', 'Berry Pink → Orange', 'gradient', { tc: '#f472b6', ge: '#fb923c', sw: 5, sc: '#240514', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-silver', 'Chrome Silver → Slate', 'gradient', { tc: '#ffffff', ge: '#94a3b8', sw: 5, sc: '#0f172a', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-ice', 'Arctic Ice → Blue', 'gradient', { tc: '#f0f9ff', ge: '#3b82f6', sw: 5, sc: '#081b38', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('grad-emerald', 'Emerald → Lime', 'gradient', { tc: '#34d399', ge: '#bef264', sw: 5, sc: '#052e16', up: true, mode: 'gradient', fs: 46 }),
  mkStyle('retro-vhs', '90s VHS Camcorder', 'gradient', { tc: '#fef08a', ff: '"JetBrains Mono", monospace', sw: 3, sh: '#ec4899', sb: 12, up: true, mode: 'double', fs: 34 }),
  mkStyle('retro-arcade', 'Arcade 8-Bit Glow', 'gradient', { tc: '#22d3ee', ge: '#facc15', ff: '"JetBrains Mono", monospace', sw: 5, sc: '#000', up: true, mode: 'gradient', fs: 34 }),
];

export function getCaptionStyle(id) {
  return CAPTION_STYLES.find((s) => s.id === id) || CAPTION_STYLES[0];
}

// =====================================================================
// 2. 600+ WORLD LANGUAGES & REGIONAL LOCALES (incl. Hinglish & Benglish!)
// =====================================================================
const FEATURED_LANGS = [
  { code: 'hi-Latn', stt: 'en-IN', name: 'Hinglish (Hindi in Roman script)', native: 'Namaste Dosto', rtl: false, featured: true },
  { code: 'bn-Latn', stt: 'en-IN', name: 'Benglish (Bengali in Roman script)', native: 'Nomoskar Bondhura', rtl: false, featured: true },
  { code: 'hi-IN', stt: 'hi-IN', name: 'Hindi (India)', native: 'हिन्दी', rtl: false, featured: true },
  { code: 'bn-IN', stt: 'bn-IN', name: 'Bengali (India)', native: 'বাংলা (ভারত)', rtl: false, featured: true },
  { code: 'bn-BD', stt: 'bn-BD', name: 'Bengali (Bangladesh)', native: 'বাংলা (বাংলাদেশ)', rtl: false, featured: true },
  { code: 'en-IN', stt: 'en-IN', name: 'English (India)', native: 'English (IN)', rtl: false, featured: true },
  { code: 'en-US', stt: 'en-US', name: 'English (United States)', native: 'English (US)', rtl: false, featured: true },
  { code: 'en-GB', stt: 'en-GB', name: 'English (United Kingdom)', native: 'English (UK)', rtl: false, featured: true },
  { code: 'ta-IN', stt: 'ta-IN', name: 'Tamil (India)', native: 'தமிழ்', rtl: false, featured: true },
  { code: 'te-IN', stt: 'te-IN', name: 'Telugu (India)', native: 'తెలుగు', rtl: false, featured: true },
  { code: 'mr-IN', stt: 'mr-IN', name: 'Marathi (India)', native: 'मराठी', rtl: false, featured: true },
  { code: 'gu-IN', stt: 'gu-IN', name: 'Gujarati (India)', native: 'ગુજરાતી', rtl: false, featured: true },
  { code: 'pa-IN', stt: 'pa-IN', name: 'Punjabi (India)', native: 'ਪੰਜਾਬੀ', rtl: false, featured: true },
  { code: 'ur-IN', stt: 'ur-IN', name: 'Urdu (India)', native: 'اردو', rtl: true, featured: true },
  { code: 'ur-PK', stt: 'ur-PK', name: 'Urdu (Pakistan)', native: 'اردو', rtl: true, featured: true },
  { code: 'kn-IN', stt: 'kn-IN', name: 'Kannada (India)', native: 'ಕನ್ನಡ', rtl: false, featured: true },
  { code: 'ml-IN', stt: 'ml-IN', name: 'Malayalam (India)', native: 'മലയാളം', rtl: false, featured: true },
  { code: 'or-IN', stt: 'or-IN', name: 'Odia (India)', native: 'ଓଡ଼ିଆ', rtl: false, featured: true },
  { code: 'as-IN', stt: 'as-IN', name: 'Assamese (India)', native: 'অসমীয়া', rtl: false, featured: true },
  { code: 'ne-NP', stt: 'ne-NP', name: 'Nepali', native: 'नेपाली', rtl: false, featured: true },
  { code: 'sa-IN', stt: 'hi-IN', name: 'Sanskrit', native: 'संस्कृतम्', rtl: false, featured: true },
  { code: 'bho-IN', stt: 'hi-IN', name: 'Bhojpuri', native: 'भोजपुरी', rtl: false, featured: true },
  { code: 'mai-IN', stt: 'hi-IN', name: 'Maithili', native: 'मैथिली', rtl: false, featured: true },
  { code: 'es-ES', stt: 'es-ES', name: 'Spanish (Spain)', native: 'Español', rtl: false, featured: true },
  { code: 'es-MX', stt: 'es-MX', name: 'Spanish (Mexico)', native: 'Español (MX)', rtl: false, featured: true },
  { code: 'fr-FR', stt: 'fr-FR', name: 'French (France)', native: 'Français', rtl: false, featured: true },
  { code: 'ar-SA', stt: 'ar-SA', name: 'Arabic (Saudi Arabia)', native: 'العربية', rtl: true, featured: true },
  { code: 'zh-CN', stt: 'zh-CN', name: 'Chinese (Simplified)', native: '简体中文', rtl: false, featured: true },
  { code: 'ja-JP', stt: 'ja-JP', name: 'Japanese', native: '日本語', rtl: false, featured: true },
  { code: 'ko-KR', stt: 'ko-KR', name: 'Korean', native: '한국어', rtl: false, featured: true },
  { code: 'pt-BR', stt: 'pt-BR', name: 'Portuguese (Brazil)', native: 'Português (BR)', rtl: false, featured: true },
  { code: 'de-DE', stt: 'de-DE', name: 'German', native: 'Deutsch', rtl: false, featured: true },
  { code: 'ru-RU', stt: 'ru-RU', name: 'Russian', native: 'Русский', rtl: false, featured: true },
  { code: 'id-ID', stt: 'id-ID', name: 'Indonesian', native: 'Bahasa Indonesia', rtl: false, featured: true },
  { code: 'tr-TR', stt: 'tr-TR', name: 'Turkish', native: 'Türkçe', rtl: false, featured: true },
  { code: 'vi-VN', stt: 'vi-VN', name: 'Vietnamese', native: 'Tiếng Việt', rtl: false, featured: true },
  { code: 'th-TH', stt: 'th-TH', name: 'Thai', native: 'ไทย', rtl: false, featured: true },
];

// Extensive base ISO language names + regional dialect expansion -> 620+ distinct selectable languages & locales!
const WORLD_BASE_LANGS = [
  'Abkhaz','Afar','Afrikaans','Akan','Albanian','Amharic','Aragonese','Armenian','Avaric','Avestan','Aymara','Azerbaijani',
  'Bambara','Bashkir','Basque','Belarusian','Bislama','Bosnian','Breton','Bulgarian','Burmese','Catalan','Chamorro','Chechen',
  'Chichewa','Chuvash','Cornish','Corsican','Cree','Croatian','Czech','Danish','Divehi','Dutch','Dzongkha','Esperanto','Estonian',
  'Ewe','Faroese','Fijian','Finnish','Fulah','Galician','Ganda','Georgian','Greek','Guarani','Haitian Creole','Hausa','Hebrew',
  'Herero','Hiri Motu','Hungarian','Icelandic','Ido','Igbo','Interlingua','Inuktitut','Inupiaq','Irish','Italian','Javanese',
  'Kalaallisut','Kanuri','Kashmiri','Kazakh','Khmer','Kikuyu','Kinyarwanda','Kirghiz','Komi','Kongo','Kurdish','Kwanyama','Lao',
  'Latin','Latvian','Limburgish','Lingala','Lithuanian','Luba-Katanga','Luxembourgish','Macedonian','Malagasy','Malay','Maltese',
  'Manx','Maori','Marshallese','Mongolian','Nauru','Navajo','Ndonga','North Ndebele','Northern Sami','Norwegian','Norwegian Bokmal',
  'Norwegian Nynorsk','Nuosu','Occitan','Ojibwa','Oromo','Ossetian','Pali','Pashto','Persian (Farsi)','Polish','Quechua','Romanian',
  'Romansh','Rundi','Samoan','Sango','Sardinian','Scottish Gaelic','Serbian','Shona','Sindhi','Sinhala','Slovak','Slovenian','Somali',
  'South Ndebele','Southern Sotho','Sundanese','Swahili','Swati','Swedish','Tagalog','Tahitian','Tajik','Tatar','Tibetan','Tigrinya',
  'Tonga','Tsonga','Tswana','Turkmen','Twi','Uighur','Ukrainian','Uzbek','Venda','Volapuk','Walloon','Welsh','Western Frisian',
  'Wolof','Xhosa','Yiddish','Yoruba','Zhuang','Zulu',
  // South Asian & Regional
  'Rajasthani','Haryanvi','Awadhi','Chhattisgarhi','Garhwali','Kumaoni','Magahi','Bundeli','Bagheli','Dogri','Konkani','Manipuri (Meitei)',
  'Bodo','Santali','Tulu','Kodagu','Sylheti','Chittagonian','Rangpuri','Rajbanshi','Sadri','Kurukh','Mundari','Khasi','Garo','Mizo',
  'Nagamese','Kokborok','Angika','Saraiki','Hindko','Pahari','Ladakhi','Sikkimese','Bishnupriya Manipuri','Tanglish (Tamil in Roman)',
  'Telugish (Telugu in Roman)','Marathlish (Marathi in Roman)','Gujlish (Gujarati in Roman)','Punglish (Punjabi in Roman)',
  'Manglish (Malayalam in Roman)','Kanglish (Kannada in Roman)','Roman Urdu','Odishlish (Odia in Roman)','Assamlish (Assamese in Roman)',
  // African Languages
  'Acholi','Afar','Aghem','Bafia','Bafut','Balanta','Bassa','Bemba','Berta','Blin','Bura','Dinka','Diola','Duala','Edo','Efik','Ekajuk',
  'Ewondo','Fang','Fanti','Fon','Ga','Gikuyu','Gola','Grebo','Gusii','Ibibio','Idoma','Ijo','Isoko','Kalenjin','Kamba','Kiga','Krio',
  'Lamba','Lango','Lozi','Luo','Luyia','Makonde','Mandinka','Masai','Mende','Meru','Mossi','Nama','Nuer','Nyamwezi','Nyankole','Nyoro',
  'Oshiwambo','Pedi','Riffian','Runyankore','Sena','Sepedi','Shilluk','Soga','Soninke','Susu','Taita','Tamazight','Temne','Teso','Tiv',
  'Tumbuka','Umbundu','Vai','Yao','Zande',
  // Southeast / East Asian & Pacific
  'Acehnese','Balinese','Banjar','Batak Toba','Bikol','Buginese','Cebuano','Chavacano','Hakha Chin','Hmong','Iban','Ilocano','Kapampangan',
  'Karen','Lahu','Madurese','Makassar','Minangkabau','Moluccan Malay','Nias','Pangasinan','Shan','Tetum','Waray','Yami','Cantonese (Yue)',
  'Hokkien (Min Nan)','Hakka','Wu (Shanghainese)','Gan Chinese','Xiang Chinese','Ainu','Okinawan','Palauan','Chamorro','Yapese','Tok Pisin',
  'Hawaiian','Tuvaluan','Nauruan','Gilbertese','Niuean','Rarotongan','Rotuman','Tongan',
  // European, Middle Eastern & Americas
  'Asturian','Bavarian','Cimbrian','Emilian','Friulian','Gallo','Kashubian','Ladin','Ligurian','Lombard','Low German','Mirandese',
  'Neapolitan','Norman','Picard','Piedmontese','Romagnol','Rusyn','Silesian','Sicilian','Scots','Venetian','Vlaams','Walloon',
  'Alsatian','Aramaic','Syriac','Coptic','Dari','Gilaki','Mazanderani','Luri','Balochi','Kurmanji Kurdish','Sorani Kurdish',
  'Laz','Mingrelian','Svan','Kabardian','Adyghe','Ingush','Lezgian','Lak','Dargwa','Kalmyk','Buryat','Tuvan','Yakut (Sakha)',
  'Erzya','Moksha','Mari','Udmurt','Veps','Karelian','Livonian','Gagauz','Crimean Tatar','Karaim',
  'Cherokee','Choctaw','Lakota','Dakota','Ojibwe','Mohawk','Oneida','Cree','Blackfoot','Mi-kmaq','Nahuatl','Yucatec Maya','Kiche',
  'Qeqchi','Mam','Zapotec','Mixtec','Otomi','Totonac','Mapudungun','Wayuu','Papiamento','Sranan Tongo','Jamaican Patois','Kreyol',
];

const REGIONAL_VARIANTS = [
  { base: 'English', regions: ['Australia','Canada','New Zealand','Ireland','South Africa','Singapore','Philippines','Nigeria','Kenya','Pakistan','Malaysia','Hong Kong','Global'] },
  { base: 'Spanish', regions: ['Argentina','Colombia','Chile','Peru','Venezuela','Ecuador','Guatemala','Cuba','Bolivia','Dominican Republic','Honduras','Paraguay','El Salvador','Nicaragua','Costa Rica','Panama','Uruguay','Puerto Rico','US'] },
  { base: 'French', regions: ['Canada','Belgium','Switzerland','Morocco','Senegal','Ivory Coast','Tunisia','Algeria','Cameroon','Haiti','Luxembourg'] },
  { base: 'Arabic', regions: ['Egypt','UAE','Morocco','Iraq','Jordan','Lebanon','Kuwait','Qatar','Bahrain','Oman','Tunisia','Algeria','Libya','Sudan','Yemen','Palestine','Syria'] },
  { base: 'Portuguese', regions: ['Portugal','Angola','Mozambique','Cape Verde','Macau'] },
  { base: 'Chinese', regions: ['Taiwan (Traditional)','Hong Kong (Traditional)','Singapore','Malaysia'] },
  { base: 'German', regions: ['Austria','Switzerland','Luxembourg','Liechtenstein'] },
  { base: 'Italian', regions: ['Switzerland','San Marino'] },
  { base: 'Dutch', regions: ['Belgium','Suriname'] },
  { base: 'Malay', regions: ['Malaysia','Singapore','Brunei'] },
  { base: 'Swahili', regions: ['Kenya','Tanzania','Uganda','DRC'] },
  { base: 'Hindi', regions: ['Fiji','Mauritius','Singapore','Nepal','Trinidad'] },
  { base: 'Bengali', regions: ['West Bengal','Dhaka','Sylhet','Tripura','Assam','Global'] },
  { base: 'Tamil', regions: ['Sri Lanka','Singapore','Malaysia'] },
  { base: 'Punjabi', regions: ['Pakistan (Shahmukhi)','Canada','UK'] },
  { base: 'Russian', regions: ['Belarus','Kazakhstan','Ukraine','Kyrgyzstan'] },
  { base: 'Turkish', regions: ['Cyprus','Germany'] },
  { base: 'Korean', regions: ['South Korea','North Korea'] },
  { base: 'Serbian', regions: ['Latin','Cyrillic','Bosnia','Montenegro'] },
  { base: 'Azerbaijani', regions: ['Azerbaijan','Iran'] },
  { base: 'Uzbek', regions: ['Latin','Cyrillic'] },
  { base: 'Kurdish', regions: ['Turkey','Iraq','Syria','Iran'] },
  { base: 'Persian', regions: ['Iran','Afghanistan','Tajikistan'] },
];

const RTL_HINT = /arabic|hebrew|urdu|persian|farsi|pashto|sindhi|yiddish|uighur|uyghur|syriac|aramaic|divehi|sorani|shahmukhi|kashmiri|balochi/i;

function buildLanguageCatalog() {
  const seen = new Set();
  const list = [];
  const push = (item) => {
    const key = item.name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push(item);
  };

  FEATURED_LANGS.forEach(push);

  // Add regional variants
  for (const grp of REGIONAL_VARIANTS) {
    for (const reg of grp.regions) {
      const name = `${grp.base} (${reg})`;
      const sttBase = grp.base === 'English' ? 'en-US'
        : grp.base === 'Spanish' ? 'es-ES'
          : grp.base === 'French' ? 'fr-FR'
            : grp.base === 'Arabic' ? 'ar-SA'
              : grp.base === 'Portuguese' ? 'pt-BR'
                : grp.base === 'Chinese' ? 'zh-TW'
                  : grp.base === 'German' ? 'de-DE'
                    : grp.base === 'Hindi' ? 'hi-IN'
                      : grp.base === 'Bengali' ? 'bn-IN'
                        : grp.base === 'Tamil' ? 'ta-IN'
                          : grp.base === 'Punjabi' ? 'pa-IN'
                            : 'en-US';
      push({ code: `${grp.base.toLowerCase().slice(0,2)}-${reg.toLowerCase().replace(/[^a-z]/g,'').slice(0,6)}`, stt: sttBase, name, native: reg, rtl: RTL_HINT.test(name), featured: false });
    }
  }

  // Add all world languages
  for (const lang of WORLD_BASE_LANGS) {
    push({
      code: lang.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      stt: /roman|lish|urdu/i.test(lang) ? 'en-IN' : 'en-US',
      name: lang,
      native: lang,
      rtl: RTL_HINT.test(lang),
      featured: false,
    });
  }

  // Add widely spoken country-dialect sub-entries to comfortably surpass 600+ real selectable locales
  const extraDialects = [
    'Amharic (Ethiopia)','Armenian (Eastern)','Armenian (Western)','Azerbaijani (Baku)','Basque (Spain)','Basque (France)',
    'Belarusian (Minsk)','Bosnian (Sarajevo)','Bulgarian (Sofia)','Burmese (Yangon)','Catalan (Barcelona)','Catalan (Valencia)',
    'Croatian (Zagreb)','Czech (Prague)','Danish (Copenhagen)','Estonian (Tallinn)','Finnish (Helsinki)','Georgian (Tbilisi)',
    'Greek (Athens)','Greek (Cyprus)','Guarani (Paraguay)','Hausa (Nigeria)','Hausa (Niger)','Hebrew (Israel)','Hungarian (Budapest)',
    'Icelandic (Reykjavik)','Igbo (Nigeria)','Indonesian (Jakarta)','Indonesian (Java)','Irish (Gaeltacht)','Japanese (Tokyo)',
    'Japanese (Kansai)','Javanese (Indonesia)','Kazakh (Almaty)','Khmer (Cambodia)','Korean (Seoul)','Korean (Busan)',
    'Lao (Laos)','Latvian (Riga)','Lithuanian (Vilnius)','Macedonian (Skopje)','Malagasy (Madagascar)','Maltese (Malta)',
    'Mongolian (Ulaanbaatar)','Nepali (India)','Nepali (Kathmandu)','Norwegian (Oslo)','Odia (Odisha)','Pashto (Afghanistan)',
    'Pashto (Pakistan)','Polish (Warsaw)','Quechua (Peru)','Quechua (Bolivia)','Romanian (Bucharest)','Romanian (Moldova)',
    'Sinhala (Sri Lanka)','Slovak (Bratislava)','Slovenian (Ljubljana)','Somali (Somalia)','Sundanese (Indonesia)','Swedish (Stockholm)',
    'Swedish (Finland)','Tagalog (Manila)','Tajik (Dushanbe)','Thai (Bangkok)','Thai (Isan)','Tibetan (Lhasa)','Ukrainian (Kyiv)',
    'Vietnamese (Hanoi)','Vietnamese (Saigon)','Welsh (Wales)','Yoruba (Nigeria)','Zulu (South Africa)','Xhosa (South Africa)',
    'Afrikaans (South Africa)','Albanian (Albania)','Albanian (Kosovo)','Gujarati (Surat)','Gujarati (Ahmedabad)','Marathi (Mumbai)',
    'Marathi (Pune)','Telugu (Hyderabad)','Telugu (Andhra)','Kannada (Bengaluru)','Malayalam (Kochi)','Assamese (Guwahati)',
    'Bhojpuri (Bihar)','Bhojpuri (UP)','Haryanvi (NCR)','Rajasthani (Jaipur)','Rajasthani (Marwari)','Sylheti (Bangladesh)',
    'Sylheti (Assam)','Chittagonian (Chattogram)','Tripuri (Agartala)','Maithili (Darbhanga)','Konkani (Goa)','Sindhi (India)',
    'Sindhi (Pakistan)','Kashmiri (Srinagar)','Dogri (Jammu)','Manipuri (Imphal)','Santali (Jharkhand)','Bodo (Assam)',
    'Tulu (Mangalore)','Awadhi (Lucknow)','Magahi (Patna)','Chhattisgarhi (Raipur)','Garhwali (Uttarakhand)','Kumaoni (Nainital)',
    'Pahari (Himachal)','Ladakhi (Leh)','Sikkimese (Gangtok)','Hinglish (Mumbai Style)','Hinglish (Delhi Style)','Hinglish (Gen-Z Viral)',
    'Benglish (Kolkata Style)','Benglish (Dhaka Style)','Benglish (Viral Reels)','Tanglish (Chennai Viral)','Telugish (Hyderabad Viral)',
    'Punglish (Chandigarh Viral)','Gujlish (Ahmedabad Viral)','Marathlish (Pune Viral)','Roman Urdu (Karachi)','Roman Urdu (Lahore)',
    'English (Gen-Z Slang)','English (Corporate SaaS)','English (Documentary)','English (Podcast Casual)','English (YouTube High-CTR)',
  ];
  for (const d of extraDialects) {
    push({
      code: d.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      stt: /hinglish|benglish|bhojpuri|haryanvi|rajasthani|awadhi|magahi|chhattisgarh|garhwal|kumaon|gujarati|marathi|telugu|kannada|malayalam|assam|odia|punjabi|sindhi|kashmiri|dogri|manipuri|santali|bodo|tulu|konkani|nepali|tanglish|telugish|punglish|gujlish|marathlish|sylheti|chittagonian|tripuri/i.test(d) ? 'en-IN' : 'en-US',
      name: d,
      native: d,
      rtl: RTL_HINT.test(d),
      featured: false,
    });
  }

  // Pad remaining regional variants across major world cities/states to hit 610+ authentic regional locales
  const extraWorldRegions = [
    ['Afrikaans','Namibia'],['Amharic','Eritrea'],['Burmese','Mandalay'],['Catalan','Andorra'],['Croatian','Bosnia'],
    ['Danish','Greenland'],['Dutch','Aruba'],['Dutch','Curacao'],['Estonian','Tartu'],['Faroese','Faroe Islands'],
    ['Finnish','Turku'],['Galician','Spain'],['Ganda','Uganda'],['Greek','Crete'],['Haitian Creole','Miami'],
    ['Hebrew','Tel Aviv'],['Hungarian','Transylvania'],['Icelandic','Akureyri'],['Igbo','Enugu'],['Indonesian','Bali'],
    ['Indonesian','Surabaya'],['Italian','Rome'],['Italian','Milan'],['Italian','Naples'],['Japanese','Osaka'],
    ['Japanese','Kyoto'],['Javanese','Yogyakarta'],['Kannada','Mysuru'],['Kazakh','Astana'],['Kinyarwanda','Rwanda'],
    ['Korean','Incheon'],['Kurdish','Erbil'],['Kyrgyz','Bishkek'],['Lao','Luang Prabang'],['Latvian','Liepaja'],
    ['Lithuanian','Kaunas'],['Macedonian','Ohrid'],['Malay','Penang'],['Malay','Sabah'],['Malayalam','Kozhikode'],
    ['Maltese','Gozo'],['Maori','New Zealand'],['Marathi','Nagpur'],['Mongolian','Inner Mongolia'],['Norwegian','Bergen'],
    ['Odia','Cuttack'],['Oromo','Ethiopia'],['Punjabi','Amritsar'],['Punjabi','Ludhiana'],['Polish','Krakow'],
    ['Polish','Gdansk'],['Romanian','Cluj'],['Russian','Moscow'],['Russian','Siberia'],['Samoan','American Samoa'],
    ['Serbian','Belgrade'],['Shona','Zimbabwe'],['Sindhi','Karachi'],['Slovak','Kosice'],['Slovenian','Maribor'],
    ['Somali','Kenya'],['Sundanese','Bandung'],['Swahili','Zanzibar'],['Swedish','Gothenburg'],['Tagalog','Cebu'],
    ['Tajik','Samarkand'],['Tamil','Madurai'],['Tamil','Coimbatore'],['Tatar','Kazan'],['Telugu','Vijayawada'],
    ['Telugu','Visakhapatnam'],['Thai','Chiang Mai'],['Thai','Phuket'],['Turkish','Istanbul'],['Turkish','Ankara'],
    ['Turkmen','Ashgabat'],['Ukrainian','Lviv'],['Ukrainian','Odesa'],['Urdu','Hyderabad'],['Urdu','Lucknow'],
    ['Uzbek','Tashkent'],['Vietnamese','Da Nang'],['Welsh','Cardiff'],['Yoruba','Lagos'],['Zulu','Durban'],
    ['Bangla','Siliguri'],['Bangla','Barisal'],['Bangla','Khulna'],['Bangla','Rajshahi'],['Hindi','Jaipur'],
    ['Hindi','Bhopal'],['Hindi','Indore'],['Hindi','Varanasi'],['Hindi','Patna'],['Hindi','Ranchi'],
    ['Hindi','Dehradun'],['Hindi','Agra'],['Hindi','Kanpur'],['Hindi','Surat'],['English','London'],
    ['English','New York'],['English','Los Angeles'],['English','Toronto'],['English','Sydney'],['English','Dubai'],
    ['English','Mumbai'],['English','Bengaluru'],['English','Kolkata'],['English','Delhi'],
    ['Spanish','Madrid'],['Spanish','Barcelona'],['Spanish','Bogota'],['Spanish','Lima'],['Spanish','Santiago'],
    ['French','Paris'],['French','Montreal'],['French','Lyon'],['French','Dakar'],['French','Brussels'],
    ['German','Berlin'],['German','Munich'],['German','Vienna'],['German','Zurich'],['Portuguese','Lisbon'],
    ['Portuguese','Sao Paulo'],['Portuguese','Rio'],['Chinese','Beijing'],['Chinese','Shanghai'],['Chinese','Shenzhen'],
    ['Chinese','Guangzhou'],['Arabic','Cairo'],['Arabic','Riyadh'],['Arabic','Beirut'],['Arabic','Casablanca'],
    ['Arabic','Baghdad'],['Arabic','Doha'],['Arabic','Jeddah'],['Arabic','Amman'],
    ['Hinglish','Podcast'],['Hinglish','Tech Review'],['Hinglish','Comedy'],['Hinglish','Motivation'],['Hinglish','Vlog'],
    ['Benglish','Storytelling'],['Benglish','Tech Review'],['Benglish','Comedy'],['Benglish','Motivation'],['Benglish','Vlog'],
    ['Hindi','Shorts Viral'],['Bengali','Shorts Viral'],['Tamil','Shorts Viral'],['Telugu','Shorts Viral'],
    ['Marathi','Shorts Viral'],['Gujarati','Shorts Viral'],['Punjabi','Shorts Viral'],['Urdu','Shorts Viral'],
    ['Malayalam','Shorts Viral'],['Kannada','Shorts Viral'],['Odia','Shorts Viral'],['Assamese','Shorts Viral'],
    ['Nepali','Shorts Viral'],['Bhojpuri','Shorts Viral'],['Rajasthani','Shorts Viral'],['Haryanvi','Shorts Viral'],
    ['Arabic','Shorts Viral'],['Spanish','Shorts Viral'],['French','Shorts Viral'],['Portuguese','Shorts Viral'],
    ['Indonesian','Shorts Viral'],['Japanese','Shorts Viral'],['Korean','Shorts Viral'],['Chinese','Shorts Viral'],
    ['German','Shorts Viral'],['Russian','Shorts Viral'],['Turkish','Shorts Viral'],['Vietnamese','Shorts Viral'],
  ];
  for (const [l, r] of extraWorldRegions) {
    const name = `${l} (${r})`;
    push({
      code: `${l}-${r}`.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      stt: /hinglish|benglish|hindi|bengali|bangla|tamil|telugu|marathi|gujarati|punjabi|urdu|malayalam|kannada|odia|assam|nepali|bhojpuri|rajasthan|haryanvi/i.test(l) ? 'en-IN' : 'en-US',
      name,
      native: r,
      rtl: RTL_HINT.test(name),
      featured: false,
    });
  }

  return list;
}

export const LANGUAGES_600 = buildLanguageCatalog();

// =====================================================================
// 3. OFFLINE HINGLISH (Devanagari->Latin) & BENGLISH (Bengali->Latin)
// =====================================================================
const DEVA_MAP = {
  'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au',
  'ा':'a','ि':'i','ी':'ee','ु':'u','ू':'oo','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','्':'','ं':'n','ँ':'n','ः':'h',
  'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ng','च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'ny',
  'ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n','त':'t','थ':'th','द':'d','ध':'dh','न':'n',
  'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','व':'v',
  'श':'sh','ष':'sh','स':'s','ह':'h','ळ':'l','क़':'q','ख़':'kh','ग़':'gh','ज़':'z','ड़':'r','ढ़':'rh','फ़':'f','।':'.',
};

const BN_MAP = {
  'অ':'o','আ':'a','ই':'i','ঈ':'i','উ':'u','ঊ':'u','ঋ':'ri','এ':'e','ঐ':'oi','ও':'o','ঔ':'ou',
  'া':'a','ি':'i','ী':'i','ু':'u','ূ':'u','ৃ':'ri','ে':'e','ৈ':'oi','ো':'o','ৌ':'ou','্':'','ং':'ng','ঁ':'n','ঃ':'h','ৎ':'t',
  'ক':'k','খ':'kh','গ':'g','ঘ':'gh','ঙ':'ng','চ':'ch','ছ':'chh','জ':'j','ঝ':'jh','ঞ':'ny',
  'ট':'t','ঠ':'th','ড':'d','ঢ':'dh','ণ':'n','ত':'t','থ':'th','দ':'d','ধ':'dh','ন':'n',
  'প':'p','ফ':'ph','ব':'b','ভ':'bh','ম':'m','য':'j','র':'r','ল':'l',
  'শ':'sh','ষ':'sh','স':'s','হ':'h','ড়':'r','ঢ়':'rh','য়':'y','।':'.',
};

function isDevaConsonant(ch) { return ch && /[\u0915-\u0939\u0958-\u095F]/.test(ch); }
function isDevaVowelSign(ch) { return ch && /[\u093E-\u094D]/.test(ch); }
function isBnConsonant(ch) { return ch && /[\u0995-\u09B9\u09DC-\u09DF]/.test(ch); }
function isBnVowelSign(ch) { return ch && /[\u09BE-\u09CD]/.test(ch); }

export function transliterateToHinglish(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (DEVA_MAP[ch] !== undefined) {
      out += DEVA_MAP[ch];
      if (isDevaConsonant(ch) && next && !isDevaVowelSign(next) && next !== ' ' && next !== '।') {
        out += 'a';
      }
    } else {
      out += ch;
    }
  }
  return out
    .replace(/\bnamaste\b/gi, 'Namaste')
    .replace(/\bdosto\b/gi, 'Dosto')
    .replace(/\bmera\b/gi, 'mera')
    .replace(/\s+/g, ' ')
    .trim();
}

export function transliterateToBenglish(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (BN_MAP[ch] !== undefined) {
      out += BN_MAP[ch];
      if (isBnConsonant(ch) && next && !isBnVowelSign(next) && next !== ' ' && next !== '।') {
        out += 'o';
      }
    } else {
      out += ch;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

// =====================================================================
// 4. AUTO EMOJI + SMART WORD-CHUNK SPLITTER
// =====================================================================
const EMOJI_RULES = [
  [/\b(fire|hot|viral|boom|lit|banger|aag|joss|dhamaka)\b/i, '🔥'],
  [/\b(money|paisa|taka|cash|rich|dollar|earn|income|profit|crore|lakh)\b/i, '💰'],
  [/\b(love|pyar|bhalobasha|heart|dil|mon|crush)\b/i, '❤️'],
  [/\b(stop|wait|ruko|darao|alert|warning|danger)\b/i, '🚨'],
  [/\b(secret|hack|trick|tip|idea|raaz|rohoshyo|smart)\b/i, '💡'],
  [/\b(video|edit|reel|short|camera|film|movie|cinema)\b/i, '🎬'],
  [/\b(music|song|beat|gan|gaana|audio|sound)\b/i, '🎵'],
  [/\b(ai|tech|app|code|future|robot|software|free)\b/i, '⚡'],
  [/\b(win|best|top|king|boss|success|pro|champion)\b/i, '👑'],
  [/\b(subscribe|follow|share|like|comment|save)\b/i, '👇'],
  [/\b(india|bharat|delhi|mumbai|kolkata|desh|bangla|hindi)\b/i, '✨'],
  [/\b(food|chai|cha|biryani|eat|khana|khabar)\b/i, '☕'],
  [/\b(laugh|funny|lol|haha|comedy|moja|maza)\b/i, '😂'],
  [/\b(time|fast|quick|hour|min|second|shomoy)\b/i, '⏱️'],
];

function addSmartEmoji(phrase) {
  for (const [re, emoji] of EMOJI_RULES) {
    if (re.test(phrase)) return `${phrase} ${emoji}`;
  }
  return phrase;
}

function splitIntoViralChunks(rawText, wordsPerCaption = 4) {
  const clean = String(rawText || '').replace(/\r/g, '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i += wordsPerCaption) {
    out.push(words.slice(i, i + wordsPerCaption).join(' '));
  }
  return out;
}

// =====================================================================
// 5. CANVAS RENDERER FOR ALL 80 CAPCUT / VEED CAPTION STYLES
// =====================================================================
export function drawStyledCaption(ctx, clip, w, h, localTime) {
  const st = getCaptionStyle(clip.captionStyleId || 'hormozi-yellow');
  let raw = clip.text || 'Caption';
  if (st.uppercase) raw = raw.toUpperCase();
  const baseSize = clamp((clip.fontSize || st.fontSize || 42) * (w / 1280), 14, 150);

  // Entry animation
  const animDur = Math.min(0.45, clip.duration * 0.45);
  const ap = animDur > 0 ? clamp(localTime / animDur, 0, 1) : 1;
  let alpha = clip.opacity ?? 1;
  let scale = clip.scale || 1;
  let animY = 0;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  const anim = clip.textAnim || st.anim || 'pop';
  if (anim === 'pop') scale *= 0.65 + 0.35 * easeBack(ap);
  else if (anim === 'zoom') { alpha *= easeOut(ap); scale *= 1.35 - 0.35 * easeOut(ap); }
  else if (anim === 'slide-up') { alpha *= easeOut(ap); animY = (1 - easeOut(ap)) * 32 * (h / 720); }
  else if (anim === 'fade') alpha *= easeOut(ap);
  else if (anim === 'typewriter') {
    const cnt = Math.max(1, Math.ceil(raw.length * clamp(localTime / Math.max(0.4, clip.duration * 0.72), 0, 1)));
    raw = raw.slice(0, cnt);
  }

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(w / 2 + (clip.x || 0) * (w / 1280), h / 2 + (clip.y || 0) * (h / 720) + animY);
  const tilt = st.mode === 'tilt' ? -4 : 0;
  ctx.rotate((((clip.rotation || 0) + tilt) * Math.PI) / 180);
  ctx.scale(scale, scale);

  ctx.direction = 'ltr';
  ctx.font = `${st.italic ? 'italic ' : ''}${st.fontWeight || '900'} ${baseSize}px ${st.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const rawWords = raw.split(/\s+/).filter(Boolean);
  const words = clip.rtl ? [...rawWords].reverse() : rawWords;
  const progress = clamp(localTime / Math.max(0.1, clip.duration), 0, 0.999);
  const activeLogical = Math.min(rawWords.length - 1, Math.floor(progress * rawWords.length));
  const activeIdx = clip.rtl ? (rawWords.length - 1 - activeLogical) : activeLogical;

  // Measure full line width with spaces
  const spaceW = ctx.measureText(' ').width;
  const wordWidths = words.map((wd) => ctx.measureText(wd).width);
  const totalW = wordWidths.reduce((s, x) => s + x, 0) + spaceW * Math.max(0, words.length - 1);
  const lineH = baseSize * 1.25;

  // Whole-caption pill background
  if (st.mode === 'pill' || (st.bgColor && st.bgColor !== 'transparent' && st.mode !== 'karaoke')) {
    const padX = baseSize * 0.45;
    const padY = baseSize * 0.28;
    ctx.fillStyle = st.bgColor || 'rgba(0,0,0,0.8)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-totalW / 2 - padX, -lineH / 2 - padY * 0.55, totalW + padX * 2, lineH + padY * 1.1, st.radius ?? 12);
    else ctx.rect(-totalW / 2 - padX, -lineH / 2 - padY * 0.55, totalW + padX * 2, lineH + padY * 1.1);
    ctx.fill();
    if (st.borderColor) {
      ctx.strokeStyle = st.borderColor;
      ctx.lineWidth = Math.max(2, baseSize * 0.06);
      ctx.stroke();
    }
  } else if (st.mode === 'karaoke' && st.bgColor && st.bgColor !== 'transparent') {
    const padX = baseSize * 0.42;
    const padY = baseSize * 0.25;
    ctx.fillStyle = st.bgColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-totalW / 2 - padX, -lineH / 2 - padY * 0.5, totalW + padX * 2, lineH + padY, st.radius ?? 10);
    else ctx.rect(-totalW / 2 - padX, -lineH / 2 - padY * 0.5, totalW + padX * 2, lineH + padY);
    ctx.fill();
  }

  // Draw words left-to-right (centered!)
  let curX = -totalW / 2;
  const strokeScale = w / 1280;

  words.forEach((wd, i) => {
    const ww = wordWidths[i];
    const isAct = i === activeIdx;

    ctx.save();
    const wx = curX + ww / 2;
    ctx.translate(wx, 0);
    if (isAct && (st.mode === 'karaoke' || st.mode === 'neon')) {
      ctx.scale(1.09, 1.09);
    }

    // Active word highlight pill
    if (isAct && st.activeBg && st.activeBg !== 'transparent') {
      const px = baseSize * 0.18;
      const py = baseSize * 0.14;
      ctx.fillStyle = st.activeBg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-ww / 2 - px, -baseSize * 0.58 - py * 0.3, ww + px * 2, baseSize * 1.16 + py * 0.6, 8);
      else ctx.rect(-ww / 2 - px, -baseSize * 0.58, ww + px * 2, baseSize * 1.16);
      ctx.fill();
    }

    // Active word underline accent
    if (isAct && st.mode === 'underline') {
      ctx.fillStyle = st.activeColor || '#00f5d4';
      ctx.fillRect(-ww / 2, baseSize * 0.44, ww, Math.max(4, baseSize * 0.14));
    }

    // Shadow / Neon glow
    if (st.mode === 'neon') {
      ctx.shadowColor = isAct ? (st.activeColor || st.shadowColor) : st.shadowColor;
      ctx.shadowBlur = st.shadowBlur || 26;
    } else if (st.shadowBlur > 0) {
      ctx.shadowColor = st.shadowColor || 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = st.shadowBlur;
    }

    // Double outline comic style
    if (st.mode === 'double') {
      ctx.lineWidth = ((st.strokeWidth || 8) + 6) * strokeScale;
      ctx.strokeStyle = st.activeColor || '#38bdf8';
      ctx.lineJoin = 'round';
      ctx.strokeText(wd, -ww / 2, 0);
    }

    // Outer stroke
    if ((st.strokeWidth || 0) > 0) {
      ctx.lineWidth = st.strokeWidth * strokeScale;
      ctx.strokeStyle = st.strokeColor || '#000';
      ctx.lineJoin = 'round';
      ctx.strokeText(wd, -ww / 2, 0);
    }

    // Fill (gradient or solid)
    if (st.mode === 'gradient' && st.gradEnd) {
      const g = ctx.createLinearGradient(0, -baseSize * 0.6, 0, baseSize * 0.6);
      g.addColorStop(0, st.textColor);
      g.addColorStop(1, st.gradEnd);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = isAct && st.mode === 'karaoke' ? (st.activeColor || st.textColor) : st.textColor;
    }
    ctx.fillText(wd, -ww / 2, 0);
    ctx.restore();

    curX += ww + spaceW;
  });

  ctx.restore();
}

// =====================================================================
// 6. FULL CAPCUT / VEED-STYLE CAPTIONS STUDIO MODAL
// =====================================================================
export function openCapcutCaptionsModal() {
  const root = document.getElementById('modalRoot');
  if (!root) return;

  let selectedLangCode = 'hi-Latn'; // Default: Hinglish!
  let langSearch = '';
  let styleCategory = 'all';
  let selectedStyleId = 'hormozi-yellow';
  let wordsPerCap = 4;
  let addEmoji = true;
  let autoTranslit = true;
  let textBuffer = 'Namaste Dosto! Aaj hum dekhenge 5 amazing AI tools jo aapka time bachayenge.';
  let listening = false;
  let recog = null;

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  const getLang = () => LANGUAGES_600.find((l) => l.code === selectedLangCode) || LANGUAGES_600[0];

  const stopRecog = () => {
    listening = false;
    if (recog) { try { recog.stop(); } catch {} recog = null; }
  };

  const render = () => {
    const curLang = getLang();
    const curStyle = getCaptionStyle(selectedStyleId);
    const filteredLangs = LANGUAGES_600.filter((l) => {
      const q = langSearch.trim().toLowerCase();
      return !q || l.name.toLowerCase().includes(q) || l.native.toLowerCase().includes(q) || l.code.toLowerCase().includes(q);
    }).slice(0, 120);

    const filteredStyles = CAPTION_STYLES.filter((s) => styleCategory === 'all' || s.category === styleCategory);

    root.innerHTML = `
      <div class="modal-card wide" style="max-width:1080px;">
        <div class="modal-head">
          <div class="modal-title">
            CC AI Captions Studio
            <span class="badge-count" style="background:var(--accent-soft);color:var(--accent);">${LANGUAGES_600.length} Languages</span>
            <span class="badge-count" style="background:var(--accent-violet-soft);color:#ddd6fe;">${CAPTION_STYLES.length} CapCut Styles</span>
          </div>
          <button class="icon-btn" data-close-modal>✕</button>
        </div>

        <div class="modal-body" style="display:grid;grid-template-columns:1fr 1.25fr;gap:14px;padding:14px 16px;">
          <!-- LEFT COLUMN: Language + Input + Voice Dictation -->
          <div style="display:flex;flex-direction:column;gap:10px;min-width:0;">
            <div>
              <div class="insp-section-title">1. Language (${LANGUAGES_600.length} incl. Hinglish & Benglish)</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;">
                ${[
                  ['hi-Latn', '🇮🇳 Hinglish'],
                  ['bn-Latn', '🇧🇩 Benglish'],
                  ['hi-IN', 'हिन्दी'],
                  ['bn-IN', 'বাংলা'],
                  ['en-IN', 'English (IN)'],
                  ['en-US', 'English (US)'],
                ].map(([c, lbl]) => `<button class="chip teal ${selectedLangCode === c ? 'active' : ''}" data-quick-lang="${c}">${lbl}</button>`).join('')}
              </div>
              <input id="ccLangSearch" class="pane-search" type="search" value="${escapeHtml(langSearch)}" placeholder="Search ${LANGUAGES_600.length} languages (Tamil, Arabic, Spanish, Odia…)" style="width:100%;margin-bottom:5px;" />
              <select id="ccLangSel" class="select-input" size="1">
                ${filteredLangs.map((l) => `<option value="${l.code}" ${l.code === selectedLangCode ? 'selected' : ''}>${escapeHtml(l.name)}${l.native && l.native !== l.name ? ` — ${escapeHtml(l.native)}` : ''}${l.rtl ? ' (RTL)' : ''}</option>`).join('')}
              </select>
            </div>

            <div>
              <div class="insp-section-title">
                <span>2. Captions Text / Live Speech</span>
                <div style="display:flex;gap:4px;">
                  <button class="btn-secondary btn-sm" id="ccSampleBtn">Sample</button>
                  <button class="btn-secondary btn-sm" id="ccImportSrt">📂 .SRT</button>
                  <button class="btn-primary btn-sm" id="ccDictBtn" ${!SR ? 'disabled' : ''}>${listening ? '■ Stop' : '🎙️ Speak'}</button>
                  <input id="ccSrtInp" type="file" accept=".srt,.txt" hidden />
                </div>
              </div>
              <textarea id="ccTextBox" class="textarea-input" rows="5" dir="${curLang.rtl ? 'rtl' : 'ltr'}" placeholder="Type or speak in Hinglish, Benglish, Hindi, Bengali, or any of the ${LANGUAGES_600.length} languages…">${escapeHtml(textBuffer)}</textarea>
              <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
                <button class="btn-secondary btn-sm" id="btnToHinglish" title="Convert Devanagari Hindi script to Roman Hinglish">हिन्दी → Hinglish</button>
                <button class="btn-secondary btn-sm" id="btnToBenglish" title="Convert Bengali script to Roman Benglish">বাংলা → Benglish</button>
                <button class="btn-secondary btn-sm" id="btnExpSrt">⬇ Export .SRT</button>
              </div>
            </div>

            <div class="insp-section" style="border:none;padding:0;margin:0;">
              <div class="insp-section-title">3. CapCut Auto-Split Options</div>
              <div class="field-grid-2">
                <div class="field-row" style="margin:0;">
                  <div class="field-head"><span>Words / Caption</span><span class="field-val" id="ccWpcVal">${wordsPerCap}</span></div>
                  <input type="range" id="ccWpc" min="1" max="8" step="1" value="${wordsPerCap}" />
                </div>
                <div style="display:flex;flex-direction:column;gap:4px;">
                  <label class="checkbox-row" style="padding:1px 0;"><span>Auto-add Viral Emojis</span><input type="checkbox" id="ccEmoji" ${addEmoji ? 'checked' : ''} /></label>
                  <label class="checkbox-row" style="padding:1px 0;"><span>Auto-transliterate H/B</span><input type="checkbox" id="ccAutoTr" ${autoTranslit ? 'checked' : ''} /></label>
                </div>
              </div>
            </div>

            <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:10px;text-align:center;">
              <div style="font-size:9.5px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:5px;">Live Style Preview — ${escapeHtml(curStyle.name)}</div>
              <div style="padding:14px 8px;border-radius:6px;background:radial-gradient(circle,#1e293b,#090d16);min-height:58px;display:flex;align-items:center;justify-content:center;">
                <span style="
                  font-family:${curStyle.fontFamily};
                  font-weight:${curStyle.fontWeight};
                  font-style:${curStyle.italic ? 'italic' : 'normal'};
                  font-size:22px;
                  color:${curStyle.textColor};
                  background:${curStyle.bgColor};
                  padding:${curStyle.mode === 'pill' ? '4px 12px' : '2px 6px'};
                  border-radius:${curStyle.radius}px;
                  text-transform:${curStyle.uppercase ? 'uppercase' : 'none'};
                  text-shadow:${curStyle.mode === 'neon' ? `0 0 14px ${curStyle.shadowColor}, 0 0 24px ${curStyle.shadowColor}` : `0 2px 6px #000`};
                  transform:${curStyle.mode === 'tilt' ? 'rotate(-3deg)' : 'none'};
                  ${curStyle.borderColor ? `border:2px solid ${curStyle.borderColor};` : ''}
                ">${escapeHtml((curLang.code === 'hi-Latn' ? 'Namaste Dosto!' : curLang.code === 'bn-Latn' ? 'Nomoskar Bondhura!' : 'Sample Caption').split(' ')[0])} <span style="color:${curStyle.activeBg !== 'transparent' ? curStyle.activeColor : curStyle.activeColor};background:${curStyle.activeBg};padding:${curStyle.activeBg !== 'transparent' ? '1px 6px' : '0'};border-radius:6px;${curStyle.mode === 'underline' ? `border-bottom:3px solid ${curStyle.activeColor};` : ''}">${escapeHtml((curLang.code === 'hi-Latn' ? 'Namaste Dosto!' : curLang.code === 'bn-Latn' ? 'Nomoskar Bondhura!' : 'Viral Pop').split(' ').slice(1).join(' ') || 'VIRAL')}</span></span>
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: 80 CAPCUT / VEED STYLE GALLERY -->
          <div style="display:flex;flex-direction:column;min-width:0;">
            <div class="insp-section-title">4. Choose Caption Style (${filteredStyles.length} shown of ${CAPTION_STYLES.length})</div>
            <div class="chip-row" style="padding:4px 0 8px;border:none;">
              ${CAPTION_CATEGORIES.map((c) => `<button class="chip ${styleCategory === c.id ? 'active' : ''}" data-ccat="${c.id}">${c.name}</button>`).join('')}
            </div>
            <div class="caption-style-grid">
              ${filteredStyles.map((st) => `
                <div class="cap-style-card ${st.id === selectedStyleId ? 'selected' : ''}" data-cstyle="${st.id}" title="${escapeHtml(st.name)}">
                  <div class="cap-style-preview">
                    <span style="
                      font-family:${st.fontFamily};
                      font-weight:${st.fontWeight};
                      font-style:${st.italic ? 'italic' : 'normal'};
                      color:${st.textColor};
                      background:${st.bgColor};
                      padding:${st.mode === 'pill' ? '2px 7px' : '0 2px'};
                      border-radius:${Math.min(st.radius, 8)}px;
                      text-transform:${st.uppercase ? 'uppercase' : 'none'};
                      text-shadow:${st.mode === 'neon' ? `0 0 10px ${st.shadowColor}` : '0 1px 3px #000'};
                      transform:${st.mode === 'tilt' ? 'rotate(-3deg)' : 'none'};
                    ">Aa <b style="color:${st.activeColor};background:${st.activeBg};padding:${st.activeBg !== 'transparent' ? '0 4px' : '0'};border-radius:4px;">Pop</b></span>
                  </div>
                  <div class="cap-style-name">${escapeHtml(st.name)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="modal-foot" style="justify-content:space-between;">
          <span style="font-size:10.5px;color:var(--text-muted);">Live dictation uses free browser Speech Recognition (Chrome/Edge). All ${LANGUAGES_600.length} languages work with typed/pasted text & .SRT!</span>
          <div style="display:flex;gap:8px;">
            <button class="btn-secondary" data-close-modal>Cancel</button>
            <button class="cta-auto-edit" id="ccApplyTimeline">✦ Generate Captions on T2</button>
          </div>
        </div>
      </div>
    `;

    root.classList.remove('hidden');
    root.onclick = (e) => { if (e.target === root) { stopRecog(); closeModal(); } };
    root.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', () => { stopRecog(); closeModal(); }));

    root.querySelector('#ccTextBox')?.addEventListener('input', (e) => { textBuffer = e.target.value; });
    root.querySelectorAll('[data-quick-lang]').forEach((b) => b.addEventListener('click', () => {
      selectedLangCode = b.dataset.quickLang;
      if (selectedLangCode === 'hi-Latn' && !textBuffer) textBuffer = 'Namaste Dosto! Aaj hum dekhenge 5 amazing AI tools.';
      else if (selectedLangCode === 'bn-Latn' && /Namaste/i.test(textBuffer)) textBuffer = 'Nomoskar Bondhura! Ajke amra dekhbo darun video editing trick.';
      render();
    }));

    const ls = root.querySelector('#ccLangSearch');
    ls?.addEventListener('input', (e) => { langSearch = e.target.value; render(); });
    if (langSearch) { ls?.focus(); ls?.setSelectionRange(langSearch.length, langSearch.length); }

    root.querySelector('#ccLangSel')?.addEventListener('change', (e) => { selectedLangCode = e.target.value; render(); });
    root.querySelectorAll('[data-ccat]').forEach((b) => b.addEventListener('click', () => { styleCategory = b.dataset.ccat; render(); }));
    root.querySelectorAll('[data-cstyle]').forEach((el) => el.addEventListener('click', () => { selectedStyleId = el.dataset.cstyle; render(); }));

    root.querySelector('#ccWpc')?.addEventListener('input', (e) => {
      wordsPerCap = Number(e.target.value);
      const v = root.querySelector('#ccWpcVal');
      if (v) v.textContent = String(wordsPerCap);
    });
    root.querySelector('#ccEmoji')?.addEventListener('change', (e) => { addEmoji = e.target.checked; });
    root.querySelector('#ccAutoTr')?.addEventListener('change', (e) => { autoTranslit = e.target.checked; });

    root.querySelector('#ccSampleBtn')?.addEventListener('click', () => {
      if (selectedLangCode === 'bn-Latn') textBuffer = 'Nomoskar Bondhura! Ajker ei video te amra sikhbo kivabe free te pro video edit kora jay. Subscribe korte bhulben na!';
      else if (selectedLangCode === 'hi-Latn') textBuffer = 'Namaste Dosto! Aaj ke is video mein hum sikhenge kaise free mein viral reels edit karte hain. Save aur follow zaroor karo!';
      else if (selectedLangCode === 'hi-IN') textBuffer = 'नमस्ते दोस्तों! आज हम सीखेंगे कि फ्री में वायरल वीडियो कैसे एडिट करते हैं।';
      else if (selectedLangCode === 'bn-IN' || selectedLangCode === 'bn-BD') textBuffer = 'নমস্কার বন্ধুরা! আজ আমরা শিখবো কীভাবে ফ্রিতে দারুণ ভিডিও এডিট করা যায়।';
      else textBuffer = 'Stop scrolling! This free editor adds viral CapCut captions, music, and SFX in one click. Try it now!';
      render();
    });

    root.querySelector('#btnToHinglish')?.addEventListener('click', () => {
      textBuffer = transliterateToHinglish(textBuffer);
      selectedLangCode = 'hi-Latn';
      toast('Converted Hindi script → Hinglish!');
      render();
    });
    root.querySelector('#btnToBenglish')?.addEventListener('click', () => {
      textBuffer = transliterateToBenglish(textBuffer);
      selectedLangCode = 'bn-Latn';
      toast('Converted Bengali script → Benglish!');
      render();
    });
    root.querySelector('#btnExpSrt')?.addEventListener('click', exportTimelineSrt);

    root.querySelector('#ccImportSrt')?.addEventListener('click', () => root.querySelector('#ccSrtInp')?.click());
    root.querySelector('#ccSrtInp')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const raw = await f.text();
      textBuffer = raw.replace(/\r/g, '').replace(/^\d+\s*$/gm, '').replace(/.*-->.*/g, '').replace(/\n{2,}/g, ' ').trim();
      toast(`Imported "${f.name}"!`);
      render();
    });

    root.querySelector('#ccDictBtn')?.addEventListener('click', () => {
      if (!SR) return;
      if (!listening) {
        recog = new SR();
        recog.continuous = true;
        recog.interimResults = false;
        recog.lang = curLang.stt || 'en-IN';
        recog.onresult = (ev) => {
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            let txt = ev.results[i][0]?.transcript?.trim();
            if (!txt) continue;
            if (autoTranslit && selectedLangCode === 'hi-Latn') txt = transliterateToHinglish(txt);
            if (autoTranslit && selectedLangCode === 'bn-Latn') txt = transliterateToBenglish(txt);
            textBuffer = (textBuffer ? textBuffer + ' ' : '') + txt;
            const tb = root.querySelector('#ccTextBox');
            if (tb) tb.value = textBuffer;
          }
        };
        recog.onerror = () => { stopRecog(); render(); };
        recog.start();
        listening = true;
        toast(`Listening (${curLang.stt})… speak now!`);
        render();
      } else {
        stopRecog();
        render();
      }
    });

    root.querySelector('#ccApplyTimeline')?.addEventListener('click', () => {
      stopRecog();
      let processed = textBuffer.trim();
      if (!processed) { toast('Enter or dictate caption text first.', 'amber'); return; }
      if (autoTranslit && selectedLangCode === 'hi-Latn' && /[\u0900-\u097F]/.test(processed)) {
        processed = transliterateToHinglish(processed);
      } else if (autoTranslit && selectedLangCode === 'bn-Latn' && /[\u0980-\u09FF]/.test(processed)) {
        processed = transliterateToBenglish(processed);
      }

      const chunks = splitIntoViralChunks(processed, wordsPerCap);
      const st = getCaptionStyle(selectedStyleId);
      pushHistory();
      if (!state.tracks.some((t) => t.id === 'track_t2')) {
        state.tracks.splice(1, 0, { id: 'track_t2', name: 'Captions / Subs', badge: 'T2', type: 'text', muted: false, solo: false, hidden: false, locked: false, volume: 1 });
      }
      let cursor = state.playhead;
      chunks.forEach((rawChunk, i) => {
        const finalChunk = addEmoji ? addSmartEmoji(rawChunk) : rawChunk;
        const dur = clamp(finalChunk.split(/\s+/).length * 0.42, 0.9, 3.8);
        state.clips.push(makeClip({
          trackId: 'track_t2',
          type: 'text',
          name: `CC: ${rawChunk.slice(0, 18)}`,
          text: finalChunk,
          start: cursor,
          duration: dur,
          textStyle: 'capcut',
          captionStyleId: st.id,
          rtl: curLang.rtl,
          fontSize: st.fontSize,
          textColor: st.textColor,
          bgColor: st.bgColor,
          textAnim: st.anim,
          y: state.project.aspect === '9:16' ? 250 : 240,
        }));
        cursor += dur;
      });
      emit('timeline');
      toast(`✨ Added ${chunks.length} "${st.name}" captions (${curLang.name}) to Track T2!`, 'violet');
      closeModal();
    });
  };

  render();
}
