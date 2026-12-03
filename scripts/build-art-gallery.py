#!/usr/bin/env python3
"""Index local Civilization V artwork for the Game Art Gallery."""
import argparse
from array import array
from collections import Counter, defaultdict
from hashlib import sha256
from importlib import import_module
from io import BytesIO
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

from PIL import Image

sys.dont_write_bytecode = True
from art_gallery_interface import classify_texture, interface_section

textures = import_module("extract-ui-preview-assets")
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/lib/data"
OUT = ROOT / ".cache/art-gallery"
BASE = "/gallery-assets/images/"


def read_json(path):
    return json.loads(path.read_text())


def pretty(value):
    value = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", value)
    return value.replace("_", " ").strip().title()


def atlas_group(atlas):
    # Scenario and DLC sheets often have visible slots without gameplay rows.
    for pattern, group in (
        ("UNIT_FLAG", "Scenario & extra unit flags"), ("CIV_ALPHA|CIV_SYMBOLS_WHITE", "Civilization emblems"),
        ("CIV_COLOR|CIV_SYMBOLS_COLOR", "Civilizations"), ("LEADER", "Leaders"),
        ("UNIT_ACTION", "Unit actions"), ("PROMOTION", "Promotions"), ("ABILITY", "Abilities"),
        ("UNIT|GREATGENERAL", "Scenario & extra unit portraits"), ("TECH", "Technologies"),
        ("POLICY", "Social policies"), ("RELIGION", "Religions"), ("RESOURCE", "Resources"),
        ("WONDER", "Wonders"), ("BW_|BUILDING|BLDG", "Buildings & wonder atlas extras"),
        ("NW_ATLAS", "Natural wonders"), ("TERRAIN", "Terrain & improvements"),
        ("WORLD|DIFFICULTY|GAMESPEED", "Game setup & maps"), ("CITIZEN", "Citizens & specialists"),
        ("PROJECT", "Projects"), ("CITY", "Cities & city-states"), ("GENERIC_FUNC", "Interface symbols"),
    ):
        if re.search(pattern, atlas):
            return group
    return pretty(atlas.removesuffix("_ATLAS"))


def portrait_group(table, row, atlas, classes):
    if "CIV_ALPHA" in atlas or "CIV_SYMBOLS_WHITE" in atlas:
        return "Civilization emblems"
    if table == "Units":
        if row.get("Special") == "SPECIALUNIT_PEOPLE":
            return "Great people"
        if row.get("Domain") == "DOMAIN_AIR":
            return "Aircraft & missiles"
        if row.get("Domain") == "DOMAIN_SEA":
            return "Naval units"
        return {
            "UNITCOMBAT_MELEE": "Melee units", "UNITCOMBAT_GUN": "Gunpowder units",
            "UNITCOMBAT_ARCHER": "Ranged units", "UNITCOMBAT_SIEGE": "Siege units",
            "UNITCOMBAT_MOUNTED": "Mounted units", "UNITCOMBAT_ARMOR": "Armored units",
            "UNITCOMBAT_RECON": "Recon units", "UNITCOMBAT_HELICOPTER": "Helicopters",
        }.get(row.get("CombatClass"), "Civilian units")
    if table == "Buildings":
        limits = classes.get(row.get("BuildingClass"), {})
        if limits.get("MaxGlobalInstances", -1) > 0:
            return "World wonders"
        if limits.get("MaxPlayerInstances", -1) > 0:
            return "National wonders"
        return "Buildings"
    if table in ("Features", "FakeFeatures", "Terrains"):
        return "Natural wonders" if row.get("NaturalWonder") else "Terrain & features"
    return {
        "Civilizations": "Civilizations", "Leaders": "Leaders", "UnitPromotions": "Promotions",
        "Resources": "Resources", "Technologies": "Technologies", "Policies": "Social policies",
        "Religions": "Religions", "Projects": "Projects", "LeagueProjects": "Projects",
        "Routes": "Tile improvements & routes", "Improvements": "Tile improvements & routes",
        "Specialists": "Citizens & specialists", "Processes": "City production",
    }.get(table) or atlas_group(atlas)


