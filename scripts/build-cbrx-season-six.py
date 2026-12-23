#!/usr/bin/env python3
"""Export CBRX Season Six from the selected local gameplay manifests. Requires Pillow.

Usage: python3 -B scripts/build-cbrx-season-six.py /path/to/CBRX-S6
The viewer uses the compiled data and art. It does not run Civilization V or load mods.
"""

import argparse
from collections import defaultdict
from importlib import import_module
import json
from pathlib import Path
import re

from PIL import Image

from cbrx_gameplay import load_season_six

art = import_module("build-tech-tree-icons")
upgrades = import_module("build-unit-upgrades")
make_previews = import_module("cbrx-unlock-previews").make_previews

DATA, OUT = art.DATA, art.OUT
DATASET = "cbrx-s6"
GROUPS = {"U": "Units", "B": "Buildings", "W": "World wonders", "N": "National wonders",
          "I": "Worker actions", "P": "Projects", "R": "Resources"}
ABILITIES = {
    "AllowsEmbarking": "Land units can embark",
    "AllowsDefensiveEmbarking": "Defensive embarkation",
    "EmbarkedAllWaterPassage": "Ocean embarkation",
    "AllowEmbassyTradingAllowed": "Embassies",
    "OpenBordersTradingAllowed": "Open Borders agreements",
    "ResearchAgreementTradingAllowed": "Research Agreements",
    "DefensivePactTradingAllowed": "Defensive Pacts",
    "BridgeBuilding": "Bridges over rivers",
    "MapVisible": "Reveals the world map",
    "AllowsWorldCongress": "World Congress",
    "Repeat": "Repeatable research",
}
MODIFIERS = {
    "InternationalTradeRoutesChange": "trade routes",
    "InfluenceSpreadModifier": "% Tourism",
    "ExtraVotesPerDiplomat": "votes per diplomat",
    "EmbarkedMoveChange": "embarked movement",
    "WorkerSpeedModifier": "% worker speed",
    "FeatureProductionModifier": "% feature production",
}


def future_requirements(gameplay, building_names):
    source = (gameplay / "Future Worlds (Coiot Edit)/Lua/FutureLua.lua").read_text()
    pairs = source.split("local choicePairs = {", 1)[1].split("local function choiceState", 1)[0]
    choices = re.findall(r'class = "([A-Z_0-9]+)"', pairs)
    gates = {}
    for classes, pair, branch in re.findall(
        r'requireClasses\((?:buildingRequirements|unitRequirements),\s*\{(.*?)\},\s*(\d+),\s*(\d+)\)',
        source, re.S,
    ):
        wonder = choices[(int(pair) - 1) * 2 + int(branch) - 1]
        for key in re.findall(r'"([A-Z_0-9]+)"', classes):
            gates[key] = building_names[wonder]
    if not gates:
        raise ValueError("No Future Worlds development path requirements found.")

    successors = source.split("local pathSuccessors = {", 1)[1].split("local resourceCosts", 1)[0]
    fallbacks = {key: re.findall(r'"([A-Z_0-9]+)"', values)
                 for key, values in re.findall(r'(UNITCLASS_[A-Z_0-9]+)\s*=\s*\{(.*?)\}', successors)}
    return gates, fallbacks


