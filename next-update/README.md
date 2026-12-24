# Vanta SketchUp — Music Studio

A static browser DAW using HTML, CSS and Web Audio. The main app needs no server-side components; the optional imported synth editor includes a prebuilt React interface and WebAssembly engine. Rebuilding that editor requires npm and Emscripten.

## Run locally

Serve the folder over HTTP (ES modules / fetch need HTTP, `file://` works for the core but is not recommended):

```bash
python3 -m http.server 8000
# open http://localhost:8000/ (Vanta SketchUp)
```

Or use any static server. The app uses strictly relative paths (`./css/...`, `./js/...`) so it works at `/` and under a subpath like `/repo/`.

## Toolbar

The FL-inspired toolbar groups menus and hints at the left, transport and time above pattern and window shortcuts, with Vanta's layer, synth, drum, keyboard and FX controls fitted into the same two rows. When space is tight, the VANTA button opens the remaining controls; at very narrow desktop widths the main racks can also scroll horizontally. Existing actions and keyboard shortcuts are unchanged. The optional browser regression is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/toolbar-layout.test.js`.

## Imported synth lite test

**Help → Test imported synth (lite)** opens an attribution notice, then a separate eight-voice test with an expanded synth editor. Stop DAW playback before starting it: initializing the engine may briefly interrupt audio. This is not a DAW channel; it does not play project notes or participate in project saves or WAV exports. Closing the test releases its separate audio context. It is loaded only on request.

This version is distributed under [GPLv3](./LICENSE.txt); see the [third-party notices](./third-party/imported-synth/NOTICE.txt), [complete source archive](./preview-source.zip), and [engine build instructions](./third-party/imported-synth/source/README.txt). Original third-party copyright and license notices remain in the source. The modified engine is about 1.6 MB uncompressed and used about 92 MiB of WebAssembly memory after initialization in one local measurement; actual browser memory and performance vary. The test's build requires Emscripten, although the built website itself remains static. The separate legacy app outside this directory is not relicensed by this notice.

## Add instruments

Use **+ ADD CHANNEL** at the bottom of the Channel Rack to add a new **VANTA SYNTH**, **SAMPLER**, **SLICER**, or **CHIPBOX** layer. The new layer opens for editing and is available in the rack and project; an empty new sampler is silent until you load a sample. The add button stays outside the horizontally scrolling step grid. The optional browser regression is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/add-instrument.test.js`.

## Rotary controls

Shared theme-colored rotary controls are used for the Channel Rack, swing, mixer pan, synthesizer oscillator and envelope/filter controls, six-unit FX rack, and sampler/drum inspector controls. Drag vertically, hold **Shift** while dragging for finer adjustment, use the mouse wheel for small steps, or double-click (or Alt/Ctrl-click) to reset. The hint bar shows the current value. The backing range inputs remain available to keyboard users. The [desktop audit](../docs/desktop-audit.md) records remaining gaps and verification limits.

## Audio clips and drum samples (preview)

Audio clips show a full-height waveform combining both stereo channels. Instances of the same clip share their decoded audio and waveform data, and waveform analysis yields periodically so long files do not monopolize the interface. Periodic autosave waits until playback stops to avoid serializing large embedded audio files during playback; save JSON manually as a backup. Browser storage has a size limit and autosave is best effort.

Drop or choose multiple audio files for the drum machine and they fill the selected pad and following pads. The import is one undoable action; valid samples are embedded in project JSON and included in WAV exports. Large samples make project files larger. Older projects without embedded drum samples still use the built-in fallback; reload those samples if needed. Drum pattern round-trips preserve piano-roll timing, length, velocity and pan. The current drum machine remains a fixed ten-pad, 32-step design, not a full FL Studio Channel Rack replacement.

In the Piano Roll, turn on **SLICE** and click a note to split it at the selected snap position; turn it off to return to normal editing. Chop uses the current snap interval and keeps any final remainder. A slide drawn at the start of a pattern now has an audible auto-created base note, and that base follows the initial drag length. Playlist audio slicing remains available from its own SLICE tool; the separate Playlist pattern-clip slicer is still bar-based and can restart the pattern content.

## Mixer plugin editors (preview)

Select an effect in an insert slot, then press **OPEN** for its own movable plugin window inside the DAW. You can open multiple slots at once, switch mixer tracks without closing them, and click a window to bring it forward. Each editor uses its own slot's actual controls and follows the current theme. Drag its title bar (or use the arrow keys) to move it; Escape or × closes only the focused editor. Windows close if their slot is replaced or reordered, or a project is loaded, to avoid editing stale settings. The Parametric EQ insert now has frequency, width and gain controls with its own response graph; this is separate from the master EQ.

Chorus, Phaser and Compressor now expose controls for their real audio processing; Delay includes feedback. The master insert rack also processes the master signal in live playback and WAV export. Because master effects were previously bypassed, opening an older project that has effects assigned to the master may sound different in this preview.

**Vanta Gross** is the single new time-and-volume effect: it has independent 16-step, one-bar envelopes, a wet/dry mix and pass, gate, stutter, reverse-slice and half-speed presets. It is inspired by Gross Beat, not a complete reproduction of it. Existing projects with the previous Vanta Gross or Vanta Laggify keep their legacy sound and can be explicitly upgraded from their effect panel; the old Laggify option is hidden from new selections. Upgrading may change the sound and old effect automation. Some mixer plugin parameters do not yet support automation, and the insert Parametric EQ is a single band.

## Master EQ spectrum

The master EQ graph displays a live, post-EQ frequency spectrum behind its response curve whenever its panel is visible. It follows audio playback and live notes, uses the current theme, and stays idle when the EQ is hidden. It is a master-output display, not a per-insert analyser. The spectrum does not change the audio or WAV export.

## Mixer console

The Mixer uses resizable, FL-inspired channel strips with a vertical volume fader and level meter, pan, and mute/solo/phase switches. Scroll horizontally to reach the remaining inserts; select a strip and open **TRACK · EQ** for its effect slots. When the mixer is maximized, that same rack and the EQ are docked on its right; restoring the mixer returns the rack to its floating window. The seven-band EQ controls the **master output**, not the selected insert. Drag a numbered band to change frequency and gain, and use the mouse wheel over a band to change its width. The curved line shows the combined response of the master EQ filters. The console follows the current theme, and its controls and right-click automation work as before.

Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/mixer-console.test.js` and `node tests/mixer-dock-eq.test.js` with the same environment.

