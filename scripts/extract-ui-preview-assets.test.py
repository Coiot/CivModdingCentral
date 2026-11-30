#!/usr/bin/env python3
"""Run with python3 scripts/extract-ui-preview-assets.test.py (no dependencies)."""
from pathlib import Path
import json
import runpy
import struct
import tempfile
import unittest

M = runpy.run_path(str(Path(__file__).with_name('extract-ui-preview-assets.py')))


def dds(width, height, payload, bits=32, flags=65, masks=(0xff0000, 0xff00, 0xff, 0xff000000), fourcc=b'\0' * 4, kind=''):
    data = bytearray(128)
    data[:4] = b'DDS '
    for offset, value in [(4, 124), (12, height), (16, width), (76, 32), (80, flags), (88, bits)]:
        struct.pack_into('<I', data, offset, value)
    struct.pack_into('<IIII', data, 92, *masks)
    data[84:88] = fourcc
    if kind:
        data[32:36] = b'FTXT'
        data[116:116 + len(kind)] = kind.encode()
    return bytes(data) + payload


class DecoderTests(unittest.TestCase):
    def test_leader_fallback_uses_scene_xml(self):
        self.assertEqual(M['leader_fallback'](b'<LeaderScene FallbackImage="Haile_Selassie.dds"/>'),
                         'haile_selassie.dds')
        with self.assertRaisesRegex(ValueError, 'no DDS fallback'):
            M['leader_fallback'](b'<LeaderScene/>')

    def test_extracted_small_unit_and_leader_fallback(self):
        manifest = json.loads((M['OUTPUT'] / 'manifest.json').read_text())
        self.assertIn('citizenframe128.dds', manifest['screens']['UnitPanel']['textures'])
        self.assertIn('citizenframe128.dds', manifest['textures'])
        scene = manifest['defaults']['ethiopia']['leaderScene']
        self.assertTrue(scene['availableAsBitmap'])
        self.assertEqual(scene['texture'], 'haile_selassie.dds')
        self.assertEqual((scene['width'], scene['height']), (1600, 900))
        self.assertIn(scene['texture'], manifest['screens']['LeaderHeadRoot']['textures'])
        self.assertEqual(manifest['missing'], [])

    def test_bgra_channels_and_alpha(self):
        image = dds(2, 1, bytes([3, 2, 1, 4, 255, 0, 0, 255]))
        self.assertEqual(M['decode_dds'](image)[2], bytes([1, 2, 3, 4, 0, 0, 255, 255]))

    def test_alpha_and_luminance(self):
        alpha = dds(1, 1, b'\x80', bits=8, flags=2)
        self.assertEqual(M['decode_dds'](alpha)[2], b'\xff\xff\xff\x80')
        luminance = dds(1, 1, b'\x80', bits=8, flags=0x20000)
        self.assertEqual(M['decode_dds'](luminance)[2], b'\x80\x80\x80\xff')
        l16 = dds(1, 1, b'\x40\x80', bits=16, flags=0x20000)
        self.assertEqual(M['decode_dds'](l16)[2], b'\x40\x40\x40\x80')

    def test_dxt1_and_partial_edge(self):
        image = dds(3, 2, struct.pack('<HHI', 0xf800, 0x001f, 0), flags=4, fourcc=b'DXT1')
        self.assertEqual(M['decode_dds'](image)[2], b'\xff\0\0\xff' * 6)
        transparent = dds(4, 4, struct.pack('<HHI', 0, 0xffff, 0xffffffff), flags=4, fourcc=b'DXT1')
        self.assertEqual(M['decode_dds'](transparent)[2], bytes(64))

    def test_dxt3_full_four_bit_alpha(self):
        block = bytes([0x88] * 8) + struct.pack('<HHI', 0xffff, 0, 0)
        image = dds(4, 4, block, flags=4, fourcc=b'DXT3')
        self.assertEqual(M['decode_dds'](image)[2], b'\xff\xff\xff\x88' * 16)

    def test_dxt5_alpha_selector_order(self):
        selectors = sum((i % 8) << (i * 3) for i in range(16))
        block = bytes([255, 0]) + selectors.to_bytes(6, 'little') + struct.pack('<HHI', 0xffff, 0, 0)
        decoded = M['decode_dds'](dds(4, 4, block, flags=4, fourcc=b'DXT5'))[2]
        self.assertEqual(list(decoded[3::4]), [255, 0, 218, 182, 145, 109, 72, 36] * 2)

    def test_palette_8_and_16_bit_index(self):
        # Two 2x2 blocks, red then blue; reconstruct in reverse order.
        raw = (bytes([0, 0, 255, 255]) * 2 + bytes([255, 0, 0, 255]) * 2) * 2
        palette = dds(4, 2, raw, kind='BC002')
        for bits, payload in [(8, bytes([1, 0])), (16, struct.pack('<HH', 1, 0))]:
            index = dds(2, 1, payload, bits=bits, flags=0x20000, kind='BC002')
            width, height, decoded, _ = M['expand_palette'](palette, index)
            self.assertEqual((width, height), (4, 2))
            self.assertEqual(decoded, (b'\0\0\xff\xff' * 2 + b'\xff\0\0\xff' * 2) * 2)
        bad = dds(1, 1, b'\x02', bits=8, flags=0x20000)
        with self.assertRaisesRegex(ValueError, 'out of bounds'):
            M['expand_palette'](palette, bad)

    def test_reject_nonimages_and_truncation(self):
        for data in (b'DDS ', dds(1, 1, b''), dds(1, 1, bytes(4), kind='FIC001001'),
                     dds(4, 4, b'', flags=4, fourcc=b'DXT1')):
            with self.assertRaises(ValueError):
                M['decode_dds'](data)

    def test_png_crc_and_dimensions(self):
        data = M['png'](2, 1, bytes([255, 0, 0, 255, 0, 255, 0, 0]))
        self.assertEqual(M['validate_png'](data), (2, 1))
        damaged = bytearray(data)
        damaged[-5] ^= 1
        with self.assertRaisesRegex(ValueError, 'CRC'):
            M['validate_png'](damaged)

    def test_font_baseline_padding_space_and_layers(self):
        font = b'''<glyphgen><textures width="64" height="64"><texture name="" src="font.dds"/></textures>
        <styles><style name=""><layers><layer tex=""/></layers></style></styles>
        <glyphs ascent="16" descent="5" ascadj="4" spacing="6">
        <glyph ch="32" u="6" v="6" width="9" height="9" a="0" b="5" c="0" originy="0"/>
        <glyph ch="65" u="16" v="16" width="11" height="12" a="1" b="11" c="2" originy="12"/>
        </glyphs></glyphgen>'''
        result = M['glyph_metrics'](font, 'test')
        self.assertEqual((result['effectiveAscent'], result['lineHeight'], result['leading']), (12, 21, 25))
        self.assertEqual(result['glyphs']['65']['sourceRect'], [10, 10, 23, 24])
        self.assertEqual(result['glyphs']['65']['quad'], [-5, -6, 23, 24])
        self.assertEqual(result['glyphs']['65']['advance'], 14)
        self.assertEqual(result['glyphs']['32']['sourceRect'], [6, 6, 0, 0])

    def test_lua_comments_are_not_dependencies(self):
        text = '--[[ "missing.dds" --]]\nlocal x="kept--name.dds" -- "other.dds"\ninclude("IconSupport")'
        clean = M['lua_without_comments'](text)
        self.assertNotIn('missing', clean)
        self.assertNotIn('other', clean)
        self.assertIn('kept--name.dds', clean)
        self.assertIn('IconSupport', clean)

    def test_fpk_unaligned_directory_and_payload(self):
        root = M['OUTPUT']
        root.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix='.extract-test-', dir=root) as directory:
            path = Path(directory) / 'test.fpk'
            name = b'MiXeD.dds'
            offset = 14 + 4 + len(name) + (-len(name) % 4) + 16
            data = (struct.pack('<I4sBBI', 6, b'FPK_', 0, 0, 1) + struct.pack('<I', len(name))
                    + name + bytes(-len(name) % 4) + struct.pack('<IIII', 0, 0, 4, offset) + b'test')
            path.write_bytes(data)
            entries = list(M['fpk_entries'](Path(directory), path, 'test'))
            self.assertEqual(entries[0][0], 'mixed.dds')
            self.assertEqual(entries[0][1].read(), b'test')
            path.write_bytes(data[:-1])
            with self.assertRaisesRegex(ValueError, 'outside archive'):
                list(M['fpk_entries'](Path(directory), path, 'test'))


if __name__ == '__main__':
    unittest.main()