def collect_tree(db, texts, gates):
    def name(tag):
        return re.sub(r"\[[^\]]*\]", "", texts[tag]).strip()

    source = {row["Type"]: row for row in db.execute(
        "SELECT * FROM Technologies WHERE Disable=0 ORDER BY GridX, GridY, Type")}
    keys = ("ID", "Type", "Description", "Era", "Cost", "GridX", "GridY", "Help", "Civilopedia", "Quote")
    technologies = {key: {field: row[field] for field in keys if row[field] is not None}
                    for key, row in source.items()}
    unlocks = defaultdict(lambda: defaultdict(list))
    effects = defaultdict(list)

    def unlock(tech, group, key, label, class_type=None):
        if tech not in technologies:
            return
        if requirement := gates.get(class_type):
            label += f" (requires {requirement})"
        unlocks[tech][group].append({"rawType": key, "label": label})

    for row in db.execute("""
        SELECT u.* FROM Units u JOIN UnitClasses c ON c.DefaultUnit=u.Type
        WHERE u.Cost>=0 AND u.PrereqTech IS NOT NULL AND u.PolicyType IS NULL AND u.PurchaseOnly=0
    """):
        unlock(row["PrereqTech"], "U", row["Type"], name(row["Description"]), row["Class"])
    for row in db.execute("""
        SELECT b.*, c.MaxGlobalInstances, c.MaxPlayerInstances FROM Buildings b
        JOIN BuildingClasses c ON c.Type=b.BuildingClass
        WHERE b.Cost>=0 AND (c.DefaultBuilding=b.Type OR c.MaxGlobalInstances=1)
    """):
        group = "W" if row["MaxGlobalInstances"] > 0 else "N" if row["MaxPlayerInstances"] > 0 else "B"
        tech = row["PrereqTech"] or ("TECH_AGRICULTURE" if group == "W" else None)
        unlock(tech, group, row["Type"], name(row["Description"]), row["BuildingClass"])
    for key, tech, tag in db.execute("""
        SELECT b.Type, b.PrereqTech, COALESCE(i.Description, r.Description, b.Description)
        FROM Builds b LEFT JOIN Improvements i ON b.ImprovementType=i.Type
        LEFT JOIN Routes r ON b.RouteType=r.Type
        WHERE b.ShowInTechTree=1 AND i.CivilizationType IS NULL AND b.Type!='BUILD_ARCHAEOLOGY_DIG'
    """):
        unlock(tech, "I", key, name(tag))
    for key, tech, tag in db.execute("SELECT Type, TechPrereq, Description FROM Projects WHERE Cost>=0"):
        unlock(tech, "P", key, name(tag))
    for key, tech, tag in db.execute("SELECT Type, TechReveal, Description FROM Resources WHERE Type!='RESOURCE_ARTIFACTS'"):
        unlock(tech, "R", key, f"Reveals {name(tag)}")

    for key, row in source.items():
        effects[key].extend(label for field, label in ABILITIES.items() if row[field] > 0)
        effects[key].extend(f"{row[field]:+}{'' if label.startswith('%') else ' '}{label}"
                            for field, label in MODIFIERS.items() if row[field])
    for table, qualifier in (("Improvement_TechYieldChanges", ""),
                             ("Improvement_TechFreshWaterYieldChanges", " with fresh water"),
                             ("Improvement_TechNoFreshWaterYieldChanges", " without fresh water")):
        for tech, tag, kind, amount in db.execute(f"""
            SELECT x.TechType, i.Description, y.Description, x.Yield FROM {table} x
            JOIN Improvements i ON i.Type=x.ImprovementType JOIN Yields y ON y.Type=x.YieldType
            WHERE i.CivilizationType IS NULL AND x.Yield != 0 ORDER BY i.Type, y.Type
        """):
            effects[tech].append(f"{name(tag)} {amount:+} {name(kind)}{qualifier}")
    effects["TECH_JFD_CODE_OF_LAWS"].append("Governments")
    effects["TECH_FUTURE_TECH"].append("Can grant Hovertanks, XCOM Squads or Battlesuits")
    for key, row in technologies.items():
        row["effects"] = effects[key]
        row["unlockGroups"] = [
            {"id": group, "label": label, "items": sorted(unlocks[key][group], key=lambda item: item["label"])}
            for group, label in GROUPS.items() if group in unlocks[key]
        ]
    techs = list(technologies.values())
    snapshot = make_previews(db, techs)
    for table, field in (("Technology_PrereqTechs", "prereqs"), ("Technology_ORPrereqTechs", "orPrereqs")):
        edges = [dict(row) for row in db.execute(f"SELECT TechType, PrereqTech FROM {table} ORDER BY TechType, PrereqTech")
                 if row["TechType"] in technologies]
        for edge in edges:
            parent = technologies.get(edge["PrereqTech"])
            if parent is None or parent["GridX"] >= technologies[edge["TechType"]]["GridX"]:
                raise ValueError(f"Invalid CBRX prerequisite: {edge}")
        snapshot[field] = edges
    eras = [dict(row) for row in db.execute("SELECT Type, Description FROM Eras ORDER BY ID")]
    tags = {row[field] for row in [*techs, *eras] for field in ("Description", "Help") if row.get(field)}
    snapshot["eras"] = eras
    snapshot["textByTag"] = {tag: texts[tag] for tag in sorted(tags) if tag in texts}
    return snapshot