## Vanta Face Cam

In **Mixer → TRACK · EQ**, select a track and choose **VANTA FACE CAM** in an insert slot’s **EFFECTS** group. Its pixelated, mirrored preview and frame follow the current Vanta theme. Choose **START CAMERA** and grant the browser permission; **STOP CAMERA** turns it off. Camera access requires a browser that supports `getUserMedia` and a secure context (HTTPS or localhost).

The camera is off by default—even when opening a saved project—and the user must start it again each time. The preview uses video only: it does not request the microphone, transmit or record video, add video to project files, change the mixer audio, or include video in WAV export. The stream is stopped and the image cleared when the slot is disabled or changed, the track selection changes, the Track · EQ window is closed or minimized, or the tab is hidden or closed. If a permission request is still pending, cancelling or leaving the view also discards any late-arriving stream. Camera permission may be managed in the browser’s site settings. Preview refresh is reduced with the adaptive light UI profile.

Optional browser regression with a fake video device: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/face-cam.test.js`.

## Vanta Fuse and Soft Clip

In **Mixer → TRACK · EQ**, select an insert and choose **VANTA FUSE** or **VANTA SOFT CLIP** in a slot’s **DISTORTION** group. These are independently designed Vanta effects inspired by fast distortion and soft clipping workflows, not Image-Line plug-ins or exact replicas. Existing **DISTORTION** and **VANTA CLIP** slots and saved projects remain unchanged.

**Fuse** has Drive, Tone, Mix and Output. **Soft Clip** has Drive, Knee, Mix and Output. Mix at zero is dry; Output at 50% is unity and 0% is silence. High drive or output can be loud, so start quietly. The curve is an illustration of the transfer shape, not a level meter. Soft Clip is not a brick-wall limiter; oversampling and later processing can produce peaks above its curve. Settings are saved with the project and used for live playback and WAV export. These new controls do not currently support automation. Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/vanta-color-fx.test.js`.

## Slicer and master visualizer

Add **SLICER** from the Channel Rack, or select **SLICER** in an instrument window, then **LOAD SAMPLE**. Mono or stereo files up to 16 MB and two minutes are supported; the browser must be able to decode the format. Samples and slice settings are embedded in project JSON, so larger samples make larger project files. Empty slicers are silent. Projects wait for slicer decoding before WAV export.

