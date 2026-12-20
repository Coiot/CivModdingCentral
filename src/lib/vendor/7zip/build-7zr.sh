#!/bin/sh
# Single-threaded 7zr for in-memory 7z archives. Requires Emscripten 7.0.5 and GNU make.
set -eu
out=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
if [ -n "${SEVEN_ZIP_SOURCE:-}" ]; then
  cp "$SEVEN_ZIP_SOURCE" source.tar.xz
else
  curl -fsSL https://github.com/ip7z/7zip/releases/download/26.06/7z2606-src.tar.xz -o source.tar.xz
fi
printf '%s  source.tar.xz\n' a4e374c8f864f51df48c2cfd0e1413ec3b2ea030deae852d6a655402ebb61ac4 | shasum -a 256 -c -
tar xf source.tar.xz
chmod u+w CPP/Windows/System.cpp CPP/7zip/Bundles/Alone7z
# WebAssembly has no host sysinfo syscall. Tell 7-Zip that RAM detection is unavailable.
python3 - <<'PY'
from pathlib import Path
p = Path('CPP/Windows/System.cpp')
s = p.read_text().replace('#include <sys/sysinfo.h>', '')
start = s.index('  struct sysinfo info;')
end = s.index('\n  /*', start)
p.write_text(s[:start] + '  return false;\n' + s[end:])

PY
cd CPP/7zip/Bundles/Alone7z
emmake make -j4 -f makefile.gcc PROG=7zr.mjs ST_MODE=1 CC=emcc CXX=em++ \
  CFLAGS_WARN_WALL= LFLAGS_STRIP= LFLAGS_NOEXECSTACK= CXXFLAGS_EXTRA=-fexceptions \
  LDFLAGS="-O2 -fexceptions -sEXPORTED_RUNTIME_METHODS=FS,callMain -sALLOW_MEMORY_GROWTH=1 -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=SevenZip -sENVIRONMENT=worker,node -sSTACK_SIZE=1048576"
cp _o/7zr.mjs _o/7zr.wasm "$out/"