def pack_portraits(db, technologies, artwork, assets, rebuilt, base_index):
    definitions = [dict(row) for row in db.execute("SELECT * FROM IconTextureAtlases")]
    portrait = art.make_portrait_reader(definitions, assets, rebuilt, artwork)
    # Reuse base portraits when the active preset uses the same stock atlas and index.
    base_tables = json.loads((DATA / "tech-tree-base-data.json").read_text())["tables"]
    base_rows = {row["Type"]: (row.get("IconAtlas"), row.get("PortraitIndex"))
                 for row in art.preview_rows(base_tables)}
    rows = {row["Type"]: row for row in art.cbrx_portraits(db, technologies, {})}
    for table, condition in (("Units", "Type IN (SELECT DefaultUnit FROM UnitClasses) AND (Combat>0 OR RangedCombat>0 OR NukeDamageLevel>0)"),
                             ("Resources", "Type IN (SELECT ResourceType FROM Unit_ResourceQuantityRequirements WHERE Cost>0)")):
        rows.update((row["Type"], dict(row)) for row in db.execute(
            f"SELECT Type, IconAtlas, PortraitIndex FROM {table} WHERE {condition}"))
    slots, mapping, sheets = {}, {}, []
    for key, row in sorted(rows.items()):
        icon = row["IconAtlas"], row["PortraitIndex"]
        if not icon[0] or icon[1] is None or icon[1] < 0:
            continue  # Runtime placeholders have no assigned in-game portrait.
        if key in base_index and base_rows.get(key) == icon:
            continue
        if icon not in slots:
            slot = len(slots)
            if slot % (art.SIDE ** 2) == 0:
                sheets.append(Image.new("RGBA", (art.CELL * art.SIDE, art.CELL * art.SIDE)))
            sheets[-1].paste(portrait(*icon), ((slot % art.SIDE) * art.CELL, (slot // art.SIDE % art.SIDE) * art.CELL))
            slots[icon] = slot
        mapping[key] = slots[icon]
    return mapping, sheets


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cbrx", type=Path)
    parser.add_argument("--assets", type=Path, default=art.textures.DEFAULT_ASSETS)
    parser.add_argument("--rebuilt", type=Path, default=art.textures.DEFAULT_REBUILT)
    args = parser.parse_args()
    gameplay = args.cbrx.resolve() / "Gameplay"
    db, schema, packages = load_season_six(gameplay.parent, DATA)
    texts = dict(db.execute("SELECT Tag, Text FROM Language_en_US"))
    building_names = {key: texts[tag] for key, tag in db.execute("""
        SELECT c.Type, b.Description FROM BuildingClasses c JOIN Buildings b ON c.DefaultBuilding=b.Type
        WHERE c.Type LIKE 'BUILDINGCLASS_FW_%'
    """)}
    gates, fallbacks = future_requirements(gameplay, building_names)
    snapshot = collect_tree(db, texts, gates)
    snapshot["packageCount"] = len(packages)
    snapshot["researchPercent"] = db.execute(
        "SELECT ResearchPercent FROM GameSpeeds WHERE Type='GAMESPEED_STANDARD'").fetchone()[0]
    icon_index = json.loads((OUT / "index.json").read_text())
    artwork = [package / "Art" for package in packages]
    snapshot["icons"], sheets = pack_portraits(
        db, snapshot["technologies"], artwork, args.assets, args.rebuilt, icon_index["base"],
    )
    gallery = {r["id"]: r["thumbnail"] for r in json.loads(
        (art.ROOT / "static/gallery-assets/manifest.json").read_text()) if r["category"] in ("Icons", "Alpha masks")}
    schema_rows = {table: {row["Type"]: i for i, row in enumerate(schema[table]["rows"])}
                   for table in ("Units", "UnitCombatInfos")}
    unit_classes = dict(db.execute("SELECT DefaultUnit, Type FROM UnitClasses WHERE DefaultUnit IS NOT NULL"))
    unit_gates = {unit: gates[cls] for unit, cls in unit_classes.items() if cls in gates}
    flag_slots = {}
    units = upgrades.collect(db, DATASET, unit_gates, {**icon_index, DATASET: snapshot["icons"]},
                             gallery, flag_slots, schema_rows, artwork)
    tech_ids = {tech["Type"] for tech in snapshot["technologies"]}
    for key, unit in units.items():
        if unit.get("tech") not in tech_ids and unit.get("tech") is not None:
            raise ValueError(f"{key} requires an unavailable technology: {unit['tech']}")
        if successors := fallbacks.get(unit_classes[key]):
            if not set(successors) <= set(unit["next"]):
                raise ValueError(f"{key} production successors differ from the upgrade path.")
            unit["productionFallback"] = True
    snapshot["unitUpgrades"] = units
    db.close()
    for i, sheet in enumerate(sheets):
        sheet.save(OUT / f"icons-s6-{i}.webp", quality=88, method=6)
    upgrades.save_flags(flag_slots, OUT / "cbrx-s6-unit-flags.png")
    (DATA / f"{DATASET}-tech-tree.json").write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Exported {len(tech_ids)} technologies, {len(units)} units and {len(sheets)} portrait sheets.")


if __name__ == "__main__":
    main()