Click the waveform to select a region and position the cursor, double-click or **ADD AT CURSOR** to add a marker, drag a marker to move it, and use **DELETE MARKER** or **CLEAR MARKERS** to remove markers. With the waveform focused, arrows move the cursor, Enter adds a marker and Delete removes the selected marker. **GRID × 8** replaces markers with an even grid; **DETECT TRANSIENTS** replaces them with automatically detected attacks (results depend on the material). The first marker is fixed at the start; there are at most 48 slices. Slices map in order from MIDI 60 (C4) upward. Selected regions have pitch, reverse, level, pan and amplitude ADSR controls; **AUDITION** plays the selected region. **SEND SEQUENCE TO PIANO ROLL** adds notes at the sample's original timing using the current project tempo; it does not replace existing notes. Markers and settings are undoable, and the same instrument plays in the transport and WAV export.

Open **View → Master Visualizer** for a floating analysis-only display of the post-master output. Oscilloscope, spectrum, true stereo vectorscope and peak meter are joined by Orbit and Particles creative modes. It does not process the audible output; it stops drawing while closed or minimized and follows Vanta's reduced visual-refresh profile. The existing compact toolbar visualizer remains available. This is a Vanta implementation inspired by slicing and visualization workflows, not a full Slicex or Wave Candy clone.

Choose **SPECTROGRAM** in the Master Visualizer’s mode menu to see the output’s frequency history. Use the **TEXT** field (prompted with “Add your name here.”) to add your own theme-colored overlay; clear the field to hide it. The same overlay is available in the other master visualizer modes. Text is a local browser preference, not project audio or a WAV export.

Optional browser regressions: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/slicer-visualizer.test.js` and `node tests/spectrogram-text.test.js` with the same environment.

## CHIPBOX instruments

Add **CHIPBOX** from the Channel Rack, or select **CHIPBOX** in an instrument window. Its compact instrument selector offers nine [BeepBox](https://www.beepbox.co/)-inspired families: chip wave, pulse width, supersaw, harmonics, picked string, spectrum, FM, noise, and drumset. The applicable controls appear for the selected family, alongside a filter and amplitude envelope. Harmonics and spectrum each have eight adjustable levels; FM is a simplified two-operator instrument. The spectrum instrument here is pitched rather than a full BeepBox spectrum editor.

CHIPBOX drumset plays a synthesized kick on C, snare on D, tom on A and hi-hat on the other notes, repeating each octave. It is a compact four-sound kit, not BeepBox's editable per-note drum spectrum. The string is a short synthesized pluck; the noise instrument offers white, pink-style, and metallic noise. These are Vanta implementations inspired by BeepBox, not its original engine, presets, or an exact recreation. **AUDITION C4** tests the current sound; use the piano roll or MIDI browser to play other notes. The existing preset menu can save and rename custom sounds. Instrument settings are stored in project JSON and work with mixer routing, effects, transport and WAV export.

Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/chipbox.test.js`.

## Mood chord generator

Open **Patterns → Chord Generator** or the piano roll’s **Tools → Chord Generator**. Select one or more existing root notes, or choose **Match a root pitch** to find notes of that pitch class on the active instrument layer. Choose a specific root occurrence, filter suggestions by feeling, and click a chord. The translucent notes on the roll are only a preview: they are not saved, played by the transport or exported. **Audition** plays the suggestion through the active instrument; **Stop** stops the audition.

**Place Notes** adds only the missing chord tones around the chosen root, preserving its timing, length, velocity and pan. Existing overlapping tones are skipped; choices outside the piano-roll range are disabled rather than clamped. Choose a different root to work on it separately. Each placement is one undo step; closing the tool discards its preview. The floating panel can be dragged by its title. Feelings are starting points, not objective labels. No network service is used. Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/chord-generator.test.js`.

## MIDI browser preview

Open **BROWSER [F8] → MIDI**, choose **LOAD FOLDER** or **FILES**, then select a MIDI file. A miniature piano roll shows the imported notes across the whole file; the shaded portion represents the first three seconds. Click **PREVIEW 3s** to hear those seconds through the currently selected pitched instrument, or **STOP** to end it. The preview is dry (no instrument or mixer effects), does not change the project, and can play while the project transport runs. Muted instruments and empty samplers must be unmuted or loaded first.

Click **IMPORT**, or drag the file onto the piano roll, to use the existing MIDI import: it adds new layers and applies the MIDI tempo rather than placing notes at the drop position. Stop the transport before importing. Folder contents stay local and are kept only for the current browser session. The preview follows the importer's up-to-eight track/channel limit, pitch-range adjustment and single-tempo interpretation; MIDI files up to 2 MB are supported here. For responsiveness, dense three-second previews are limited to 128 notes and 16 simultaneous voices; skipped notes are reported. The visual display shows up to 30,000 notes; larger files are flagged. The full import is not subject to the preview voice limit.

Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/midi-browser.test.js`.

