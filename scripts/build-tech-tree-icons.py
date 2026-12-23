#!/usr/bin/env python3
"""Build the viewer's WebP sheets from Civ V and CBRX-S5. Requires Pillow."""
import argparse
import json
from collections import defaultdict
from functools import lru_cache
from importlib import import_module
from io import BytesIO
from pathlib import Path

from PIL import Image

from cbrx_gameplay import load_gameplay

textures = import_module("extract-ui-preview-assets")
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/lib/data"
OUT = ROOT / "src/lib/assets/tech-tree"
CELL = 128
SIDE = 8


def preview_rows(tables):
    """Rows with a portrait that can appear as a tech, unlock or support effect."""
    techs = {row["Type"] for row in tables["Technologies"]}
    references = set()
    for table, field in (("Builds", "ImprovementType"), ("Builds", "RouteType"),
                         ("Improvement_TechYieldChanges", "ImprovementType"),
                         ("Improvement_TechFreshWaterYieldChanges", "ImprovementType"),
                         ("Improvement_TechNoFreshWaterYieldChanges", "ImprovementType"),
                         ("Route_TechMovementChanges", "RouteType"),
                         ("Technology_FreePromotions", "PromotionType"),
                         ("Civilization_DisableTechs", "CivilizationType")):
        for row in tables[table]:
            if row.get("PrereqTech", row.get("TechType")) in techs:
                references.add(row.get(field))
    for table in ("Technologies", "Units", "Buildings", "Projects", "Processes", "Resources",
                  "Improvements", "Routes", "UnitPromotions", "Civilizations"):
        for row in tables[table]:
            if (table == "Technologies" or row["Type"] in references
                    or any(row.get(k) in techs for k in ("PrereqTech", "TechPrereq", "TechReveal", "TechCityTrade"))):
                yield row


def cbrx_portraits(db, technologies, chart_buildings):
    tables = {"U": "Units", "B": "Buildings", "N": "Buildings", "W": "Buildings",
              "I": "Builds", "R": "Resources", "P": "Projects"}

    def lookup(table, key):
        if table == "Buildings" and key in chart_buildings:
            return chart_buildings[key]
        row = db.execute(f"SELECT * FROM {table} WHERE Type = ?", (key,)).fetchone()
        if row is None:
            raise ValueError(f"No {table} row for {key}")
        return dict(row)

    for tech in technologies:
        yield lookup("Technologies", tech["Type"])
        for group in tech["unlockGroups"]:
            table = tables[group["id"]]
            for item in group["items"]:
                key = item["rawType"]
                row = lookup(table, key)
                if table == "Builds":
                    if row["ImprovementType"]:
                        row = lookup("Improvements", row["ImprovementType"])
                    elif row["RouteType"]:
                        row = lookup("Routes", row["RouteType"])
                    else:
                        row["PortraitIndex"] = row["IconIndex"]
                yield {**row, "Type": key}


