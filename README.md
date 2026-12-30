# CutFlow Studio — Free Online Video Editor

A 100% free, open-source, **Filmora-style browser video editor** built with zero paid APIs and zero server requirements. Deploy straight to **GitHub + Vercel** so anyone can use it online for free — all video editing, folders, presets, Auto Edit, and rendering happen privately in the user's browser!

## Features

- **📝 Script / Topic → Auto Video Studio**: Paste a short topic, full script, bullet outline, or upload a `.txt` / `.md` / `.srt` / `.json` file, pick a preset (8 built-in presets + your imported skills), review/edit the auto-generated scene-by-scene storyboard, and click **Build Full Video on Timeline**. Automatically creates/maps scenes, Shot Director camera moves, LUT grades, transitions, hook titles, synced subtitles, chapter markers, auto-matched & ducked free music, timed SFX hits, optional free browser TTS narration preview, downloadable `.srt` subtitles, and Director Shot List (`.md`) saved straight into your **Scripts & Plans** folder.
- **Filmora-Style Multi-Track Timeline**: Video, Overlay/PIP, Titles/Text, Music, and SFX/Voiceover tracks with add-track support, split/razor (`S` / `Ctrl+B`), trim handles, drag & reorder, magnetic snapping, ripple delete, mute/solo/lock/hide, zoom, markers (`M`), and 50-step Undo/Redo.
- **Free Music Library (10 Genres) & Free SFX (12 Hits)**: Synthesized royalty-free tracks (`Cinematic Horizon`, `Titan Pulse`, `Bright Vlog Groove`, `Viral Hype Beat`, `Midnight Lo-Fi`, `Earth Documentary`, `Future Tech Pulse`, `Shadow Suspense`, `Golden Memory`, `Morning Travel`) plus 12 instant-preview SFX (`Whoosh`, `Sub Impact`, `Tension Riser`, `Bass Drop`, `UI Pop`, `Sparkle`, `Glitch`, `Shutter`, `CTA Ding`, `Soft Chime`, `Keyboard Tick`, `Trailer Braam`).
- **In-App Folders & Media Manager**: Organized folders (`Raw Footage`, `B-Roll`, `Audio & Music`, `Sound Effects`, `Assets & Graphics`, `Scripts & Plans`, `Exports`, plus unlimited custom folders). Upload files or drag-and-drop from your computer directly into any folder — stored persistently in IndexedDB.
- **✦ Presets Button (All Skills Library)**:
  - **Shot Director**: 22 real animated camera moves (Slow Push In, Dolly Zoom/Vertigo, Orbit, Whip Pan, Crash Zoom, Handheld Drift, Crane Rise, FPV Dive, Dutch Angle, Rack Focus, Speed Ramp, etc.).
  - **Still-to-Film**: 2.5D parallax motion, beat-grid animatics, and film-finish color LUTs.
  - **REA Video Breakdown**: One-click viral pacing & hook templates (3s Hook, Story Arc, Magic Reveal, High-Energy Montage, Talking Head Retention).
  - **Three.js 3D & FX Studio**: Procedural particle embers, lens flare, starfield, scanlines, film grain, chromatic aberration, Cinemascope letterbox, neon glow pulse.
  - **Watch & QA**: Auto storyboard frame strip generator & flash/safe-area QA inspector.
  - **Import Custom Skills Folder (`All Skils`)**: Click **Import Skills Folder** inside Presets to load your own `SKILL.md` folders or JSON preset packs directly into the editor (saved locally in the browser).
- **⚡ Auto Edit Button**: One-click automated video editing with 6 styles (`Viral Reels/TikTok`, `Cinematic Trailer`, `YouTube Vlog`, `Podcast/Talking Head`, `Documentary Film`, `Music Beat Montage`). Includes real WebAudio silence/energy detection, beat-grid cutting, automatic color grading, Shot Director camera moves, transitions, intro title & chapter cards, and music ducking.
- **Real-Time Preview & Inspector**: Interactive drag/scale/rotate handles on the canvas, green screen chroma key, color grading sliders (exposure, brightness, contrast, saturation, temperature, tint, vignette, grain, blur), speed/opacity/blend modes, rich text titles & lower thirds, and live microphone voiceover recording.
- **Free Client-Side Export**: Export real video (`WebM` / `MP4` when browser-supported) in 720p/1080p/4K at 24/30/60 FPS across 16:9, 9:16, 1:1, or 4:5 aspect ratios, save PNG snapshots, save/load `.json` project files, and automatically store exports inside the in-app **Exports** folder.

## Deploy Free to GitHub & Vercel

1. Create a new repository on [GitHub](https://github.com/new).
2. Inside `D:\SAAS`, run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: CutFlow Studio"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. Go to [Vercel](https://vercel.com), click **Add New Project**, import your GitHub repo, and click **Deploy**.
   - Framework Preset: **Other**
   - Build Command: *(leave empty)*
   - Output Directory: `.`
4. Your free public video editor is live!

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Play / Pause |
| `S` or `Ctrl+B` | Split clip at playhead |
| `Delete` / `Backspace` | Delete selected clip |
| `Shift+Delete` | Ripple delete clip |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `Ctrl+D` | Duplicate selected clip |
| `←` / `→` | Step 1 frame back / forward |
| `J` / `K` / `L` | Shuttle rewind / pause / play |
| `M` | Add marker at playhead |
| `Ctrl+E` | Open Export dialog |
| `V` | Select tool |
| `C` | Razor / Split tool |
| `Home` / `End` | Jump to start / end |

## License

MIT — free to use, modify, share, and host publicly.