## Tap tempo and audio editing

Tap **TAP** beside BPM on quarter-note beats; after two taps the project tempo follows the average of up to four recent intervals. Pause for two seconds to start a new tap sequence. The project tempo range remains 60–220 BPM.

In the Playlist, use **Slice** and click an audio clip to split it at the selected Playlist snap position. The pieces share the original source non-destructively and can be moved independently. With Pencil selected, drag an audio clip's left or right edge to trim it; dragging the left edge back restores previously trimmed content. Enable **STRETCH** and drag the right edge to change speed and duration instead: pitch changes with speed, like tape. Waveforms follow the clip's source position, reverse, loop and playback rate. Editing is undoable and persists in the project; live playback and WAV use the same source offsets. To avoid interrupting a pre-queued song loop, stop the transport before slicing or dragging audio edges while a song loop is active.

Optional browser regression: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/tap-audio-edit.test.js`.

## Playlist pattern playback

In SONG mode, a pattern clip automatically repeats on its track through the song length, stopping when a later pattern starts on that track. The dashed Playlist blocks show these automatic repeats; explicitly overlapping clips still play together. New pattern clips cover the source pattern's notes, and the song is at least as long as the selected Bars setting. Audio clips keep their own loop settings and are not auto-extended. PAT mode is unchanged. WAV export follows the same pattern repeats as live playback; mute, solo, slip and stretch still apply.

This also applies to existing projects: if a track was intended to become silent before the end of the song, place a later empty pattern on that track (or mute the track). The optional browser regression is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/playlist-repeat.test.js`.

Synth effects racks are allocated only when an effect is enabled, and voices share a rack per patch and audio context, including during WAV export. Finished live synth voices disconnect after their oscillators stop and a conservative filter-tail grace period, without disconnecting the shared effects bus; this avoids leaving their drive processing connected until browser garbage collection. If the live scheduler falls behind, it skips synth/sampler notes whose releases have already finished rather than constructing silent voices; notes still sounding remain eligible. The optional browser regressions are `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/audio-workload.test.js`, `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/scheduler-catchup.test.js` and `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/synth-voice-cleanup.test.js`. The lag warning reports frame or main-thread delays; it cannot identify their cause or diagnose audio dropouts.

## Playlist ruler and automatic UI performance

Click the Playlist ruler to seek. Dragging it no longer creates a loop. Previously saved song-loop selections still play and can be cleared by right-clicking the Playlist ruler; the piano roll's own loop controls are unchanged.

When Vanta opens, a loading screen tracks the studio modules as they load. A separate diagnostic dialog then blurs the studio while running a short, local interface-responsiveness check based on animation-frame timing. If it observes slow frames, Vanta can start with a lighter visual profile; it does not benchmark audio, inspect files, transmit or save a diagnostic report, or change audio quality. You can skip the check to open the studio immediately; otherwise the dialog briefly shows the result and closes automatically. A hidden tab, insufficient samples, or a failed startup produces an inconclusive result rather than a device verdict. **Options → UI performance · Auto** reports the result and current profile. This check cannot guarantee lag-free playback.

Vanta automatically reduces visual refresh work on devices that report a small number of processor threads or low device memory, or after sustained slow frames. When frame rates stay low, a stronger LIGHT+ profile further reduces the automatic refresh rate of the visualizer, mixer meters and piano-roll playback. It also works on devices already using the light profile, and relaxes after sustained recovery. A stable 30 Hz display alone does not trigger LIGHT+. Closed or minimized piano rolls and mixers skip unnecessary drawing. Audio scheduling, sound quality, project data and direct editing are unchanged. Browser-provided hints and local frame timing stay in the page: Vanta does not scan your files or send device data anywhere. Some browsers do not expose device memory, so the runtime observation still works without it. **Options → UI performance · Auto** shows the current profile. This can reduce UI work, but cannot guarantee smooth playback on every machine.