def make_portrait_reader(definitions, assets, rebuilt, artwork):
    atlases = defaultdict(dict)
    for row in definitions:
        atlases[row["Atlas"]][int(row["IconSize"])] = row
    # The EE tree uses the Conquest of the New World scenario sheet, whose
    # texture is installed even though its atlas row is absent from the BNW DB.
    atlases["TECH_ATLAS_DLC_07"][128] = {"Filename": "TechnologyAtlas128_DLC_07.dds", "IconsPerRow": 3}
    catalog = textures.Catalog(assets, rebuilt)
    mod_files = {p.name.lower(): p for directory in artwork
                 for p in directory.rglob("*") if p.suffix.lower() == ".dds"}

    def read(name):
        path = mod_files.get(name.lower())
        return path.read_bytes() if path else catalog.get(name).read()

    @lru_cache(maxsize=8)
    def sheet(name):
        data = read(name)
        if textures.dds_header(data)["type"].startswith("BC"):
            w, h, rgba, _ = textures.expand_palette(data, read(name[:-4] + "-index.dds"))
            return Image.frombytes("RGBA", (w, h), bytes(rgba))
        return Image.open(BytesIO(data)).convert("RGBA")

    def portrait(atlas, index):
        for size, row in sorted(atlases[atlas].items(), key=lambda pair: abs(pair[0] - CELL)):
            name = row["Filename"]
            try:
                source = sheet(name)
            except KeyError:
                continue
            cols = int(row["IconsPerRow"])
            x, y = index % cols * size, index // cols * size
            if x + size <= source.width and y + size <= source.height:
                crop = source.crop((x, y, x + size, y + size))
                if crop.getchannel("A").getbbox():
                    return crop.resize((CELL, CELL), Image.Resampling.LANCZOS)
        raise ValueError(f"No portrait for {atlas}[{index}]")

    return portrait


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cbrx", type=Path, help="CBRX-S5 checkout containing the shared tech tree and mod artwork")
    parser.add_argument("--assets", type=Path, default=textures.DEFAULT_ASSETS)
    parser.add_argument("--rebuilt", type=Path, default=textures.DEFAULT_REBUILT)
    args = parser.parse_args()
    gameplay = args.cbrx / "Gameplay"
    shared = gameplay / "CBRX Tech Tree"
    ee = gameplay / "Enlightenment Era (Coiot Edit)"
    db = load_gameplay(gameplay, DATA)
    base = json.loads((DATA / "tech-tree-base-data.json").read_text())["tables"]
    overlay = json.loads((DATA / "enlightenment-era-tech-tree.json").read_text())
    cbrx = json.loads((DATA / "cbrx-s5-tech-tree.json").read_text())
    fw = gameplay / "Future Worlds (Coiot Edit)"
    jfd = gameplay / "JFD's Rise to Power (Coiot Edit)"
    definitions = list(map(dict, db.execute("SELECT * FROM IconTextureAtlases")))
    # The chart retains the original JFD portrait assignments, including index zero.
    chart = json.loads((args.cbrx / "Resources/Tech Tree/source/tree-data.json").read_text())
    chart_unlocks = {u["type"] for tech in chart["technologies"] for u in tech["unlocks"] if u.get("type")}
    chart_buildings = {entry["row"]["Type"]: entry["row"] for entry in chart["jfdProjectedRows"]
                       if entry["table"] == "Buildings"}
    cbrx_rows = cbrx_portraits(db, cbrx["technologies"], chart_buildings)

    portrait = make_portrait_reader(definitions, args.assets, args.rebuilt, (
        ee / "Art/Atlases", shared / "Art", fw / "Art", jfd / "Art",
        gameplay / "More Wonders (Coiot Edit)/Art/Atlases",
    ))

    OUT.mkdir(parents=True, exist_ok=True)
    slots, sheets, manifest = {}, [], {}
    for dataset, rows in (("base", preview_rows(base)),
                          ("enlightenment", preview_rows({**base, **overlay["tables"]})),
                          ("cbrx", cbrx_rows)):
        mapping = {}
        # Append More Wonders portraits after the existing technology and unlock slots.
        def slot_order(row):
            unlock = dataset == "cbrx" and not row["Type"].startswith("TECH_")
            return (unlock and row["Type"] not in chart_unlocks, unlock, row["Type"])
        for row in sorted(rows, key=slot_order):
            if not row.get("IconAtlas") or row.get("PortraitIndex") is None:
                raise ValueError(f"Missing portrait assignment: {row['Type']}")
            key = row["IconAtlas"], int(row["PortraitIndex"])
            if key not in slots:
                slot = len(slots)
                icon = portrait(*key)
                if slot % (SIDE * SIDE) == 0:
                    sheets.append(Image.new("RGBA", (CELL * SIDE, CELL * SIDE)))
                sheets[-1].paste(icon, ((slot % SIDE) * CELL, (slot // SIDE % SIDE) * CELL))
                slots[key] = slot
            if manifest.get("base", {}).get(row["Type"]) != slots[key]:
                mapping[row["Type"]] = slots[key]
        manifest[dataset] = mapping

    for i, image in enumerate(sheets):
        image.save(OUT / f"icons-{i}.webp", quality=88, method=6)
    (OUT / "index.json").write_text(json.dumps({"columns": SIDE, **manifest}, indent=2) + "\n")
    print(f"Packed {len(slots)} portraits into {len(sheets)} local sheets.")


if __name__ == "__main__":
    main()