def artwork_group(detail):
    return {
        "Great Work": "Great Works", "Wonder Splash Image": "Wonder illustrations",
        "Map Image": "Civilization maps", "Dawn Of Man Image": "Dawn of Man",
        "Victory Background": "Victory screens", "Empty Icon": "Great Work slots",
        "Filled Icon": "Great Work slots", "Session Splash Image": "World Congress",
        "Project Splash Image": "Project illustrations",
    }.get(detail, detail)


def bitmap(catalog, filename):
    data = catalog.get(filename).read()
    info = textures.dds_header(data)
    if info["type"].startswith("FIC"):
        raise ValueError("indirection texture")
    try:
        image = Image.open(BytesIO(data)).convert("RGBA")
    except (OSError, NotImplementedError):
        w, h, pixels, _ = textures.decode_dds(data)
        image = Image.frombytes("RGBA", (w, h), bytes(pixels))
    if info["type"].startswith("BC"):
        index = catalog.get(filename[:-4] + "-index.dds").read()
        header = textures.dds_header(index)
        edge = int(info["type"][2:], 16)
        iw, ih = header["width"], header["height"]
        if header["bits"] not in (8, 16) or iw * ih * edge * edge > 67108864:
            raise ValueError("unsupported palette layout")
        stride = header["bits"] // 8
        cells = array("B" if stride == 1 else "H")
        cells.frombytes(index[128:128 + iw * ih * stride])
        if stride == 2 and sys.byteorder != "little":
            cells.byteswap()
        raw = image.tobytes()
        # Build a lookup of scanlines for each palette block. Joining complete
        # scanlines keeps the large background and atlas conversions inexpensive.
        rows = []
        for dy in range(edge):
            lookup = []
            for y in range(0, image.height, edge):
                start = (y + dy) * image.width * 4
                lookup.extend(raw[i:i + edge * 4] for i in range(start, start + image.width * 4, edge * 4))
            rows.append(lookup)
        output = bytearray()
        for i in range(0, len(cells), iw):
            line = cells[i:i + iw]
            for lookup in rows:
                output.extend(b"".join(map(lookup.__getitem__, line)))
        image = Image.frombytes("RGBA", (iw * edge, ih * edge), bytes(output))
    return image


def write_atomic(path, data):
    with NamedTemporaryFile(dir=path.parent, delete=False) as temporary:
        temporary.write(data)
    Path(temporary.name).replace(path)