For an additional opt-in audio trade-off, **Options → Low-CPU synth drive · live only** turns off oversampling on the synth's built-in drive for newly started live notes. This can reduce audio processing work on drive-heavy synth patches but may introduce audible high-frequency aliasing. It does not affect sampler voices, mixer effects or patches with no synth drive. It starts OFF each time the page opens, does not change the project, and WAV exports always use the normal full-quality setting; switching it during playback only affects new notes. It may not fix an audio dropout.

The optional regressions are `node tests/ui-performance.test.js` and, with Puppeteer/Chromium available, `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/playlist-audio.test.js`, `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/adaptive-ui-browser.test.js` and `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/low-cpu-synth-drive.test.js`.

## Audio diagnostic

For an intermittent audio glitch, open **Options → Audio diagnostic**, choose **START**, close the panel, and reproduce the problem. Reopen the panel, choose **STOP**, then **COPY REPORT** and paste it into a support message. If clipboard access is unavailable, the report is selected so you can press Ctrl+C. Closing the panel does not stop monitoring; closing the browser tab discards the report. **CLEAR** discards it immediately.

Monitoring is opt-in and local to the tab. It keeps at most 120 one-second samples and 40 lag events in memory: audio-context state and clocks, browser-reported latency and sample rate, visibility, playback mode/position, the active UI and low-CPU drive settings, and frame or main-thread lag. It does not record audio, names, notes, URLs, or device identifiers, and does not transmit anything. Output timestamps describe browser timing, not whether sound reached the speakers; some browsers do not provide every timing field. Sampling reads the existing audio context without creating or resuming it; the app's normal first-interaction audio unlock may still create a context. The optional browser regression is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/audio-diagnostics.test.js`.

## UI test lab

In the DAW, choose **Options → Open Vanta Debug Fix**. Scroll the picker with the mouse wheel and select an interface or a mixer effect; its interactive copy opens without the surrounding DAW. **BACK** returns to the picker, then to the DAW. The picker discovers registered windows and current mixer effect choices, so it reflects later redesigns rather than relying on static mockups. The original project is not loaded into the copy or changed by it. Copy-side local/session storage is in memory, and its sample-browser IndexedDB persistence is disabled; closing or resetting the copy discards its changes. Explicit file imports/exports still use the browser's normal file dialogs.

In an interface, press **PLAY LOOP** to audition the built-in two-bar test song: it routes layer 1 to mixer **Insert 1**, then through the **master** 7-band EQ. Choose a mixer effect in the picker, or load it in Insert 1's slots, to hear it; press **STOP** when finished. BACK to the picker also stops the loop. PLAY LOOP reselects layer 1 and restores its Insert 1 routing, but keeps the copy's effect settings. The master EQ is global, not a separate EQ per insert. Audio-triggered sidechain testing needs a separate routed source; the built-in loop only feeds Insert 1. If the main project was already playing, it continues independently; stop it first to avoid hearing both. Opening another preset or using the sampler can change the test instrument, so reset the copy if it becomes silent.

The app stays dependency-free. With the app served, the optional integration test runs as `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/debug-lab.test.js`.

## Drum PAT / SONG

