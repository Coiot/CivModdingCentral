#!/usr/bin/env python3
"""Extract installed stock BNW UI resources. Python 3 standard library only.

The install and Rebuilt checkout are read-only inputs. See the generated
static/ui-preview/manifest.json and README.txt for the browser contract.
"""

import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
import xml.etree.ElementTree as ET
import zlib


DEFAULT_ASSETS = Path.home() / "Library/Application Support/Steam/steamapps/common/Sid Meier's Civilization V/Civilization V.app/Contents/Assets"
DEFAULT_REBUILT = Path(__file__).resolve().parents[2] / 'Civ5Decomp'
OUTPUT = Path(__file__).resolve().parents[1] / 'static/ui-preview'
SCREENS = ('SelectCivilization', 'GameSetupScreen', 'LoadScreen',
           'CityBannerManager', 'UnitFlagManager', 'UnitPanel', 'LeaderHeadRoot')
# Small-UI state switches use assets outside the primary screen XML closure.
SCREEN_TEXTURES = {'UnitPanel': ('citizenframe128.dds',)}
# Extra textures referenced directly by the UI helper's BNW popup and HUD
# previews. Keep the explicit closure small (especially for the tech tree).
REFERENCE_TEXTURES = (Path(__file__).parent / "ui-preview-textures.txt").read_text().split()
STOCK_DLC = {'expansion', 'expansion2', 'shared', 'dlc_deluxe',
             *('dlc_%02d' % n for n in range(1, 8))}
REFERENCES = (
    'docs/formats/dds-textures.md', 'docs/formats/fpk-archives.md',
    'docs/formats/ggxml-fonts.md', 'src/ui/system/scaled_fonts.cpp',
    'src/engine/composition/startup/filesystem.cpp',
)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def key(name):
    return name.replace('\\', '/').rsplit('/', 1)[-1].lower()


def u32(data, offset):
    return struct.unpack_from('<I', data, offset)[0]


def xml(data):
    return ET.fromstring(data)


def leader_fallback(data):
    scene = xml(data)
    fallback = scene.get('FallbackImage', '')
    if scene.tag != 'LeaderScene' or not fallback.lower().endswith('.dds'):
        raise ValueError('Leader scene has no DDS fallback image')
    return key(fallback)


def lua_without_comments(text):
    tokens = re.compile(r'--\[(=*)\[.*?\]\1\]|--[^\n]*|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', re.S)
    return tokens.sub(lambda m: '\n' * m[0].count('\n') if m[0].startswith('--') else m[0], text)


class Source:
    def __init__(self, root, path, layer, entry=None, offset=0, size=None):
        self.root, self.path, self.layer = root, path, layer
        self.entry, self.offset = entry, offset
        self.size = path.stat().st_size if size is None else size

    def read(self):
        with self.path.open('rb') as stream:
            stream.seek(self.offset)
            data = stream.read(self.size)
        if len(data) != self.size:
            raise ValueError('Truncated source: %s' % self.path)
        return data

    def describe(self):
        result = dict(kind='fpk' if self.entry else 'loose',
                      path=self.path.relative_to(self.root).as_posix(),
                      layer=self.layer, size=self.size, sha256=sha(self.read()))
        if self.entry:
            result.update(entry=self.entry, offset=self.offset)
        return result


def fpk_entries(root, path, layer):
    # Format 6 has an unaligned header and name-relative alignment.
    with path.open('rb') as stream:
        header = stream.read(14)
        if len(header) != 14 or header[:10] != struct.pack('<I4sBB', 6, b'FPK_', 0, 0):
            raise ValueError('Unsupported FPK header: %s' % path)
        count = u32(header, 10)
        if count > 100000:
            raise ValueError('Invalid FPK entry count')
        extent = path.stat().st_size
        for _ in range(count):
            length_data = stream.read(4)
            if len(length_data) != 4:
                raise ValueError('Truncated FPK directory')
            length = u32(length_data, 0)
            if not 0 < length < 4096:
                raise ValueError('Invalid FPK name length')
            name = stream.read(length).decode('utf-8')
            stream.read((-length) % 4)
            record = stream.read(16)
            if len(record) != 16:
                raise ValueError('Truncated FPK record')
            size, offset = struct.unpack_from('<II', record, 8)
            if not offset or offset + size > extent:
                raise ValueError('FPK entry outside archive: %s' % name)
            yield key(name), Source(root, path, layer, name, offset, size)