def build(assets, rebuilt):
    catalog = textures.Catalog(assets, rebuilt)
    # Some official DLC supplies database-referenced images as loose files.
    for path in catalog.files:
        parts = path.relative_to(assets).parts
        if (len(parts) >= 4 and parts[1].lower() == "dlc" and parts[2].lower() in textures.STOCK_DLC
                and "scenarios" not in path.as_posix().lower() and path.suffix.lower() == ".dds"):
            catalog.entries.setdefault(path.name.lower(), textures.Source(assets, path, parts[2]))
    tables = {t["name"]: t["rows"] for t in read_json(DATA / "civ-schema.json")["tables"]}
    english = read_json(DATA / "civ-text-en-us.json")
    entries = []
    unavailable = []
    images = OUT / "images"
    images.mkdir(parents=True, exist_ok=True)

    def title(row):
        value = row.get("ShortDescription") or row.get("Description") or row.get("Type") or ""
        return english.get(value, pretty(value.removeprefix("TXT_KEY_")))

    def store_png(image):
        output = BytesIO()
        if image.mode == "RGBA" and image.getchannel("A").getextrema() == (255, 255):
            image = image.convert("RGB")
        image.save(output, format="PNG", compress_level=7)
        data = output.getvalue()
        filename = sha256(data).hexdigest()[:20] + ".png"
        if not (images / filename).exists():
            write_atomic(images / filename, data)
        return BASE + filename

    def save(image, thumbnail_size=(320, 224)):
        url = store_png(image)
        thumb = url
        if image.width > thumbnail_size[0] or image.height > thumbnail_size[1]:
            small = image.copy()
            small.thumbnail(thumbnail_size, Image.Resampling.LANCZOS)
            thumb = store_png(small)
        return dict(url=url, thumbnail=thumb, width=image.width, height=image.height)

    def load(name):
        try:
            return bitmap(catalog, name)
        except (KeyError, ValueError, IndexError, OSError, NotImplementedError) as error:
            unavailable.append((name, str(error)))
            return None

    # Covers are the actual 2D fallback still specified by each diplomacy scene.
    scene_catalog = ROOT / ".cache/leader-scene/site/leaders.json"
    descriptors = {row["id"]: row["descriptor"] for row in
                   read_json(ROOT / "prototypes/leader-scene/leaders.json")} if scene_catalog.exists() else {}
    loose = {p.name.lower(): p for p in catalog.files if p.suffix.lower() == ".xml"}
    seen = set()
    for leader in read_json(scene_catalog) if scene_catalog.exists() else []:
        descriptor = descriptors[leader["id"]].lower()
        path = loose.get(descriptor)
        xml = path.read_bytes() if path else catalog.get(descriptor).read()
        name = textures.leader_fallback(re.sub(rb"<!--.*?-->", b"", xml, flags=re.S))
        cover = load(name)
        preview = save(cover) if cover is not None else {}
        entries.append(dict(id=leader["id"], name=leader["name"], detail=leader["civilization"],
                            category="Leader scenes", source=name, **preview))
        seen.add(name)

    sheets = defaultdict(list)
    labels = {}
    groups = {}
    classes = {row["Type"]: row for row in tables["BuildingClasses"]}
    art = {}
    strategic_types = {textures.key(row["Asset"]): row["TileType"]
                       for row in tables["ArtDefine_StrategicView"] if row.get("Asset")}
    strategic_names = {}
    for table in ("Units", "Features", "Resources", "Improvements", "Terrains"):
        for row in tables[table]:
            tag = row.get("UnitArtInfo") or row.get("ArtDefineTag")
            if tag:
                strategic_names.setdefault(tag.replace("__", "_"), title(row))
    for table, rows in tables.items():
        if table == "IconTextureAtlases":
            for row in rows:
                sheets[row["Atlas"]].append(row)
                seen.add(textures.key(row["Filename"]))
            continue
        for row in rows:
            for field, slot in (("IconAtlas", "PortraitIndex"), ("IconAtlas", "IconIndex"),
                                ("IconAtlasAchieved", "PortraitIndex"), ("AlphaIconAtlas", "PortraitIndex"),
                                ("UnitFlagAtlas", "UnitFlagIconOffset")):
                if row.get(field) and row.get(slot) is not None and title(row):
                    key = (row[field], int(row[slot]))
                    if key not in labels:
                        labels[key] = title(row)
                        groups[key] = portrait_group(table, row, row[field], classes)
            for field, value in row.items():
                if isinstance(value, str) and value.lower().endswith(".dds"):
                    filename = textures.key(value)
                    detail = pretty(field)
                    kind = "Artwork"
                    label = title(row) or pretty(Path(value).stem)
                    if table == "ArtDefine_StrategicView":
                        tag = row["StrategicViewType"].replace("__", "_")
                        label = strategic_names.get(tag) or pretty(tag.removeprefix("ART_DEF_").split("_", 1)[-1])
                        detail, kind = "Strategic view", "Interface"
                    elif table == "GreatWorks":
                        detail = "Great Work"
                    elif table.startswith(("Interface", "MinorCivTraits")):
                        kind = "Interface"
                    art.setdefault(filename, (label, detail, kind))

    for atlas, sizes in sheets.items():
        kind = "Alpha masks" if "ALPHA" in atlas or "FLAG" in atlas or "CIV_SYMBOLS_WHITE" in atlas else "Icons"
        needed = {i for a, i in labels if a == atlas and i >= 0}
        found = set()
        # An atlas can have additional registered slots at a smaller icon size.
        for row in sorted(sizes, key=lambda r: -int(r["IconSize"])):
            name = textures.key(row["Filename"])
            if name not in catalog.entries:
                continue
            sheet = load(name)
            if sheet is None:
                continue
            size, cols, rows = (int(row[k]) for k in ("IconSize", "IconsPerRow", "IconsPerColumn"))
            for y in range(min(rows, sheet.height // size)):
                for x in range(min(cols, sheet.width // size)):
                    i = y * cols + x
                    if i in found:
                        continue
                    cell = sheet.crop((x * size, y * size, (x + 1) * size, (y + 1) * size))
                    if not cell.getchannel("A").getbbox():
                        continue
                    found.add(i)
                    identity = f"{atlas}[{i}]"
                    label = labels.get((atlas, i), f"{pretty(atlas)} · {i}")
                    entries.append(dict(id=identity, name=label, detail=identity, source=name,
                                        category=kind, group=groups.get((atlas, i)) or atlas_group(atlas), **save(cell, (128, 128))))
            if found and needed <= found:
                break
        if not found:
            unavailable.append((atlas, "no installed atlas sheet"))
        for i in sorted(needed - found):
            unavailable.append((f"{atlas}[{i}]", "no visible portrait in the installed sheets"))

    # UI XML and Lua often preserve the original mixed-case texture names.
    ui_spellings = {}
    for path in catalog.files:
        if path.suffix.lower() not in {".xml", ".lua"} or "/ui/" not in path.as_posix().lower():
            continue
        for raw in re.findall(rb"([A-Za-z0-9_-]+)\.dds\b", path.read_bytes(), re.I):
            stem = raw.decode("ascii")
            if re.search(r"[a-z][A-Z]", stem):
                ui_spellings.setdefault(stem.lower() + ".dds", stem)

    for filename, source in catalog.entries.items():
        if not filename.endswith(".dds") or filename.endswith("-index.dds"):
            continue
        path = source.path.as_posix().lower()
        if "uitextures.fpk" in path or "/ui/" in path:
            stem = ui_spellings.get(filename, Path(filename).stem)
            art.setdefault(filename, (pretty(stem), "UI texture", "Interface"))
    for name, (label, detail, kind) in art.items():
        if name in seen or name.endswith("-index.dds"):
            continue
        image = load(name)
        if image is not None:
            if detail in {"Empty Icon", "Filled Icon"} and name.startswith("greatworks"):
                kind, group = "Interface", "Culture, tourism & Great Works"
            elif kind == "Artwork":
                group = artwork_group(detail)
            elif detail in {"UI texture", "Strategic view"}:
                kind, group = classify_texture(name, strategic_types.get(name))
            else:
                group = "City-states"
            entry = dict(id=name, name=label, detail=detail, source=name, category=kind, group=group, **save(image))
            if kind == "Interface":
                entry["section"] = interface_section(group)
            elif detail == "UI texture":
                entry["detail"] = group
            entries.append(entry)

    # Crop the game text symbols using the same glyph coordinates as the Pedia.
    static = ROOT / "static"
    ui = read_json(static / "ui-preview/manifest.json")
    fonts = {}
    for key, icon in ui["icons"].items():
        font = icon["font"]
        if font not in fonts:
            descriptor = read_json(static / ui["fonts"][font]["url"].lstrip("/"))
            with Image.open(static / descriptor["pages"][0]["url"].lstrip("/")) as page:
                fonts[font] = descriptor["glyphs"], page.convert("RGBA")
        glyphs, sheet = fonts[font]
        x, y, w, h = glyphs[str(icon["ch"])]["sourceRect"]
        if w and h:
            glyph = sheet.crop((x, y, x + w, y + h))
            entries.append(dict(id=key, name=pretty(key.removeprefix("ICON_")), detail="Game text icon",
                                source=key, category="Icons", group="Game text symbols", **save(glyph)))

    def sort_key(entry):
        name = entry["name"].casefold()
        if entry["category"] in {"Interface", "Artwork"}:
            name = re.sub(r"\d+", lambda match: match[0].zfill(10), name)
        return " · " in name, name, entry["id"]

    entries.sort(key=sort_key)
    write_atomic(OUT / "unavailable.json", json.dumps(unavailable, indent=2).encode())
    write_atomic(OUT / "manifest.json", json.dumps(entries, separators=(",", ":")).encode())
    print(dict(Counter(e["category"] for e in entries)))
    print(f"{len(unavailable)} unavailable inputs listed in {OUT / 'unavailable.json'}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=textures.DEFAULT_ASSETS)
    parser.add_argument("--rebuilt", type=Path, default=textures.DEFAULT_REBUILT)
    args = parser.parse_args()
    build(args.assets, args.rebuilt)
