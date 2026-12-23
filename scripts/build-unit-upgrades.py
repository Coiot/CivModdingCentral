"""Build shared military upgrade trees from BNW, standalone Enlightenment Era and CBRX S5.

Usage: python3 -B scripts/build-unit-upgrades.py /path/to/CBRX-S5 /path/to/EnlightenmentEra
Requires Pillow. The second directory is the unpacked standalone v7 release linked by Pouakai:
https://forums.civfanatics.com/threads/the-enlightenment-era.551446/
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import sys
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/lib/data"
CBRX_BADGE_FLAGS = {
    "UNIT_FW_ARSENAL_SHIP": "arsenal-ship",
    "UNIT_FW_NEODESTROYER": "drone-ship",
}


def collect(db, dataset, gates, icons, gallery, flag_slots, schema_rows, art_dirs=()):
    is_cbrx = dataset in ("cbrx", "cbrx-s6")
    atlases = {r["Atlas"]: r for r in db.execute("SELECT * FROM IconTextureAtlases WHERE IconSize=32")}
    files = {p.name.lower(): p for directory in art_dirs for p in directory.rglob("*.dds")}

    def unit_flag(row):
        if is_cbrx and row["Type"] in CBRX_BADGE_FLAGS:
            # These flags have been positioned on their final 32px badge canvas.
            with Image.open(ROOT / "artwork/tech-tree" / CBRX_BADGE_FLAGS[row["Type"]] / "flag.png") as flag:
                assert flag.size == (32, 32)
                pixels = flag.getchannel("A").tobytes()
            return flag_slots.setdefault(pixels, len(flag_slots))
        atlas, offset = row["UnitFlagAtlas"], row["UnitFlagIconOffset"]
        entry = gallery.get(f"{atlas}[{offset}]")
        image_path = ROOT / "static" / entry.lstrip("/") if entry else None
        glyph_size = 28
        if is_cbrx and row["Type"] == "UNIT_FW_UAV":
            image_path = ROOT / "artwork/tech-tree/drone-uav/flag.png"
            glyph_size = 24
        if image_path:
            with Image.open(image_path) as image:
                alpha = image.convert("RGBA").getchannel("A").resize((32, 32), Image.Resampling.LANCZOS)
        else:
            definition = atlases[atlas]
            cols = int(definition["IconsPerRow"])
            x, y = offset % cols * 32, offset // cols * 32
            with Image.open(files[definition["Filename"].lower()]) as sheet:
                alpha = sheet.convert("RGBA").getchannel("A").crop((x, y, x + 32, y + 32))
        bounds = alpha.getbbox()
        if not bounds:
            raise ValueError(f"Empty unit flag for {row['Type']} in {dataset}")
        glyph = ImageOps.contain(alpha.crop(bounds), (glyph_size, glyph_size), Image.Resampling.LANCZOS)
        tile = Image.new("L", (32, 32))
        tile.paste(glyph, ((32 - glyph.width) // 2, (32 - glyph.height) // 2))
        return flag_slots.setdefault(tile.tobytes(), len(flag_slots))

    text = dict(db.execute("SELECT Tag, Text FROM Language_en_US"))
    policies = dict(db.execute("SELECT Type, Description FROM Policies"))
    grants = dict(db.execute("""SELECT c.DefaultUnit, p.Description FROM Policy_FreeUnitClasses f
            JOIN UnitClasses c ON c.Type=f.UnitClassType JOIN Policies p ON p.Type=f.PolicyType"""))
    resources = defaultdict(list)
    for unit, amount, kind, tag in db.execute("""SELECT q.UnitType, q.Cost, r.Type, r.Description
            FROM Unit_ResourceQuantityRequirements q JOIN Resources r ON r.Type=q.ResourceType
            WHERE q.Cost > 0 ORDER BY r.Type"""):
        resources[unit].append(dict(type=kind, amount=amount, name=text[tag]))
    edges = defaultdict(set)
    for source, target in db.execute("""SELECT u.UnitType, c.DefaultUnit FROM Unit_ClassUpgrades u
            JOIN UnitClasses c ON c.Type=u.UnitClassType"""):
        edges[source].add(target)
    paradrops = dict(db.execute("""SELECT f.UnitType, SUM(p.DropRange) FROM Unit_FreePromotions f
            JOIN UnitPromotions p ON p.Type=f.PromotionType
            GROUP BY f.UnitType HAVING SUM(p.DropRange)>0"""))

    units = {}
    for r in db.execute("""SELECT u.*, t.Description AS techName, c.Description AS combatName FROM Units u
            LEFT JOIN Technologies t ON t.Type=u.PrereqTech
            LEFT JOIN UnitCombatInfos c ON c.Type=u.CombatClass
            WHERE (u.Combat>0 OR u.RangedCombat>0 OR u.NukeDamageLevel>0)
            AND u.Type IN (SELECT DefaultUnit FROM UnitClasses) ORDER BY u.ID"""):
        key = r["Type"]
        unit = dict(name=text[r["Description"]], domain=r["Domain"][7:].title(),
                    strength=r["Combat"], ranged=r["RangedCombat"], moves=r["Moves"], range=r["Range"],
                    flag=unit_flag(r))
        if key in schema_rows["Units"]:
            unit["schemaRow"] = schema_rows["Units"][key]
        if r["combatName"]:
            combat = r["CombatClass"]
            unit["combatClass"] = dict(type=combat, name=text[r["combatName"]])
            if combat in schema_rows["UnitCombatInfos"]:
                unit["combatClass"]["schemaRow"] = schema_rows["UnitCombatInfos"][combat]
        if r["techName"]:
            unit.update(tech=r["PrereqTech"], techName=text[r["techName"]])
        if key in paradrops:
            unit["paradrop"] = paradrops[key]
        if resources[key]:
            unit["resources"] = resources[key]
        if key in gates:
            unit["gate"] = gates[key]
        if r["PolicyType"]:
            unit["gate"] = text[policies[r["PolicyType"]]]
        if key in grants:
            unit["grantedBy"] = text[grants[key]]
        if key not in icons[dataset] and key not in icons["base"]:
            unit["portrait"] = gallery[f'{r["IconAtlas"]}[{r["PortraitIndex"]}]']
        units[key] = unit
    for key, unit in units.items():
        unit["next"] = sorted(edges[key])
        for target in unit["next"]:
            if target not in units:
                raise ValueError(f"{dataset}: missing destination {key} -> {target}")
    return units


def save_flags(flag_slots, path):
    sheet = Image.new("RGBA", (len(flag_slots) * 32, 32), "white")
    alpha = Image.new("L", sheet.size)
    for pixels, slot in flag_slots.items():
        alpha.paste(Image.frombytes("L", (32, 32), pixels), (slot * 32, 0))
    sheet.putalpha(alpha)
    sheet.save(path, optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cbrx", type=Path)
    parser.add_argument("enlightenment", type=Path)
    args = parser.parse_args()
    gameplay = args.cbrx / "Gameplay"
    sys.path.insert(0, str(gameplay / "CBRX Tech Tree/tests"))
    from database import apply_mod, seed, xml_statements

    icons = json.loads((ROOT / "src/lib/assets/tech-tree/index.json").read_text())
    gallery = {r["id"]: r["thumbnail"] for r in json.loads((ROOT / "static/gallery-assets/manifest.json").read_text())
               if r["category"] in ("Icons", "Alpha masks")}
    flag_slots = {}
    db, schema = seed(DATA)
    # The Schema Browser indexes rows in the order of the shipped base snapshot.
    schema_rows = {table: {r["Type"]: i for i, r in enumerate(schema[table]["rows"])}
                   for table in ("Units", "UnitCombatInfos")}
    result = {"base": collect(db, "base", {}, icons, gallery, flag_slots, schema_rows)}
    # Only replay the standalone mod's unit, technology and English text records.
    for name in ("GameInfo/Enlightenment_IconTextureAtlases", "Technologies/Enlightenment_TechTreeUpdates", "Technologies/Enlightenment_Technologies",
                 "Units/Enlightenment_UnitClasses", "Units/Enlightenment_UnitUpdates", "Units/Enlightenment_Units",
                 "Text/Enlightenment_Text"):
        for _, sql, args_sql in xml_statements(args.enlightenment / "XML" / (name + ".xml"), schema):
            db.execute(sql, args_sql)
    result["enlightenment"] = collect(db, "enlightenment", {}, icons, gallery, flag_slots, schema_rows, [args.enlightenment / "Art"])
    db.close()

    db, schema = seed(DATA)
    for mod in ("CBRX Tech Tree", "Enlightenment Era (Coiot Edit)", "Future Worlds (Coiot Edit)"):
        apply_mod(db, schema, gameplay / mod, verify=False)
    balance = gameplay / "CBRX Gameplay Changes/Database"
    for name in ("Units.sql", "StrategicResources.sql"):
        db.executescript((balance / name).read_text())
    for _, sql, args_sql in xml_statements(balance / "Localization.xml", schema):
        db.execute(sql, args_sql)
    tree = json.loads((args.cbrx / "Resources/Tech Tree/source/tree-data.json").read_text())
    gate_names = {"P": "Pholus Mutagen", "M": "Mnemosyne", "J": "Jurassic Park", "S": "Skynet"}
    gates = {item["type"]: gate_names[item["gate"]] for tech in tree["technologies"] for item in tech["unlocks"]
             if item["kind"] == "U" and item.get("gate")}
    mod_art = [gameplay / mod / "Art" for mod in ("Enlightenment Era (Coiot Edit)", "Future Worlds (Coiot Edit)")]
    result["cbrx"] = collect(db, "cbrx", gates, icons, gallery, flag_slots, schema_rows, mod_art)
    db.close()
    save_flags(flag_slots, ROOT / "src/lib/assets/tech-tree/unit-flags.png")
    (DATA / "unit-upgrade-paths.json").write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