class Catalog:
    def __init__(self, root, rebuilt):
        self.root, self.entries, self.history = root, {}, {}
        self.packages, self.archives = [], {}
        self.files = sorted((p for p in root.rglob('*') if p.is_file()),
                            key=lambda p: p.relative_to(root).as_posix().lower())
        self.paths = {p.relative_to(root).as_posix().lower(): p for p in self.files}
        startup = (rebuilt / REFERENCES[-1]).read_text()
        for array, folder in [('textureArchives', 'dx9'), ('commonArchives', 'common')]:
            match = re.search(array + r'\s*\{(.*?)\};', startup, re.S)
            if not match:
                raise ValueError('Cannot read Rebuilt base archive order: ' + array)
            for title in re.findall(r'"([^"]+)"', match[1]):
                self.mount('resource/%s/%s.fpk' % (folder, title.lower()), 'base', False)
        for path in self.files:
            relative = path.relative_to(root).as_posix().lower()
            if relative.startswith('assets/') and '/dlc/' not in relative and '/scenarios/' not in relative:
                self.add(key(path.name), Source(root, path, 'base'), replace=True)
        # Only official package roots; deliberately exclude mods, scenarios,
        # tablet skins and Resource/Overrides from the stock-preview profile.
        for path in self.files:
            relative = path.relative_to(root).parts
            if (path.suffix.lower() != '.civ5pkg' or len(relative) != 4
                    or relative[1].lower() != 'dlc' or relative[2].lower() not in STOCK_DLC):
                continue
            package = xml(path.read_bytes())
            layer = relative[2]
            self.packages.append(Source(root, path, layer).describe())
            for category in ('', 'Common/', 'Gameplay/'):
                for item in package.findall('./%sPaks/File' % category):
                    if not item.text:
                        continue
                    title = key(item.text)
                    if not title.endswith('.fpk'):
                        title += '.fpk'
                    candidate = next((p for p in ('resource/dx9/' + title, 'resource/common/' + title)
                                      if p in self.paths), None)
                    if candidate:
                        self.mount(candidate, layer, True)
                    else:
                        raise FileNotFoundError('Package archive missing: ' + title)
        # UI skins use Priority, not lexicographic DLC folder order. Shared is
        # supplementary; BNW wins overlapping loose XML, Lua and glyph files.
        ui_roots = [('assets/ui/', 'base')]
        for folder in sorted(STOCK_DLC - {'expansion', 'expansion2'}):
            ui_roots.append(('assets/dlc/%s/ui/' % folder, folder))
        ui_roots.extend([('assets/dlc/expansion/ui/', 'Expansion'),
                         ('assets/dlc/expansion2/ui/', 'Expansion2')])
        for prefix, layer in ui_roots:
            for relative, path in self.paths.items():
                if relative.startswith(prefix):
                    self.add(key(path.name), Source(root, path, layer), True)

    def add(self, name, source, replace):
        self.history.setdefault(name, []).append(source)
        if replace or name not in self.entries:
            self.entries[name] = source

    def mount(self, relative, layer, replace):
        path = self.paths.get(relative)
        if path is None:
            raise FileNotFoundError('Required archive missing: ' + relative)
        self.archives[relative] = path
        for name, source in fpk_entries(self.root, path, layer):
            self.add(name, source, replace)

    def get(self, name):
        return self.entries[key(name)]


def dds_header(data):
    if len(data) < 128 or data[:4] != b'DDS ' or u32(data, 76) != 32:
        raise ValueError('Invalid DDS header')
    width, height = u32(data, 16), u32(data, 12)
    if not (0 < width <= 16384 and 0 < height <= 16384) or width * height > 67108864:
        raise ValueError('Invalid DDS extent')
    if u32(data, 24) > 1 or u32(data, 112) & 0xFC00:
        raise ValueError('Volume/cube DDS is not a UI image')
    return dict(width=width, height=height, flags=u32(data, 80),
                fourcc=data[84:88], bits=u32(data, 88),
                masks=struct.unpack_from('<IIII', data, 92),
                type=data[116:127].split(b'\0')[0].decode('ascii')
                if data[32:36] == b'FTXT' else '')


