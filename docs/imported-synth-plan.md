# Plan: an imported wavetable synthesizer in the preview

**Status: preview release preparation.** The preview Help menu opens an attribution notice and a separate eight-voice sound test using a modified upstream engine. Source and notices are under `next-update/third-party/imported-synth/`. It is not a DAW channel. The owner reported that Vanta was made for them without knowingly copied code, and authorized GPLv3 for affected code they have rights to license. A source archive and notices are being prepared for the public preview; this engineering review is not a legal opinion.

## Goal and scope

Explore a Vanta-branded instrument based on the open-source [Vital synthesizer](https://github.com/mtytel/vital), initially behind **Help → Preview Next Update**. Keep the stable app unchanged. The instrument's user-facing name and marketing must not use upstream's restricted names. Required attribution and legal notices, however, must remain intact; the user's requested import pop-up is one place to make those notices visible, not a substitute for them.

The current prototype is a standalone test panel, not yet a channel in Vanta. It does not upload or execute arbitrary native plugins. Native VST/AU plugins cannot simply run in a browser. DAW-channel integration or user-supplied-file import would need further design and testing.

## Import pop-up

When the lightweight import is ready, expose it as a separate **Help → Test imported synth (lite)** button in the preview, rather than adding it through **+ ADD CHANNEL**. The user selected this neutral label in place of the upstream-branded wording. Show the requested modal before the test/import starts. Draft copy, subject to review against the exact code and licenses actually included:

> **THIS IS AN IMPORT**
>
> This instrument includes an adaptation of the open-source Vital synthesizer. Vital includes code copyrighted by Matt Tytel and other contributors; see Third-party notices for the complete applicable notices.
>
> The included upstream code is available under the GNU General Public License, version 3 or later where stated in its source files. It is provided without warranty. See the license, notices and corresponding source for details.
>
> **[View license] [Third-party notices] [Corresponding source]**
>
> **[Cancel] [Add instrument]**

The upstream author's surname is **Tytel**; `mtytel` is the repository account name. Verify the final attribution against the exact included files and do not invent a copyright statement for contributors. Use the upstream names only for factual attribution and notices, not as the instrument or distribution name or as an endorsement.

Implementation requirements for this dialog:

- Show it for every explicit add/import attempt. **Cancel**, Escape, and close must leave the project unchanged; **Add instrument** continues only after dependencies are ready. Explain any loading or failure state without creating a silent broken channel.
- Use an accessible, keyboard-operable modal with a labelled heading, focus moved inside and returned to the invoking control, and a visible close/cancel action. Match the existing Vanta themes. Do not treat a click as a separate license agreement or add restrictions to GPL rights.
- Provide working links to the exact included license text, complete third-party notices, and corresponding source for the distributed build. Keep these accessible after the dialog, for example in the instrument's About panel or Help. A pop-up alone does not satisfy the license obligations.
- Project reload must handle a missing or unavailable engine safely, preserve its data, and offer a clear recovery path. Do not show a fresh import confirmation on every automatic reload unless the eventual UX explicitly requires it.

## Decisions and legal considerations

1. **Rights and licensing:** Confirm that the project owner has the rights to distribute all affected Vanta code under the terms required by the chosen integration. No repository-level license was found during planning. A combined distribution incorporating GPL code will generally need GPL-compatible licensing for the covered work as a whole; exact scope depends on the architecture and merits legal review. The alternative offered by upstream is a separate non-GPL license. Do not change this repository's license without the owner's explicit authorization.
2. **Pin and inventory upstream:** Select and record a precise upstream commit and audit every included source file and dependency. The upstream `main` commit inspected while planning was `636ca0ef517a4db087a6a08a6a8a5e704e21f836`; this is a reference point, not approval to import it. Preserve applicable copyright, license and warranty notices and mark changes as required. Check individual files and dependencies rather than assuming one license covers everything.
3. **Assets and services:** Do not redistribute upstream free-version presets. Audit wavetables, samples, fonts, graphics and other assets individually, and use only assets with confirmed redistribution rights or original replacements. Remove or disable upstream account, update, analytics and service connections; the upstream README prohibits custom builds from connecting to its listed services. Review all other dependencies and restrictions too.
4. **Distribution package:** Include the full applicable license texts and attribution, identify modifications, and provide the complete corresponding source and build/install instructions for the actual distributed version, including relevant modifications and scripts, in a GPL-compliant manner. Review the selected distribution method and any additional obligations before publishing, including browser-delivered binaries. A link to upstream alone is not a substitute for the corresponding source of the modified build.
5. **Branding:** Choose a distinct Vanta instrument name, with no upstream restricted names in the distribution name or marketing. Retain required original names in source and legal notices. The pop-up's factual attribution is not a product name or marketing claim; have final wording reviewed if necessary.

This is an engineering plan, not a legal opinion or a guarantee of compliance.

## Technical feasibility and stages

The upstream synthesizer is C++/JUCE; Vanta is currently a build-free, zero-dependency HTML/CSS/JavaScript and Web Audio app. This is not a drop-in JavaScript import. A WebAssembly port and AudioWorklet are candidates, not proven solutions. Generated binaries and a build toolchain would be a change to the project's current build-free/zero-dependency convention and require explicit approval. Even if the distributed website uses prebuilt files, maintaining them still requires a documented build environment.

1. **Feasibility spike, after approval:** Identify the smallest synth/DSP subset and its dependencies. Investigate whether it can be compiled for WebAssembly without the native JUCE interface, and document required tools, licenses, memory needs, initialization, and any browser/hosting constraints. Do not ship the spike until the licensing gates are met.
2. **Audio prototype:** Integrate the engine with an AudioWorklet if practical. Keep allocations, blocking operations and compilation off the real-time audio path; establish voice, note-off, parameter and sample-rate handling. Benchmark representative desktop browsers, CPU load, latency and multiple instances. Report limitations rather than promising full upstream feature parity.
3. **Vanta integration:** Add a distinct channel type and theme-aware editor in `next-update/`, connecting existing note scheduling, channel controls and automation as supported. Define a versioned project schema; round-trip all parameters and handle older projects, missing assets and unavailable engines. Use original/appropriately licensed defaults, not upstream's restricted presets. Keep all paths relative for GitHub Pages subpaths.
4. **Export and lifecycle:** Verify live playback and offline WAV rendering produce consistent results. Test AudioWorklet support in `OfflineAudioContext` across supported browsers; design a tested fallback or clearly block export for the instrument if unavailable. Handle audio-context suspension, voice cleanup, project unload and errors.
5. **Verification and review:** Test dialog focus, links, cancel/add and loading failures; project save/reload; polyphony, slide/automation as supported; live/offline audio; assets and network isolation; license/source availability; preview storage and stable-site isolation. Document compatibility, known gaps, exact upstream revision and reproducible builds. Continue review of licensing and provenance; do not promote the preview to the stable site without the owner’s permission.

## Feasibility update: personal-use prototype

The project owner requested a lightweight browser version and subsequently asked for publication. They reported that the Vanta code was made by or for them without knowingly copied code, and authorized GPLv3 licensing for affected code they have rights to license. The preview now carries its own GPLv3 license; the stable site remains unchanged. Preserve upstream notices and provide the actual preview source with the distribution.

The local prototype uses the separate [web-wavetable-synth port](https://github.com/danielrdehaan/web-wavetable-synth/tree/b368d106b5298201a9144e9105929e0243285efc), at commit `b368d106b5298201a9144e9105929e0243285efc`, and its pinned upstream source. Its original build's include ordering can select the wrong `sound_engine.cpp` on this system; the local build explicitly prioritizes `synth_engine`. An Emscripten 6.0.9 toolchain was assembled locally from npm-accessible tool packages and official source; it is a development tool, not a website dependency. See `next-update/third-party/imported-synth/NOTICE.txt` and `source/README.txt` for included sources, modifications, attribution and build instructions. The review so far is scoped to the prototype, not a full security or legal audit.

The original port configures 192 MiB initial WebAssembly memory and starts both a worklet engine and a table worker engine. This prototype uses one lazily loaded engine, limits polyphony to eight, and starts at 64 MiB with memory growth enabled. One Node measurement after initialization used approximately 92 MiB of WebAssembly memory; browser and multi-instance performance remain to be measured. No upstream free-version preset pack is bundled.

The local Help test now produces audio in Chromium and has a deliberately limited set of controls. It runs separately from project playback and export. Further work requires broader browser/audio and licensing review; DAW-channel integration, preset editing, persistence, and public distribution are not complete.

## References

- [Upstream repository and README](https://github.com/mtytel/vital) — licensing, naming, services and preset restrictions.
- [Upstream GPL license](https://github.com/mtytel/vital/blob/636ca0ef517a4db087a6a08a6a8a5e704e21f836/LICENSE).
- [Example upstream source header](https://github.com/mtytel/vital/blob/636ca0ef517a4db087a6a08a6a8a5e704e21f836/src/synthesis/framework/synth_module.cpp) — original copyright and GPL notice that must not be erased if that file is included.
