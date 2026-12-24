EXPANDED EDITOR SOURCE AND BUILD

This is an adaptation of the GPLv3 web-wavetable-synth browser port at
b368d106b5298201a9144e9105929e0243285efc. It uses the engine whose sources
and rebuild instructions are in ../source/, based on Vital commit
636ca0ef517a4db087a6a08a6a8a5e704e21f836. See ../NOTICE.txt and LICENSE
for attribution, licenses and no-warranty terms. The port's GPL license and
original notices remain in this directory. Upstream's default open-source skin
and its tuning files and the browser port's own skins are included; no
upstream free-version preset pack or service connections are included.

Vanta changes dated 2026-12-12: use the neutral Vanta test name and show an import/license notice on direct visits; remove unused package scripts/dependencies and the manual, embed entry and
skin download/footer from the shipped app; use monospace text without bundled
fonts; resolve runtime files relative to this directory for GitHub Pages;
show and clamp an eight-voice maximum, including imported presets; limit non-finite/out-of-range output and apply output headroom; clean up the AudioContext and worker
on unload; clean up an engine if startup fails. The worklet and worker load
../engine.mjs, the same eight-voice build as the original lite test. The
surrounding Vanta Help dialog and lifecycle are in ../../../js/25-imported-synth.js
and ../../../index.html. The editor is standalone, not a DAW channel.

Rebuild UI: use Node.js 22 and npm, run npm ci --ignore-scripts, then npm run
build here. The resulting ../web/full directory is distributed. The lockfile
pins dependencies. React, React DOM, Scheduler and fflate licenses and their
npm-distributed code are in third-party/; build tooling can be obtained via npm
using the lockfile. The engine build requires Emscripten separately (see
../source/README.txt). Runtime memory is much higher than the compressed
transfer size: two engine instances run, plus the browser UI. This port does
not claim complete parity or a complete security, accessibility or legal audit.