def decode_dds(data):
    info = dds_header(data)
    width, height = info['width'], info['height']
    pixels = width * height
    raw = memoryview(data)[128:]
    result = bytearray(pixels * 4)
    fourcc, flags, bits = info['fourcc'], info['flags'], info['bits']
    if info['type'].startswith('FIC'):
        raise ValueError('FIC indirection is not a bitmap')
    if flags & 4:
        if fourcc not in (b'DXT1', b'DXT3', b'DXT5'):
            raise ValueError('Unsupported DDS FourCC: %r' % fourcc)
        block_bytes = 8 if fourcc == b'DXT1' else 16
        cols, rows = (width + 3) // 4, (height + 3) // 4
        if len(raw) < cols * rows * block_bytes:
            raise ValueError('Truncated DXT pixels')
        for by in range(rows):
            for bx in range(cols):
                start = (by * cols + bx) * block_bytes
                color = start + block_bytes - 8
                c0, c1, selectors = struct.unpack_from('<HHI', raw, color)
                def rgb565(c):
                    r, g, b = (c >> 11) & 31, (c >> 5) & 63, c & 31
                    return ((r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2))
                a, b = rgb565(c0), rgb565(c1)
                colors = [(*a, 255), (*b, 255)]
                if c0 > c1 or fourcc != b'DXT1':
                    colors += [(*( (2 * a[i] + b[i]) // 3 for i in range(3)), 255),
                               (*( (a[i] + 2 * b[i]) // 3 for i in range(3)), 255)]
                else:
                    colors += [(*( (a[i] + b[i]) // 2 for i in range(3)), 255), (0, 0, 0, 0)]
                alphas = None
                if fourcc == b'DXT3':
                    packed = int.from_bytes(raw[start:start + 8], 'little')
                    alphas = [((packed >> (4 * i)) & 15) * 17 for i in range(16)]
                elif fourcc == b'DXT5':
                    a0, a1 = raw[start], raw[start + 1]
                    table = [a0, a1]
                    if a0 > a1:
                        table += [((7 - i) * a0 + i * a1) // 7 for i in range(1, 7)]
                    else:
                        table += [((5 - i) * a0 + i * a1) // 5 for i in range(1, 5)] + [0, 255]
                    packed = int.from_bytes(raw[start + 2:start + 8], 'little')
                    alphas = [table[(packed >> (3 * i)) & 7] for i in range(16)]
                for i in range(16):
                    x, y = bx * 4 + i % 4, by * 4 + i // 4
                    if x >= width or y >= height:
                        continue
                    rgba = colors[(selectors >> (2 * i)) & 3]
                    if alphas is not None:
                        rgba = (*rgba[:3], alphas[i])
                    dst = (y * width + x) * 4
                    result[dst:dst + 4] = bytes(rgba)
    else:
        if bits not in (8, 16, 24, 32) or len(raw) < pixels * (bits // 8):
            raise ValueError('Unsupported or truncated uncompressed DDS')
        masks = info['masks']
        def channel(value, mask, default=0):
            if not mask:
                return default
            shift = (mask & -mask).bit_length() - 1
            return ((value & mask) >> shift) * 255 // (mask >> shift)
        stride = bits // 8
        for i in range(pixels):
            value = int.from_bytes(raw[i * stride:(i + 1) * stride], 'little')
            if flags & 2 and not flags & (0x40 | 0x20000):
                rgba = (255, 255, 255, value & 255)
            elif flags & 0x20000:
                # The engine reinterprets L16 as A8L8, not normalized L16.
                lum = value & 255
                rgba = (lum, lum, lum, value >> 8 if bits == 16 else 255)
            elif flags & 0x40:
                rgba = tuple(channel(value, m, 255 if c == 3 else 0)
                             for c, m in enumerate(masks))
            else:
                raise ValueError('Unsupported DDS pixel flags: %x' % flags)
            result[i * 4:i * 4 + 4] = bytes(rgba)
    return width, height, result, info


def expand_palette(data, index_data):
    width, height, strip, info = decode_dds(data)
    match = re.fullmatch(r'BC([0-9a-fA-F]{3})', info['type'])
    if not match:
        raise ValueError('Not a Firaxis block palette')
    edge = int(match[1], 16)
    index = dds_header(index_data)
    iw, ih = index['width'], index['height']
    stride = index['bits'] // 8
    if (not edge or width % edge or height % edge or index['bits'] not in (8, 16)
            or index['flags'] & 4 or len(index_data) < 128 + iw * ih * stride):
        raise ValueError('Invalid block palette/index layout')
    out_width, out_height = iw * edge, ih * edge
    if out_width * out_height > 67108864:
        raise ValueError('Palette exceeds image size limit')
    result = bytearray(out_width * out_height * 4)
    per_row, blocks = width // edge, (width // edge) * (height // edge)
    for cell, (block,) in enumerate(struct.iter_unpack('<B' if stride == 1 else '<H',
                                                      index_data[128:128 + iw * ih * stride])):
        if block >= blocks:
            raise ValueError('Palette block index out of bounds')
        sx, sy = (block % per_row) * edge, (block // per_row) * edge
        dx, dy = (cell % iw) * edge, (cell // iw) * edge
        for row in range(edge):
            src = ((sy + row) * width + sx) * 4
            dst = ((dy + row) * out_width + dx) * 4
            result[dst:dst + edge * 4] = strip[src:src + edge * 4]
    return out_width, out_height, result, info


def png(width, height, rgba):
    def chunk(tag, payload):
        return struct.pack('>I', len(payload)) + tag + payload + struct.pack('>I', zlib.crc32(tag + payload))
    scanlines = b''.join(b'\0' + rgba[y * width * 4:(y + 1) * width * 4] for y in range(height))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(scanlines, 9)) + chunk(b'IEND', b''))


def validate_png(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Invalid PNG signature')
    offset, compressed, dimensions = 8, bytearray(), None
    ended = False
    while offset < len(data):
        if offset + 12 > len(data):
            raise ValueError('Truncated PNG chunk')
        size = struct.unpack_from('>I', data, offset)[0]
        end = offset + 12 + size
        if end > len(data):
            raise ValueError('PNG chunk outside file')
        tag, payload = data[offset + 4:offset + 8], data[offset + 8:end - 4]
        if zlib.crc32(tag + payload) != struct.unpack_from('>I', data, end - 4)[0]:
            raise ValueError('PNG CRC mismatch')
        if tag == b'IHDR':
            width, height, depth, color, compression, filter_method, interlace = struct.unpack('>IIBBBBB', payload)
            if (depth, color, compression, filter_method, interlace) != (8, 6, 0, 0, 0):
                raise ValueError('Unexpected extracted PNG format')
            dimensions = width, height
        elif tag == b'IDAT':
            compressed.extend(payload)
        elif tag == b'IEND':
            ended = True
            if end != len(data):
                raise ValueError('Data after PNG IEND')
        offset = end
    if not ended or dimensions is None:
        raise ValueError('Incomplete PNG')
    width, height = dimensions
    raw = zlib.decompress(compressed)
    if len(raw) != (width * 4 + 1) * height:
        raise ValueError('PNG decoded length mismatch')
    return dimensions


def glyph_metrics(data, name):
    root = xml(data)
    textures, glyphs = root.find('textures'), root.find('glyphs')
    ascent, descent = int(glyphs.attrib['ascent']), int(glyphs.attrib['descent'])
    adjustment, spacing = int(glyphs.get('ascadj', '2')), int(glyphs.attrib['spacing'])
    result = dict(schemaVersion=1, name=name, pageWidth=int(textures.get('width')),
                  pageHeight=int(textures.get('height')), ascent=ascent, descent=descent,
                  ascentAdjustment=adjustment, effectiveAscent=ascent - adjustment,
                  lineHeight=ascent + descent, leading=int((ascent + descent) * 1.2),
                  spacing=spacing, fallbackCodepoint=32, pages=[], styles={}, glyphs={})
    for page in textures:
        result['pages'].append(dict(name=page.get('name', ''), texture=key(page.attrib['src'])))
    for style in root.findall('./styles/style'):
        result['styles'][style.get('name', '')] = [layer.get('tex', '') for layer in style.findall('./layers/layer')]
    for glyph in glyphs:
        values = {k: int(v) for k, v in glyph.attrib.items()}
        p = 0 if values['ch'] == 32 else spacing
        w, h = (0, 0) if values['ch'] == 32 else (values['width'], values['height'])
        values.update(advance=values['a'] + values['b'] + values['c'],
                      sourceRect=[values['u'] - p, values['v'] - p, w + 2 * p, h + 2 * p],
                      quad=[values['a'] - p, ascent - adjustment - values['originy'] - p,
                            w + 2 * p, h + 2 * p])
        result['glyphs'][str(values['ch'])] = values
    return result


class Extractor:
    def __init__(self, catalog):
        self.catalog = catalog
        self.manifest = dict(schemaVersion=1, profile='stock-bnw-high',
                             screens={}, textures={}, fonts={}, sources={}, missing=[],
                             styles={}, notes=[
                                 'Stock package allowlist; no mods, scenarios, tablet UI, Resource/Overrides or DX9_LOW.',
                                 'DDS level zero decoded to straight-alpha RGBA; A8 fonts use white RGB.',
                                 'Dynamic game/database-selected textures are not inferred unless explicitly listed.',
                             ])

    def write(self, relative, data):
        path = OUTPUT / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_bytes() != data:
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_bytes(data)
            temporary.replace(path)
        from urllib.parse import quote
        return dict(url='/ui-preview/' + quote(relative), outputPath='static/ui-preview/' + relative, sha256=sha(data))

    def write_json(self, relative, data):
        return self.write(relative, (json.dumps(data, indent=2, ensure_ascii=True) + '\n').encode())

    def missing(self, kind, name, reason):
        entry = dict(kind=kind, name=name, reason=str(reason))
        if entry not in self.manifest['missing']:
            self.manifest['missing'].append(entry)
        print('MISSING %s %s: %s' % (kind, name, reason), file=sys.stderr)

    def texture(self, name):
        name = key(name)
        if name in self.manifest['textures']:
            return self.manifest['textures'][name]
        try:
            source = self.catalog.get(name)
            data, dependencies = source.read(), []
            info = dds_header(data)
            if re.fullmatch(r'BC[0-9a-fA-F]{3}', info['type']):
                index = self.catalog.get(name[:-4] + '-index.dds')
                width, height, rgba, info = expand_palette(data, index.read())
                dependencies.append(index.describe())
            else:
                width, height, rgba, info = decode_dds(data)
            result = self.write('textures/' + name[:-4] + '.png', png(width, height, rgba))
            result.update(width=width, height=height, source=source.describe(), dependencies=dependencies,
                          format=info['fourcc'].decode('ascii') if info['flags'] & 4 else 'raw%d' % info['bits'],
                          firaxisType=info['type'], alphaMode='straight')
            self.manifest['textures'][name] = result
            return result
        except (KeyError, ValueError, struct.error) as error:
            self.missing('texture', name, error)
            return None

    def source(self, name):
        name = key(name)
        if name in self.manifest['sources']:
            return self.manifest['sources'][name]
        source = self.catalog.get(name)
        result = self.write('sources/' + name, source.read())
        result['source'] = source.describe()
        result['candidates'] = [dict(path=s.path.relative_to(s.root).as_posix(), layer=s.layer)
                                for s in self.catalog.history[name]]
        self.manifest['sources'][name] = result
        return result

    def font(self, name):
        name = key(name).removesuffix('.ggxml')
        if name in self.manifest['fonts']:
            return
        try:
            source = self.catalog.get(name + '.ggxml')
            metrics = glyph_metrics(source.read(), name)
            for page in metrics['pages']:
                texture = self.texture(page['texture'])
                if texture is None:
                    raise ValueError('Missing font page ' + page['texture'])
                if (texture['width'], texture['height']) != (metrics['pageWidth'], metrics['pageHeight']):
                    raise ValueError('Font page dimensions disagree with GGXML')
                page['url'] = texture['url']
            metrics['source'] = source.describe()
            result = self.write_json('fonts/' + name + '.json', metrics)
            result['source'] = source.describe()
            self.manifest['fonts'][name] = result
        except (KeyError, ValueError, ET.ParseError) as error:
            self.missing('font', name, error)

    def defaults(self):
        # These are the database input rows, not a possibly modded/stale user
        # cache. BNW explicitly reintroduces Ethiopia in its inherited files.
        base = 'assets/gameplay/xml/'
        bnw = 'assets/dlc/expansion2/gameplay/xml/'
        documents = {}
        sources = {}
        for label, path in {
            'civilization': bnw + 'civilizations/civ5civilizations_inherited_expansion2.xml',
            'leader': bnw + 'leaders/civ5leaders_inherited_expansion2.xml',
            'unit': bnw + 'units/civ5units_inherited_expansion2.xml',
            'building': bnw + 'buildings/civ5buildings_inherited_expansion2.xml',
            'worker': base + 'units/civ5units.xml',
            'baseAtlases': base + 'gameinfo/civ5icontextureatlases.xml',
            'bnwAtlases': bnw + 'gameinfo/civ5icontextureatlases_expansion2.xml',
            'inheritedAtlases': bnw + 'gameinfo/civ5icontextureatlases_inherited_expansion2.xml',
            'baseIconFonts': base + 'gameinfo/civ5iconfontmapping.xml',
            'bnwIconFonts': bnw + 'gameinfo/civ5iconfontmapping_expansion2.xml',
            'dawnText': bnw + 'text/en_us/civ5gametextinfos_civilopedia_inherited_expansion2.xml',
            'baseColors': base + 'interface/civ5colors.xml',
            'bnwColors': bnw + 'interface/civ5colors_inherited_expansion2.xml',
        }.items():
            physical = self.catalog.paths[path]
            source = Source(self.catalog.root, physical, 'Expansion2' if path.startswith(bnw) else 'base')
            self.catalog.add(key(physical.name), source, True)
            sources[label] = self.source(physical.name)
            documents[label] = xml(source.read())

        def values(node):
            return {child.tag: child.text for child in node}

        def row(label, table, identity):
            result = next(values(n) for n in documents[label].findall('./' + table + '/*')
                          if n.findtext('Type') == identity and n.tag in ('Row', 'InsertOrAbort', 'Replace'))
            # Preserve declared DB defaults, notably UNIT_WORKER.UnitFlagAtlas.
            for column in documents[label].findall('./Table[@name="%s"]/Column' % table):
                if column.get('default') is not None:
                    result.setdefault(column.get('name'), column.get('default'))
            return result

        atlas_rows = {}
        for label in ('baseAtlases', 'bnwAtlases', 'inheritedAtlases'):
            for operation in documents[label].findall('./IconTextureAtlases/*'):
                if operation.tag == 'Delete':
                    criteria = {**operation.attrib, **values(operation)}
                    atlas_rows = {k: v for k, v in atlas_rows.items()
                                  if not all(v['row'].get(field) == value for field, value in criteria.items())}
                elif operation.tag in ('Row', 'InsertOrAbort', 'Replace'):
                    data = values(operation)
                    atlas_rows[(data['Atlas'], int(data['IconSize']))] = dict(row=data, source=sources[label]['source'])
                else:
                    raise ValueError('Unhandled atlas database operation: ' + operation.tag)

        self.manifest['iconAtlases'] = {}

        def icon(atlas, portrait_index):
            portrait_index = int(portrait_index)
            result = dict(atlas=atlas, portraitIndex=portrait_index, sizes={})
            for (atlas_name, size), item in sorted(atlas_rows.items()):
                if atlas_name != atlas:
                    continue
                data = item['row']
                name = key(data['Filename'])
                texture = self.texture(name)
                if texture is None:
                    continue
                columns, rows = int(data['IconsPerRow']), int(data['IconsPerColumn'])
                if not 0 <= portrait_index < columns * rows:
                    raise ValueError('Portrait index outside atlas')
                x, y = (portrait_index % columns) * size, (portrait_index // columns) * size
                if x + size > texture['width'] or y + size > texture['height']:
                    raise ValueError('Portrait rectangle outside PNG: ' + name)
                atlas_info = dict(texture=name, url=texture['url'], size=size,
                                  columns=columns, rows=rows, source=item['source'])
                self.manifest['iconAtlases'].setdefault(atlas, {})[str(size)] = atlas_info
                result['sizes'][str(size)] = dict(texture=name, url=texture['url'], size=size,
                                                  textureOffset=[x, y], sourceRect=[x, y, size, size])
            if not result['sizes']:
                raise ValueError('No atlas sizes: ' + atlas)
            return result

        civilization = row('civilization', 'Civilizations', 'CIVILIZATION_ETHIOPIA')
        leader = row('leader', 'Leaders', 'LEADER_SELASSIE')
        unit = row('unit', 'Units', 'UNIT_ETHIOPIAN_MEHAL_SEFARI')
        building = row('building', 'Buildings', 'BUILDING_STELE')
        worker = row('worker', 'Units', 'UNIT_WORKER')
        defaults = dict(civilizationType=civilization['Type'], leaderType=leader['Type'],
                        uniqueUnitType=unit['Type'], uniqueBuildingType=building['Type'], workerType=worker['Type'],
                        rows=dict(civilization=civilization, leader=leader, unit=unit, building=building, worker=worker),
                        databaseSources=sources)
        for label, data, atlas_field, index_field in (
            ('leaderPortrait', leader, 'IconAtlas', 'PortraitIndex'),
            ('civIcon', civilization, 'IconAtlas', 'PortraitIndex'),
            ('civAlphaIcon', civilization, 'AlphaIconAtlas', 'PortraitIndex'),
            ('unitPortrait', unit, 'IconAtlas', 'PortraitIndex'),
            ('buildingPortrait', building, 'IconAtlas', 'PortraitIndex'),
            ('workerPortrait', worker, 'IconAtlas', 'PortraitIndex'),
            ('unitFlagIcon', unit, 'UnitFlagAtlas', 'UnitFlagIconOffset'),
            ('workerFlagIcon', worker, 'UnitFlagAtlas', 'UnitFlagIconOffset'),
        ):
            defaults[label] = icon(data[atlas_field], data[index_field])
        for label, field in [('dawnOfMan', 'DawnOfManImage'), ('mapImage', 'MapImage')]:
            name = key(civilization[field])
            texture = self.texture(name)
            if texture is None:
                raise ValueError('Missing Ethiopia default: ' + name)
            defaults[label] = dict(texture=name, **texture)
        defaults['workerFlag'] = dict(base='unitflagciv.dds', mask='unitflagcivmask.dds',
                                      icon=defaults['workerFlagIcon']['sizes']['32'], shadowOffset=[-1, -3],
                                      source=self.manifest['sources']['unitflagmanager.lua']['source'])
        defaults['militaryFlag'] = dict(base='unitflagbase.dds', mask='unitflagmask.dds',
                                        icon=defaults['unitFlagIcon']['sizes']['32'], shadowOffset=[-1, 0])
        color_row = row('civilization', 'PlayerColors', civilization['DefaultPlayerColor'])
        defaults['colors'] = {}
        for name, field in [('primary', 'PrimaryColor'), ('secondary', 'SecondaryColor')]:
            color = row('civilization', 'Colors', color_row[field])
            defaults['colors'][name] = [float(color[c]) for c in ('Red', 'Green', 'Blue', 'Alpha')]
        defaults['colors']['source'] = sources['civilization']['source']
        scene_name = leader['ArtDefineTag']
        scene_path = next((self.catalog.paths[prefix + key(scene_name)] for prefix in (
            'assets/dlc/expansion2/leaders/', 'assets/dlc/expansion/leaders/', 'assets/leaders/')
            if prefix + key(scene_name) in self.catalog.paths), None)
        if scene_path is None:
            raise ValueError('Missing leader scene XML: ' + scene_name)
        scene_source = Source(self.catalog.root, scene_path, 'Expansion2' if '/expansion2/' in scene_path.as_posix().lower() else 'inherited')
        self.catalog.add(key(scene_name), scene_source, True)
        scene_record = self.source(scene_name)
        fallback = leader_fallback(scene_source.read())
        texture = self.texture(fallback)
        if texture is None:
            raise ValueError('Missing leader scene fallback: ' + fallback)
        defaults['leaderScene'] = dict(name=scene_name, availableAsBitmap=True,
                                      texture=fallback, sceneSource=scene_record['source'], **texture)
        self.manifest['screens']['LeaderHeadRoot']['textures'] = sorted(set(
            self.manifest['screens']['LeaderHeadRoot']['textures']) | {fallback})
        dawn = documents['dawnText'].find('./Language_en_US/Row[@Tag="%s"]/Text' % civilization['DawnOfManQuote'])
        if dawn is None:
            raise ValueError('Missing stock Ethiopia Dawn-of-Man English text')
        defaults['dawnText'] = ''.join(dawn.itertext()).strip()
        defaults['dawnTextKey'] = civilization['DawnOfManQuote']
        defaults['dawnTextSource'] = sources['dawnText']['source']
        self.manifest['defaults'] = dict(ethiopia=defaults)

        # Icon markup joins IconFontMapping to IconFontTextures just as the UI
        # database query does. BNW contains inherited G&K mappings as well.
        font_textures, mappings = {}, {}
        font_default = documents['baseIconFonts'].find('./Table[@name="IconFontMapping"]/Column[@name="IconFontTexture"]').get('default')
        for label in ('baseIconFonts', 'bnwIconFonts'):
            for item in documents[label].findall('./IconFontTextures/*'):
                data = values(item)
                font_textures[data['IconFontTexture']] = key(data['IconFontTextureFile'])
            for item in documents[label].findall('./IconFontMapping/*'):
                if item.tag not in ('Row', 'InsertOrAbort', 'Replace'):
                    raise ValueError('Unhandled icon font operation: ' + item.tag)
                data = values(item)
                mappings[data['IconName']] = dict(codepoint=int(data['IconMapping']),
                                                  texture=data.get('IconFontTexture', font_default),
                                                  source=sources[label]['source'])
        self.manifest['iconFontMapping'] = {}
        for name, mapping in mappings.items():
            font = font_textures[mapping['texture']]
            self.manifest['iconFontMapping'][name] = dict(font=font, ch=mapping['codepoint'], codepoint=mapping['codepoint'], source=mapping['source'])
        self.manifest['icons'] = self.manifest['iconFontMapping']
        self.manifest['colors'], self.manifest['colorSets'] = {}, {}
        for label in ('baseColors', 'bnwColors', 'civilization'):
            for operation in documents[label].findall('./Colors/*'):
                if operation.tag in ('Row', 'Replace', 'InsertOrAbort'):
                    data = values(operation)
                    self.manifest['colors'][data['Type']] = [float(data[c]) for c in ('Red', 'Green', 'Blue', 'Alpha')]
                elif operation.tag == 'Delete':
                    self.manifest['colors'].pop(operation.get('Type'), None)
                else:
                    raise ValueError('Unhandled color operation: ' + operation.tag)
        for name in ('coloratlas.xml', 'coloratlas_expansion2.xml'):
            self.source(name)
            for node in xml(self.catalog.get(name).read()):
                if node.tag == 'Color':
                    self.manifest['colors'][node.get('Name')] = [int(c) / 255 for c in re.split('[,.]', node.get('Color'))]
                elif node.tag == 'ColorSet':
                    self.manifest['colorSets'][node.get('Name')] = {k: v for k, v in node.attrib.items() if k != 'Name'}

    def run(self, extra_textures):
        styles = {}
        for name in ('styles.xml', 'styles_expansion1.xml', 'styles_expansion2.xml'):
            if name in self.catalog.entries:
                self.source(name)
                for node in xml(self.catalog.get(name).read()):
                    styles[node.tag] = node
        # Export raw style trees so nine-slice/state offsets remain inspectable.
        def tree(node):
            return dict(tag=node.tag, attributes=node.attrib, children=[tree(c) for c in node])
        self.manifest['styles'] = {name: tree(node) for name, node in styles.items()}
        support = set()
        for screen in SCREENS:
            textures, fonts, used_styles, visited = set(), set(), set(), set()
            textures.update(SCREEN_TEXTURES.get(screen, ()))
            record = dict(textures=[], fonts=[], styles=[], missing=[], includes=[])
            def scan_xml(node):
                for element in node.iter():
                    for attr, value in element.attrib.items():
                        if value.lower().endswith('.dds'):
                            textures.add(key(value))
                        if attr == 'Font':
                            fonts.add(key(value))
                        if attr == 'Style' and value not in used_styles:
                            used_styles.add(value)
                            if value in styles:
                                scan_xml(styles[value])
                            else:
                                record['missing'].append(dict(kind='style', name=value))
            def scan_file(name):
                name = key(name)
                if name in visited:
                    return
                visited.add(name)
                if name not in self.catalog.entries:
                    record['missing'].append(dict(kind='source', name=name))
                    return
                self.source(name)
                data = self.catalog.get(name).read()
                if name.endswith('.xml'):
                    scan_xml(xml(data))
                else:
                    text = lua_without_comments(data.decode('utf-8-sig'))
                    # Lua string literals, including paths with spaces.
                    for value in re.findall(r'["\']([^"\'\r\n]+\.dds)["\']', text, re.I):
                        textures.add(key(value))
                    for include in re.findall(r'include\s*\(\s*["\']([^"\']+)["\']\s*\)', text):
                        child = key(include) + ('' if include.lower().endswith('.lua') else '.lua')
                        record['includes'].append(child)
                        scan_file(child)
            for suffix in ('.xml', '.lua'):
                name = screen.lower() + suffix
                scan_file(name)
                if name in self.manifest['sources']:
                    record[suffix[1:]] = self.manifest['sources'][name]
            for helper in ('iconsupport.lua', 'uniquebonuses.lua'):
                scan_file(helper)
            for name in sorted(textures):
                if self.texture(name) is None:
                    record['missing'].append(dict(kind='texture', name=name))
            for name in sorted(fonts):
                self.font(name)
            record.update(textures=sorted(textures), fonts=sorted(fonts), styles=sorted(used_styles),
                          includes=sorted(set(record['includes'])))
            for missing in record['missing']:
                self.missing(missing['kind'], missing['name'], 'required by ' + screen)
            self.manifest['screens'][screen] = record
            support.update(textures)
            print('%s: %d textures, %d fonts' % (screen, len(textures), len(fonts)), flush=True)
        for name in sorted(self.catalog.entries):
            if name.endswith('.ggxml'):
                self.font(name)
        for name in sorted(set(REFERENCE_TEXTURES).union(extra_textures)):
            self.texture(name)
        self.defaults()
        self.manifest['packages'] = self.catalog.packages
        used_archives = {item['source']['path'] for item in self.manifest['textures'].values()
                         if item['source']['kind'] == 'fpk'}
        used_archives.update(dep['path'] for item in self.manifest['textures'].values()
                             for dep in item['dependencies'] if dep['kind'] == 'fpk')
        self.manifest['archives'] = {}
        for path in sorted(used_archives):
            digest = hashlib.sha256()
            with (self.catalog.root / path).open('rb') as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                    digest.update(chunk)
            self.manifest['archives'][path] = dict(sha256=digest.hexdigest(), size=(self.catalog.root / path).stat().st_size)


def check(assets, rebuilt):
    """Read-only integrity gate for the committed extraction and its inputs."""
    manifest = json.loads((OUTPUT / 'manifest.json').read_text())
    errors, outputs, inputs = [], {}, set()
    if manifest.get('schemaVersion') != 1:
        errors.append('Unsupported manifest schema')
    if manifest.get('missing'):
        errors.append('Manifest contains missing resources')

    def relative(root, path):
        candidate = Path(path)
        if candidate.is_absolute() or '..' in candidate.parts:
            raise ValueError('Nonrelative provenance/output path: ' + path)
        resolved = (root / candidate).resolve()
        if not resolved.is_relative_to(root.resolve()):
            raise ValueError('Path leaves root: ' + path)
        return resolved

    def visit(value):
        if isinstance(value, dict):
            if 'outputPath' in value and value['outputPath'] not in outputs:
                path = relative(OUTPUT.parents[1], value['outputPath'])
                if not path.is_relative_to(OUTPUT):
                    raise ValueError('Output is not in static/ui-preview')
                data = path.read_bytes()
                if sha(data) != value['sha256']:
                    raise ValueError('Output hash mismatch: ' + value['outputPath'])
                outputs[value['outputPath']] = data
            if value.get('kind') in ('loose', 'fpk') and 'path' in value:
                identity = (value['path'], value.get('offset', 0), value['size'], value['sha256'])
                if identity not in inputs:
                    path = relative(assets, value['path'])
                    with path.open('rb') as stream:
                        stream.seek(value.get('offset', 0))
                        data = stream.read(value['size'])
                    if len(data) != value['size'] or sha(data) != value['sha256']:
                        raise ValueError('Source hash mismatch: ' + value['path'])
                    inputs.add(identity)
            for child in value.values():
                visit(child)
        elif isinstance(value, list):
            for child in value:
                visit(child)
        elif isinstance(value, str) and re.search(r'/(?:Users|home)/', value):
            raise ValueError('Personal absolute path in manifest')

    try:
        visit(manifest)
        if manifest['generator']['sha256'] != sha(Path(__file__).read_bytes()):
            errors.append('Generator changed since extraction')
        for reference in manifest['references']:
            if sha(relative(rebuilt, reference['path']).read_bytes()) != reference['sha256']:
                errors.append('Rebuilt reference changed: ' + reference['path'])
        for path, record in manifest['archives'].items():
            digest = hashlib.sha256()
            with relative(assets, path).open('rb') as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                    digest.update(chunk)
            if digest.hexdigest() != record['sha256']:
                errors.append('Archive hash mismatch: ' + path)
        for name, texture in manifest['textures'].items():
            if validate_png(outputs[texture['outputPath']]) != (texture['width'], texture['height']):
                errors.append('PNG dimensions mismatch: ' + name)
        fonts = {}
        for name, entry in manifest['fonts'].items():
            font = json.loads(outputs[entry['outputPath']])
            fonts[name] = font
            pages = {p['name']: p for p in font['pages']}
            for page in font['pages']:
                texture = manifest['textures'][page['texture']]
                if (texture['width'], texture['height']) != (font['pageWidth'], font['pageHeight']):
                    errors.append('Font page extent mismatch: ' + name)
            for layers in font['styles'].values():
                if any(layer not in pages for layer in layers):
                    errors.append('Unknown font style layer: ' + name)
            for glyph in font['glyphs'].values():
                x, y, width, height = glyph['sourceRect']
                if min(x, y, width, height) < 0 or x + width > font['pageWidth'] or y + height > font['pageHeight']:
                    errors.append('Glyph outside page: %s/%d' % (name, glyph['ch']))
        for name, icon in manifest['icons'].items():
            if str(icon['ch']) not in fonts[icon['font']]['glyphs']:
                errors.append('Icon missing glyph: ' + name)
        for name in REFERENCE_TEXTURES:
            if key(name) not in manifest['textures']:
                errors.append('Missing additional preview texture: ' + name)
        for screen in SCREENS:
            record = manifest['screens'][screen]
            if record['missing']:
                errors.append('Screen has missing resources: ' + screen)
            for texture in record['textures']:
                if texture not in manifest['textures']:
                    errors.append('Missing screen texture: ' + texture)
            for texture in SCREEN_TEXTURES.get(screen, ()):
                if texture not in record['textures']:
                    errors.append('Missing screen-state dependency: ' + texture)
        if 'Expansion2/UI/FrontEnd/LoadScreen.xml'.lower() not in manifest['screens']['LoadScreen']['xml']['source']['path'].lower():
            errors.append('LoadScreen is not the effective BNW file')
        if not manifest['defaults']['ethiopia']['dawnText'].strip():
            errors.append('Ethiopia dawnText is empty')
        scene = manifest['defaults']['ethiopia']['leaderScene']
        scene_xml = manifest['sources'][key(scene['name'])]
        if not scene['availableAsBitmap'] or leader_fallback(outputs[scene_xml['outputPath']]) != scene['texture']:
            errors.append('Ethiopia leader fallback does not match scene XML')
    except (OSError, ValueError, KeyError, struct.error, zlib.error) as error:
        errors.append(str(error))
    for error in errors:
        print('CHECK FAILED: ' + error, file=sys.stderr)
    print('Checked %d outputs, %d source payloads: %s' % (len(outputs), len(inputs), 'FAIL' if errors else 'PASS'))
    return 1 if errors else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', type=Path, default=DEFAULT_ASSETS)
    parser.add_argument('--rebuilt', type=Path, default=DEFAULT_REBUILT)
    parser.add_argument('--texture', action='append', default=[], help='Additional DDS basename (repeatable)')
    parser.add_argument('--check', action='store_true', help='Read-only check of hashes, PNGs, fonts, defaults and missing resources')
    args = parser.parse_args()
    if args.check:
        return check(args.assets.resolve(), args.rebuilt.resolve())
    catalog = Catalog(args.assets.resolve(), args.rebuilt.resolve())
    extractor = Extractor(catalog)
    extractor.run(args.texture)
    extractor.manifest['generator'] = dict(path='scripts/extract-ui-preview-assets.py', sha256=sha(Path(__file__).read_bytes()))
    extractor.manifest['references'] = [dict(path=path, sha256=sha((args.rebuilt / path).read_bytes())) for path in REFERENCES]
    extractor.write_json('manifest.json', extractor.manifest)
    print('Extracted %d textures, %d fonts; %d missing' %
          (len(extractor.manifest['textures']), len(extractor.manifest['fonts']), len(extractor.manifest['missing'])))
    return 1 if extractor.manifest['missing'] else 0


if __name__ == '__main__':
    sys.exit(main())
