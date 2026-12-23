# Desktop workspace audit

Pre-change inspection: 1440×900 and 1920×1080, static server under `/vanta/`, all registered windows opened and maximized; Browser and Sampler also opened. No JavaScript errors or HTTP failures observed during this inspection. A visual inspection is not proof of all interactions or accessibility.

- **Toolbar / transport:** two rows, menus, transport, position, pattern and view buttons exist. **Needs work:** master/swing knobs and requested verification of every shortcut.
- **Browser:** left dock, search, KIT/SAMPLES/PRESETS/MIDI and `.zip` button exist. **Needs verification/work:** requested tab taxonomy and zip/preview/drop scenarios. Do not replace the importer.
- **Channel Rack:** 16-step rows, volume/pan/swing dials and scroll exist. **Needs work:** existing dials lack consistent fine/reset/wheel/bipolar behavior; 32/64-step requirements and quick controls not established.
- **Piano Roll:** tools, snap, slide, ghost, ruler, note grid and control lane exist. Existing gutter and alignment regressions pass. **Needs verification:** every requested workflow; no rewrite justified by this audit.
- **Playlist:** picker, tools, snap, stretch, headers and Behind Clips modes exist; audio and pattern regression tests pass. **Needs verification:** automation stretching, all seven modes, timeline DPR and requested glass appearance.
- **Mixer:** faders/meters, buttons and maximized dock exist and have browser tests. **Needs work:** pan is a slider, missing stereo/send knobs; keep faders and audio graph intact.
- **Track/EQ/Inserts:** selected-track effect rack, master EQ response curve and live post-EQ master spectrum exist. **Needs work:** per-band knobs and any per-track EQ (current EQ is explicitly master-only); do not imply otherwise.
- **Vanta Synth:** 3 oscillator sections, waveform choices, presets, osc dials and sound/advanced views exist. **Needs work:** visible 3x OSC labels, inconsistent dial interaction and filter/envelope sliders; requested preset tabs/layout not established.
- **Sampler:** top rotary row, envelope knobs, sample/ins/misc tabs exist. **Needs work:** other trim/fade sliders and existing dial semantics; sample fallback needs independent verification.
- **6-unit FX rack:** six functional units with grouped controls. **Needs work:** parameters are horizontal sliders rather than knobs.
- **Window system:** titlebar controls, drag/resize/snap, persistence and reset exist with regression coverage. **Needs verification:** all combinations at both desktop sizes; avoid replacing it.
- **Song Data:** string export/import and asset embedding exist. **Needs verification/work:** dedicated modal and fallback for all missing external samples; do not claim unverified fallback.
- **Themes / audio:** existing theme tokens, Web Audio and offline export are in use. Preserve them and run the existing regression tests.

Reference for controls being edited: Image-Line's Channel Rack manual (pan/volume next to channel) and Mixer manual (pan and stereo controls above/around the track fader, effect slots at right). These inform placement; Vanta retains its own theme and assets.

## Work completed in this pass

A single theme-token SVG dial now drives the existing inputs for oscillator and synth filter/envelope/voice/modulation controls, the six-unit FX rack, Channel Rack volume/pan/swing, mixer pan, and sampler/drum inspector dials (including sampler start, fades and loop controls). It supports drag, Shift fine adjustment, wheel, reset and live hints. The underlying range inputs and existing parameter/audio paths remain in place. The visible instrument name was changed to Vanta Synth. The FX rack's parameter sync was corrected so a drag is not interrupted by a rack rebuild. Channel volume now displays zero correctly after a rack redraw.

The `tests/shared-knob.test.js` browser test exercises real pointer/keyboard operations, selected exact resets, all ten theme selections and subpath loading at both requested desktop sizes. The complete existing browser suite was run from a `/vanta/` subpath. This is not a certification of WCAG contrast, all panel bounds, all default values or every checklist item.

## Remaining / not verified

- Mixer stereo separation, real send amounts and EQ frequency/gain/Q knobs; current EQ remains a **master** EQ, not per-insert EQ.
- Channel Rack 32/64-step modes and quick filter/pitch controls; independent synth channel pan behavior for new notes needs investigation before claiming it works.
- Requested 3-row oscillator arrangement and non-wrapping preset tabs; not all sampler trim/end controls exist.
- Browser tab taxonomy and end-to-end ZIP import, search, preview and drag/drop were not verified in this pass.
- Dedicated Song Data modal and complete missing-sample fallback are not established; existing string/clipboard flow remains.
- All seven Behind Clips modes, automation clip stretching, sample fallback, complete contrast/accessibility and zero-clipping claims require additional targeted testing.

Layout reference: [Image-Line Channel Rack](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/channelrack.htm) and [Image-Line Mixer](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/mixer.htm). Vanta uses its own styling and existing processing semantics.

## Mixer plugin editor preview

The opt-in preview has independent, movable, theme-aware in-app windows for mixer effects. Multiple slots can stay open across track selection; replacement, slot reordering, or project loading closes affected editors rather than leaving stale bindings. Chorus, Phaser and Compressor now have real controls and effect-specific illustrations; Delay has functional feedback. The insert Parametric EQ remains a single band with frequency, width and gain controls and an insert-specific response graph. Master-slot effects now process the master output in both live audio and WAV export; old projects containing previously ineffective master effects can therefore sound different in the preview.

Vanta Gross now offers a 16-step time-delay envelope and separate volume envelope, with pass, gate, stutter, reverse-slice and half-speed presets. It is Gross Beat-inspired, not a complete clone. Laggify is hidden from new selections; legacy Gross and Laggify projects retain their previous processing until the user explicitly upgrades a slot, since upgrade can alter sound and legacy automation. Not every new plugin parameter supports automation. The rest of the desktop-audit gaps above remain open.

## Audio, drums and piano-roll feedback pass

The preview now analyzes both stereo channels for full-height audio waveforms, reuses decoded clip assets, yields during long waveform analysis, and defers periodic autosave while playing to avoid large JSON serialization during playback. The true cause of lag on any particular device is not established; test on the affected device. Project JSON embeds new drum imports; batch import is undoable, older projects without sample data retain a synth fallback, and WAV export awaits sample decoding. Drum patterns preserve timing, duration, velocity and pan through pattern round-trips. The drum machine remains ten pads and a fixed 32-step pattern, not a complete FL Studio implementation.

Piano Roll has a click-to-slice tool and snap-aligned Chop. Beat-zero auto-created slide hosts now work and extend during the initial draw. Audio clip slicing and the sample Slicer have existing targeted tests; Playlist **pattern** clip slicing is still bar-based and may restart pattern content after a split. Further user-specific testing and fixes are needed there.
