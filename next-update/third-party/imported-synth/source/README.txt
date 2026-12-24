IMPORTED SYNTH ENGINE — SOURCE AND REBUILD

This directory contains the synthesis source and the browser port glue and shim used to build ../web/engine.mjs. The Vanta test integration is in ../../../js/25-imported-synth.js, ../../../index.html, ../../../css/app.css and ../web/lite-worklet.js. The complete preview source is available in ../../../preview-source.zip.

The original Vital revision is 636ca0ef517a4db087a6a08a6a8a5e704e21f836. The glue and shim are from web-wavetable-synth b368d106b5298201a9144e9105929e0243285efc. See ../NOTICE.txt and the original source headers for attribution, license terms and warranty disclaimers. The GPL license is in ../LICENSE and vital-src/LICENSE.

Modifications in this test:
- vital-src/src/common/synth_constants.h: kMaxPolyphony changed from 33 to 9 and kMaxActivePolyphony from 32 to 8, limiting this build to eight active voices.
- build.sh: prioritize the synth_engine directory when resolving duplicate sound_engine names; build sequentially for lower build memory; generate a single-file browser engine with 64 MiB initial memory and allow growth to a 256 MiB cap; write to ../web/engine.mjs; support only the browser build. Runtime memory can exceed the initial memory.
- The separate Vanta test now uses the browser port’s expanded editor and two engine instances: an AudioWorklet for audio and a Worker for wavetable/sample processing. It remains capped at eight active voices and is not a DAW channel; project playback and WAV export do not include it. See ../ui-source/README.txt.

To rebuild: install and activate Emscripten 6.0.9, then run ./build.sh wasm in this directory. This requires bash, Python 3, Node.js and a compatible Emscripten SDK (including clang/LLVM and Binaryen). The script deletes this directory's build/wasm before rebuilding and writes ../web/engine.mjs. The supplied binary was built with a locally assembled experimental Emscripten 6.0.9 toolchain using mixed LLVM tool versions; a standard SDK build has not been verified bit-identical. See ../NOTICE.txt for runtime sources and licenses. Do not redistribute upstream's free-version presets or connect a custom build to upstream's listed services.
