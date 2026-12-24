#!/usr/bin/env bash
# Modified 2026-12-12 from web-wavetable-synth's build.sh. Build the eight-voice engine
# with Emscripten 6.0.9: ./build.sh [wasm]
set -euo pipefail
cd "$(dirname "$0")"
if [ "${1:-wasm}" != wasm ]; then echo 'Only the wasm build is supported' >&2; exit 1; fi
command -v em++ >/dev/null || { echo 'Emscripten em++ is required' >&2; exit 1; }
# Rebuild all objects so changes to included headers are reflected.
rm -rf build/wasm
mkdir -p build/wasm ../web
S=vital-src/src
# synth_engine MUST precede effects_engine: both contain sound_engine.cpp/h.
INC="-include line_generator.h -include operators.h -Ishim -I$S/synthesis/synth_engine -I$S/interface/look_and_feel -Ivital-src/third_party $(find "$S/synthesis" "$S/common" -type d | sed 's/^/-I/' | tr '\n' ' ')"
SRCS="$S/unity_build/synthesis.cpp $S/common/synth_parameters.cpp $S/common/synth_types.cpp $S/common/line_generator.cpp $(ls "$S"/common/wavetable/*.cpp | tr '\n' ' ') glue/web_synth.cpp glue/tuning_port.cpp glue/table_port.cpp"
FLAGS="-std=c++17 -w -O3 -DNDEBUG -DHEADLESS=1 -msse2 -msimd128 -fwasm-exceptions"
OBJS=""
for f in $SRCS; do
  o=build/wasm/$(basename "$f" .cpp).o
  OBJS="$OBJS $o"
  # Deliberate word splitting: FLAGS and INC are compiler arguments.
  # shellcheck disable=SC2086
  em++ $FLAGS $INC -c "$f" -o "$o"
done
# shellcheck disable=SC2086
em++ $FLAGS $OBJS -o ../web/engine.mjs \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web,worker,node,shell -sSINGLE_FILE=1 -sALLOW_MEMORY_GROWTH=1 -sGROWABLE_ARRAYBUFFERS=0 -sMAXIMUM_MEMORY=256MB \
  -sINITIAL_MEMORY=64MB -sSTACK_SIZE=1MB -sEXPORTED_RUNTIME_METHODS=ccall,cwrap,UTF8ToString,stringToNewUTF8,HEAPF32,HEAPU32 \
  -sEXPORTED_FUNCTIONS=_malloc,_free -sFILESYSTEM=0
echo 'Built ../web/engine.mjs'
