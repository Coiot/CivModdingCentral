"""Build the catalog sprites from the 64px in-game religion portraits."""
import math
import os
import runpy
from pathlib import Path

DDS = runpy.run_path(str(Path(__file__).with_name('extract-ui-preview-assets.py')))
SIZE = 64


def stock_atlas():
    root = Path(os.environ.get('CIV5_ASSETS', DDS['DEFAULT_ASSETS']))
    # The BNW UI archive contains the stock Expansion religion atlas and block index.
    archive = root / 'Resource/DX9/Expansion2UITextures.fpk'
    name = 'religioussymbolswhite64_expansion'
    entries = dict(DDS['fpk_entries'](root, archive, 'Expansion2'))
    return DDS['expand_palette'](entries[name + '.dds'].read(), entries[name + '-index.dds'].read())


def write_sheet(folder, religions, atlases, output):
    if not religions:
        return {}
    columns = min(16, math.ceil(math.sqrt(len(religions))))
    rows = math.ceil(len(religions) / columns)
    width = columns * SIZE
    rgba = bytearray(b'\xff\xff\xff\x00' * width * rows * SIZE)
    paths = {p.name.lower(): p for p in folder.rglob('*') if p.suffix.lower() == '.dds'}
    cache = {}
    for i, religion in enumerate(religions):
        atlas = religion['iconAtlas']
        if atlas not in cache:
            if atlas == 'RELIGION_ATLAS_WHITE':
                image = stock_atlas()
                per_row = 5
            else:
                entry = next(f for f in atlases[atlas] if f['size'] == SIZE)
                image = DDS['decode_dds'](paths[entry['filename'].lower()].read_bytes())
                per_row = entry['iconsPerRow']
            cache[atlas] = (*image[:3], per_row)
        src_width, src_height, source, per_row = cache[atlas]
        y, x = divmod(religion['portraitIndex'], per_row)
        if (x + 1) * SIZE > src_width or (y + 1) * SIZE > src_height:
            raise ValueError(f"Portrait outside {atlas}: {religion['type']}")
        alpha = bytearray()
        for line in range(SIZE):
            start = ((y * SIZE + line) * src_width + x * SIZE) * 4
            alpha.extend(source[start + 3:start + SIZE * 4:4])
        if min(alpha) == max(alpha):
            raise ValueError(f"Missing alpha silhouette for {religion['type']} in {atlas}")
        for line in range(SIZE):
            dest = ((i // columns * SIZE + line) * width + i % columns * SIZE) * 4
            rgba[dest + 3:dest + SIZE * 4:4] = alpha[line * SIZE:(line + 1) * SIZE]
        religion['alphaIndex'] = i
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(DDS['png'](width, rows * SIZE, rgba))
    return dict(columns=columns, rows=rows)
