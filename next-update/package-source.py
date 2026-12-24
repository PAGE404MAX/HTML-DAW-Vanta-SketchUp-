#!/usr/bin/env python3
"""Package the GPL preview's source for the exact distributed build.

Run after any source change and before publishing. The generated engine is
omitted: its preferred C++ sources and rebuild script are included instead.
"""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import os
import stat

root = Path(__file__).resolve().parent
output = root / 'preview-source.zip'
temporary = root / '.preview-source.zip.tmp'
compiled = root / 'third-party/imported-synth/web/engine.mjs'
try:
    with ZipFile(temporary, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for path in sorted(root.rglob('*')):
            relative = path.relative_to(root)
            if any(part in ('build', 'node_modules', '__pycache__', '.git') for part in relative.parts):
                continue
            if path.is_symlink():
                raise RuntimeError(f'Symlinks require review: {path}')
            if not path.is_file() or path in (output, temporary, compiled) or path.name.endswith('.tsbuildinfo'):
                continue
            info = ZipInfo('next-update/' + relative.as_posix(), date_time=(2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            mode = 0o755 if os.access(path, os.X_OK) else 0o644
            info.external_attr = (stat.S_IFREG | mode) << 16
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
        # The main site uses this small entry redirect to reach next-update/.
        entry = root.parent / 'index.html'
        info = ZipInfo('index.html', date_time=(2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = (stat.S_IFREG | 0o644) << 16
        archive.writestr(info, entry.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    temporary.replace(output)
    print(f'Wrote {output} ({output.stat().st_size} bytes)')
finally:
    temporary.unlink(missing_ok=True)