In the drum layer’s piano roll, the pad-name column sits beside the note grid instead of covering its first beats. Click a pad name to audition it, or click the grid to place a hit; the velocity lane stays aligned with the grid. The optional browser regression is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/drum-roll-gutter.test.js`.

The drum machine opens with a pattern ready to edit. **PAT** focuses the drum layer and loops its two-bar pattern; **SONG** chains drum patterns and keeps the main transport in sync. In SONG, the read-only step grid follows the playhead. With no Playlist clips, the song length extends to fit the drum arrangement; when Playlist clips are present, the Playlist controls the song arrangement. The toolbar Bars selector remains the working-pattern length, not a limit on a longer drum song. Project saves retain pattern and arrangement links.

An optional mouse-driven browser regression creates a C-major scale and drum beat, checks live audio and long-song playback, and exercises undo, reload and both switches: `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/drum-transport.test.js`.

## Automation clips

Right-click a supported control to create an automation clip at its current value; right-clicking empty Playlist space does not create one. Supported controls are mixer volume and pan, synth and sampler filter cutoff, CHIPBOX filter cutoff and FM depth, and the live-automatable Wet/Dry, delay time, predelay and damping controls on supported mixer insert effects. New CHIPBOX and sampler clips follow their instrument layer when layers are reordered, and work in live playback and WAV export. Double-click a clip to add a breakpoint, drag points to edit them, and use undo/redo for point edits. Effect automation is tied to its insert and effect slot, including when that slot is moved. Right-clicking an unsupported plug-in control reports that it cannot be automated yet; it does not create a misleading clip. The automation picker can place copies of clips already created. Existing clips and project files remain supported. The optional browser regression test runs with `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/automation-rmb.test.js` while the app is served; `tests/instrument-automation.test.js` additionally checks instrument automation and offline rendering. `tests/startup-check.test.js` checks startup, skip and the failure fallback with the same browser environment.

## Floating windows

Every studio window has minimize, maximize and close buttons in its title bar. Minimize collapses the window to a draggable title bar; maximize fills the workspace below the toolbar. Press the same button again to restore the previous window geometry. Opening a minimized view from the toolbar also restores it. Window positions and modes are saved locally, and **Options → Reset Window Layout** restores the defaults. The optional interaction test is `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/window-controls.test.js`.

## Window resize regression test

The application remains dependency-free. The DAW regression tests default to the root page (set `VANTA_URL` to use a different server); the debug-lab test also exercises the standalone `debug.html` entry (set `VANTA_DEBUG_URL` if needed). An optional browser test exercises the floating windows with real mouse drags, minimum sizes, scrolling, drum controls and layout persistence. Serve the app, install `puppeteer-core` separately, and run `NODE_PATH=/path/to/node_modules CHROME_PATH=/path/to/chromium node tests/window-resize.test.js` (set `VANTA_URL` if the server is not on port 8000).

## Deploy to GitHub Pages

1. Push `index.html`, `debug.html`, `studio.html`, `css/`, `js/` to the repo.
2. In GitHub: **Settings → Pages → Source: GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` uploads the repo root as a static artifact — no build.

## Structure

- `index.html` — DAW and isolated test-copy shell.
- `debug.html` — optional standalone Vanta Debug Fix entry page.
- `studio.html` — compatibility redirect to the DAW.
- `css/app.css` — all styles + theme tokens (Vanta, mono, paper, chrome, lime + upgrades).
- `js/00-debug-isolation.js` — ephemeral browser storage for debug copies only.
- `js/00-core-engine.js` — utils, state, synth engine, sequencer, presets, MIDI.
- `js/01-roll-renderer.js` — piano-roll canvas + FL-style notes (`drawNote`).
- `js/02-interaction.js` — mouse / keyboard editing, drag, marquee, zoom.
- `js/03-synth-ui.js` — synth modal, toolbar/transport, persistence, WAV export.
- `js/04-ui-upgrade.js` — Playlist / Mixer / Channel Rack views.
- `js/05-themes-upgrade.js` — extra themes (aqua, amber, ultraviolet, cobalt, bloodstone).
- `js/07-mobile.js` — mobile studio layout (inactive — the app is PC-only now).
- `js/08-advanced-playlist.js` — audio/automation clips, sampler, sidechain, ambient.
- `js/09-fl-features.js` — FL muscle-memory batch: swing, metronome, rack velocity/menu, playlist tools, F8 browser shell (left dock, tabs, search), stamp/snap, arp tools.
- `js/10-side-browser.js` — left browser engine: folder import, IndexedDB persistence, inline waveform previews, drag-to-pad.
- `js/11-lag-finder.js` — lag monitor (frame drops, long tasks, event-loop stalls) + the themed bottom-left sticker.
- `js/16-debug-lab.js` — isolated interactive test copy and mixer audition loop.
- `js/22-chipbox.js` — compact BeepBox-inspired instrument families using Web Audio.
- `js/18-chord-generator.js` — mood-filtered chord suggestions, audition and non-destructive roll preview.
- `js/19-midi-browser.js` — local MIDI file browser, piano-roll preview and isolated three-second audition.

Load order matters — scripts share globals. Do not reorder.

## Piano-roll notes (FL-style, Vanta palette)

