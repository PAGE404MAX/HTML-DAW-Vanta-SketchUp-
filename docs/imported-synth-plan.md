# Plan: an imported wavetable synthesizer in the preview

**Status: planning only.** No upstream code, assets, or license has been added to this project. There is no import button or pop-up yet. Do not implement or distribute the integration until the rights and licensing decisions below have been resolved.

## Goal and scope

Explore a Vanta-branded instrument based on the open-source [Vital synthesizer](https://github.com/mtytel/vital), initially behind **Help → Preview Next Update**. Keep the stable app unchanged. The instrument's user-facing name and marketing must not use upstream's restricted names. Required attribution and legal notices, however, must remain intact; the user's requested import pop-up is one place to make those notices visible, not a substitute for them.

This plan uses “import” to mean adding the adapted instrument as a channel in Vanta, not uploading and executing arbitrary native plugins. Native VST/AU plugins cannot simply run in a browser. If an actual user-supplied-file import is desired instead, its supported formats and security model need a separate design.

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

## Decisions and legal gates before implementation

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
5. **Verification and review:** Test dialog focus, links, cancel/add and loading failures; project save/reload; polyphony, slide/automation as supported; live/offline audio; assets and network isolation; license/source availability; preview storage and stable-site isolation. Document compatibility, known gaps, exact upstream revision and reproducible builds. Obtain licensing and project-owner approval before any public distribution or promotion.

## Feasibility update: personal-use prototype

The project owner requested a lightweight personal-use browser version. That authorizes exploring a local preview, not publication of a GPL-integrated distribution. Do not push/deploy the imported code or change the project license without a separate distribution decision. Personal use does not eliminate the need to retain the upstream notices in the code.

A possible head start is the separate [web-wavetable-synth port](https://github.com/danielrdehaan/web-wavetable-synth/tree/b368d106b5298201a9144e9105929e0243285efc), inspected at commit `b368d106b5298201a9144e9105929e0243285efc`. Its README describes a GPLv3 Vital-engine port using WebAssembly, an AudioWorklet and a worker, with its own shim and glue. Its `web/engine.mjs` is generated rather than checked in; its `build.sh` requires Emscripten. The current sandbox has GCC but no Emscripten, Clang or CMake. No code has been copied from this port, and its correctness, dependencies, exact licensing and asset provenance have not been independently verified.

The port's build script specifies 192 MiB initial WebAssembly memory, and its client starts both a worklet engine and a separate table worker engine. Its README reports about 330 KB compressed for the generated engine, but download size is not the same as runtime memory or CPU load. Treat those numbers as upstream claims/configuration, not measurements of Vanta. Before choosing this route, build it and measure startup, audio CPU, memory and multiple instances; investigate smaller memory settings, lazy loading and worker reuse without sacrificing audio reliability. Do not bundle any presets merely because another project includes them.

The available `emsdk` npm wrapper reports that its postinstall downloads the compiler toolchain from Google Cloud Storage, which is outside this sandbox's allowed outbound hosts. An alternative trusted toolchain source or an environment with Emscripten is needed; no installation was attempted. The next engineering step is a local-only toolchain and a minimal tested audio prototype, followed by the requested notice and separate Help test button, with Vanta channel integration if supported. The Help button currently opens a status dialog; neither the imported synth nor its import notice is implemented yet.

## References

- [Upstream repository and README](https://github.com/mtytel/vital) — licensing, naming, services and preset restrictions.
- [Upstream GPL license](https://github.com/mtytel/vital/blob/636ca0ef517a4db087a6a08a6a8a5e704e21f836/LICENSE).
- [Example upstream source header](https://github.com/mtytel/vital/blob/636ca0ef517a4db087a6a08a6a8a5e704e21f836/src/synthesis/framework/synth_module.cpp) — original copyright and GPL notice that must not be erased if that file is included.