Notes use a palette-preserving enamel gradient (`fill` → `fill2`), slim 1px edge, top sheen, bottom velocity strip, white selection outline with corner handles, and clipped labels. Geometry, slide behaviour, and velocity values are unchanged.

## Channel Rack + Playlist (FL-style)

- **Channel Rack** (`C`): 16-step rows with beat grouping, hover lift, and glow on active steps.
- **Playlist** (`P`): 64-bar arrangement with rounded clips, mini note previews, and a glowing playhead.
- **Block themes** (selector in each view header): `THEME MATCHED` (theme gradient), `AQUA` (cyan cyber gradient), `LIQUID GLASS` (translucent blur + highlight). Audio clips in Playlist share the same aqua / liquid-glass styles.

## FL feature batch (`js/09-fl-features.js`)

- **Swing** — slider in the Channel Rack header (`state.swing`, 0–100). Delays off-beat 16ths with a triangular curve: 100% = full triplet feel, downbeats never move so loops stay locked. Applied to live scheduling *and* WAV export; saved with the project.
- **Metronome** — `METRO` button in the transport (moves next to Play/Stop on boot). Accent on every bar downbeat; live-only, never printed into exports.
- **Channel Rack** — drag a step vertically (or wheel it) to set its velocity, with a velocity fill on every lit step; right-click a channel name for `FILL EVERY 2/4 STEPS`, `CLEAR STEPS`, `RANDOM VELOCITY`, `CLONE CHANNEL` (copies settings + notes with fresh ids); the playing step column lights up while the rack view is open.
- **Playlist tools** — `PENCIL / BRUSH / SLICE / MUTE / DELETE` in the view header (capture-phase handlers, so they coexist with the pencil defaults); brush drags paint a stroke as one undo step; mute dims the clip and silences it in playback and export; zoom buttons drive a `--plCell` CSS variable (16–72 px cells).
- **Vanta Synth** — **SOUND** shows oscillator wave, pitch and level alongside filter, amp envelope and output. **ADVANCED** reveals oscillator fine tuning, pan, detune and phase plus modulation and voice controls; the **EFFECTS** button opens the layer’s separate FX window. Switching views does not change the sound. Oscillator knobs support drag and keyboard arrows.
- **Mixer** — peak-hold caps on every meter (white line, ~1.5 s decay); double-click a fader to reset it (volume → unity, pan → center). In **TRACK · EQ**, each effect slot groups its plug-ins under **DISTORTION**, **EQ** and **EFFECTS**; **EMPTY** clears the slot.
- **Piano-roll tools II** — `Randomize` (`Alt+R` / Tools menu) opens an FL-style dialog with velocity ±, timing ± and pitch ± limits (pitch results snap to the active scale); `Flip Vertical / Flip Horizontal` in the Tools menu; `Ctrl+B` as a second `Ctrl+D` duplicate-after; `Alt+C` chop actually fires now (the menu label existed, the key binding didn't).
- **Rack & mixer QoL** — `Alt+Z / Alt+U` zip-unzip the channel rack (compact rows, mute/solo stay); `Alt+L` locates the channel routed to the selected mixer insert — from any other view it does the reverse and jumps to the insert for the channel you're editing; while the typing keyboard is armed, Alt shortcuts never trigger a playing note.
- **F8 browser — left dock** — the search browser now docks on the **left** and pushes the app (and the drum machine) aside instead of overlapping. Four tabs: **KIT** (default), **SAMPLES** (pads — select + preview), **PRESETS** (grouped, click = apply + audition), and **MIDI** (file and note previews). The KIT tab takes a whole folder of drums (`LOAD FOLDER…` or drop the folder anywhere on it), draws an **inline waveform** in every sample row (decoded in the background, peaks cached), and every row is **draggable onto a drum-machine pad**. The folder is stored in IndexedDB and **comes back after a reload** with no re-picking. Search filters the tree live; `Enter` loads the highlighted hit, `↑/↓` audition. The old embedded drum-machine import (`LOAD KIT…` / `LOAD FILES…` / the in-machine browser column) is gone — the side browser replaced it. `BROWSER [F8]` button next to the view toggles; Esc closes.
- **Piano roll** — `STAMP` select (triad maj/min, dom7, maj7, sus4, power, octave) places whole chords; `SNAP` toggles snapping drawn notes to the highlighted scale (scale highlighting itself is untouched). Tools menu gains **Arp Up / Arp Down / Staccato / Humanize**.
- **Keys** — `F5` playlist · `F6` channel rack · `F7` piano roll · `F8` browser · `F9` mixer (F1–F8 stay octave keys while the typing keyboard is on) · `Ctrl+R` export WAV. Undo/Redo buttons sit in the core bar.

## FL revamp · drums, sampler, pad groups

- **Drum machine → FL Channel Settings** — the pad inspector is now FL's channel-settings window: title bar, `LEVEL / PAN / TUNE` as rotary knobs (drag vertically · wheel = fine, Shift = ×10 · double-click = reset), `SMP | INS | MISC` tabs. **SMP** shows a waveform canvas of the pad (built-in synths draw their one-shot shape) plus `REPLACE / PLAY / MUTE`; **INS** has a green AHDSR line-graph with per-pad envelope knobs — audible live, in previews, and in the WAV export, while FL one-shot defaults stay transparent; **MISC** shows the pad's group and source with `GROUP… / UNGROUP`.
- **Sampler → FL layout** — top knob row `LEVEL · PAN · CUT · RES · PITCH` (LEVEL/PAN drive the patch, so channel pan now actually sounds), tabs rebuilt as `SMP | INS | MISC`. **SMP** keeps start/fades/root/loop and gains the sample-name row; **INS** keeps the DAHDSR (knobs + green graph) with the pitch/filter block; **MISC** holds `BEND RANGE` and `CUT ITSELF`.
- **Pad groups (FL channel groups)** — `Shift+RMB` on a pad quick-groups it (creates `DRUMS` or the first existing group; inside a filtered view it toggles membership); `Shift+click` multi-selects pads; `Alt+G` opens FL's *Group selected channels* name popup — it auto-selects the current pad and works even while the typing keyboard is armed; `PgUp / PgDn` cycle groups instead of layers while the rack or drum machine is focused; the chip bar above the pads filters the grid (`ALL` ↔ groups). Groups, envelopes and the active group save with the project.
- **Separate By Channel** — right-click a playlist clip: `SEPARATE BY CHANNEL` (shown for drum clips) splits it into one clip per pad — the first pad keeps the original clip (retitled to the channel name), the rest are placed on free tracks below. Pad clips play, preview and export only their own channel. The same menu carries `MUTE` / `DELETE`, replacing the old instant right-click delete.

## Lag finder (`js/11-lag-finder.js`)

Three probes watch the main thread — rAF frame times (frozen frames + rolling FPS), `PerformanceObserver` long tasks, and timer drift (event-loop stalls from queued callbacks, request overflows, import/decode pumps). After a 4 s boot warm-up, a sustained hiccup pops a slightly-blurred sticker in the **bottom-left corner** (over the DAW, mixer, 3x OSC, every view) naming the cause, e.g. `Found: frame drop 412ms`. It auto-hides after 14 s, re-arms after a 20 s cooldown, and dismisses on click. Common fixes: close extra browser tabs, pause playback during WAV export or a big folder import, avoid scrubbing while waveforms decode. Force it from the console with `__lagFinder.show('test')`.

## Shortcuts

`SPACE` play · `SHIFT+SPACE` stop · `TAB` synth · `S` slide · `G` ghost · `ALT+G` group pads · `SHIFT+RMB` quick-group · `ALT+R` randomize · `ALT+Z/U` rack zip · `ALT+L` locate · `CTRL+B` duplicate · `C` cycle colour · `F` fit · `F5–F9` views (`F8` = browser) · `CTRL+R` export · `?` help. Full list in-app (`?`).


## Issues (OOC NOTE)

`SPACE = PLAY` issue will cause your projectt to stop playing the audio chip, but your tab will look like its playing still, beware, issue still not resolves

## Current site and earlier data

The site root opens this updated studio. It starts with a fresh browser-storage namespace; previous stable and preview data are not deleted. Use Help → Open previous version to return to the earlier stable app, or Help → Open earlier preview data to access the old preview namespace. Export or copy Song Data before switching. File → Paste Song Data and JSON load remain available in the current studio.

The imported synth test now uses an expanded browser-port editor with Voice, Effects, Matrix, Advanced and wavetable tools. It is still separate from songs and WAV export, limited to eight voices, and loads only on request. It uses two WebAssembly engine instances, so memory use is substantially higher than the earlier small test; broad parity, accessibility and device performance have not been comprehensively verified.
