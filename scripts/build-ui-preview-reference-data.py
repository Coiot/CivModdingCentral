#!/usr/bin/env python3
"""Build the UI preview's BNW technology layout and Civilopedia sidebar index."""
import argparse
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "src/lib"
ASSETS = Path.home() / "Library/Application Support/Steam/steamapps/common/Sid Meier's Civilization V/Civilization V.app/Contents/Assets/Assets"


def pedia_strings(assets):
    strings = {}
    for layer in [assets, *sorted((assets / "DLC").iterdir())]:
        for file in sorted(layer.glob("Gameplay/XML/*Text/[eE][nN]_US/*pedia*.xml")):
            for row in ET.parse(file).iter("Row"):
                key = row.get("Tag", "")
                if key.endswith(("_HEADING_1", "_LIVED", "_SUBTITLE", "_TEXT_1")) or "_TITLES_" in key or key.startswith("TXT_KEY_CIV5_ETHIOPIA_"):
                    strings[key] = row.findtext("Text", "").strip()
    return strings


def special_unlock_count(tables, tech):
    """Count generic ability buttons in BNW's TechButtonInclude.lua."""
    flags = ("EmbarkedMoveChange", "AllowsEmbarking", "AllowsDefensiveEmbarking", "EmbarkedAllWaterPassage",
             "UnitFortificationModifier", "UnitBaseHealModifier", "AllowEmbassyTradingAllowed",
             "OpenBordersTradingAllowed", "DefensivePactTradingAllowed", "ResearchAgreementTradingAllowed",
             "TradeAgreementTradingAllowed", "BridgeBuilding", "MapVisible", "InternationalTradeRoutesChange",
             "InfluenceSpreadModifier", "AllowsWorldCongress", "ExtraVotesPerDiplomat")
    count = sum(tech.get(k, 0) > 0 for k in flags)
    for name in ("Route_TechMovementChanges", "Improvement_TechNoFreshWaterYieldChanges",
                 "Improvement_TechFreshWaterYieldChanges", "Technology_TradeRouteDomainExtraRange"):
        count += sum(row["TechType"] == tech["Type"] and row.get("Range", 1) > 0 for row in tables[name])
    return count + len({row["ImprovementType"] for row in tables["Improvement_TechYieldChanges"]
                        if row["TechType"] == tech["Type"]})


def build(assets):
    schema = json.loads((LIB / "data/civ-schema.json").read_text())
    tables = {table["name"]: table["rows"] for table in schema["tables"]}
    text = json.loads((LIB / "data/civ-text-en-us.json").read_text())
    strings = pedia_strings(assets)
    slots = json.loads((LIB / "assets/tech-tree/index.json").read_text())["base"]
    unit_classes = {u["Type"]: u.get("DefaultUnit") for u in tables["UnitClasses"]}
    military = {u["Type"] for u in tables["Units"] if u["Combat"]}
    articles = {}
    leaders = {row["Type"]: row for row in tables["Leaders"]}
    for civ in tables["Civilizations"]:
        if not civ["Playable"]:
            continue
        leader = leaders[next(row["LeaderheadType"] for row in tables["Civilization_Leaders"]
                              if row["CivilizationType"] == civ["Type"])]
        tag = leader["CivilopediaTag"]
        biography = strings[tag + "_TEXT_1"].split("[NEWLINE]")[0]
        if len(biography) > 380:
            ends = list(re.finditer(r'[.!?]"?(?= )', biography[:380]))
            biography = biography[:ends[-1].end()] if ends else biography[:378].rsplit(" ", 1)[0] + "…"
        # Same first combat unique as build-ui-preview-presets.py. Its portrait
        # replaces the stock class at the appropriate slot in the button row.
        unit_class = next(row["UnitClassType"] for row in tables["Civilization_UnitClassOverrides"]
                          if row["CivilizationType"] == civ["Type"] and row.get("UnitType") in military)
        articles[text[civ["ShortDescription"]]] = {
            "replaces": slots.get(unit_classes[unit_class]),
            "leader": text[leader["Description"]],
            "heading": strings[civ["CivilopediaTag"] + "_HEADING_1"],
            "leaderHeading": strings[tag + "_HEADING_1"],
            "subtitle": strings.get(tag + "_SUBTITLE", ""),
            "lived": strings.get(tag + "_LIVED", ""),
            "titles": "[NEWLINE]".join(strings[tag + "_TITLES_" + str(i)]
                                     for i in range(1, 8) if tag + "_TITLES_" + str(i) in strings),
            "biography": biography,
        }

    # The built-in Ethiopia sample includes the next two sections to show
    # native scrolling and the vertical gap between successive article boxes.
    articles["Ethiopia"]["overview"] = strings["TXT_KEY_CIV5_ETHIOPIA_TEXT_1"]
    articles["Ethiopia"]["sections"] = [
        [strings[f"TXT_KEY_CIV5_ETHIOPIA_HEADING_{n}"], strings[f"TXT_KEY_CIV5_ETHIOPIA_TEXT_{n}"]]
        for n in (2, 3)
    ]

    # Corresponds to TechButtonInclude.lua's five unlock buttons. Only the
    # default unit and building classes are used for adjacent sample nodes.
    gallery = json.loads((ROOT / "static/gallery-assets/manifest.json").read_text())
    art = {item["id"]: Path(item["url"]).stem for item in gallery}
    units = set(unit_classes.values())
    improvements = {i["Type"] for i in tables["Improvements"] if not i.get("CivilizationType")}
    buildings = {b["DefaultBuilding"] for b in tables["BuildingClasses"]}
    technologies = {}
    for tech in tables["Technologies"]:
        key = tech["Type"]
        unlocks = [u["Type"] for u in tables["Units"] if u.get("PrereqTech") == key and u["Type"] in units]
        unlocks.extend(b["Type"] for b in tables["Buildings"] if b.get("PrereqTech") == key and b["Type"] in buildings)
        unlocks.extend(r["Type"] for r in tables["Resources"] if r.get("TechReveal") == key)
        unlocks.extend(p["Type"] for p in tables["Projects"] if p.get("TechPrereq") == key)
        # The web tech viewer uses tiles for improvements. BNW displays
        # worker action icons instead, available in the local art gallery.
        buttons = [slots[t] for t in unlocks if t in slots]
        for row in tables["Builds"]:
            if row.get("PrereqTech") == key and row["ShowInTechTree"]:
                if not row.get("ImprovementType") or row["ImprovementType"] in improvements:
                    buttons.append(art[f"{row['IconAtlas']}[{row['IconIndex']}]"])
        for row in tables["Processes"]:
            if row.get("TechPrereq") == key:
                buttons.append(art[f"{row['IconAtlas']}[{row['PortraitIndex']}]"])
        buttons.extend([art["GENERIC_FUNC_ATLAS[0]"]] * special_unlock_count(tables, tech))
        technologies[key] = {
            "name": text[tech["Description"]], "x": tech["GridX"], "y": tech["GridY"],
            "era": text[next(r["Description"] for r in tables["Eras"] if r["Type"] == tech["Era"])],
            "cost": tech["Cost"], "slot": slots[key],
            "requires": [e["PrereqTech"] for e in tables["Technology_PrereqTechs"] if e["TechType"] == key],
            "unlocks": buttons[:5],
        }

    output = ["// Generated by scripts/build-ui-preview-reference-data.py."]
    for name, entries in [("TECHS", technologies), ("ARTICLES", dict(sorted(articles.items())))]:
        output.append(f"export const {name} = {{")
        for key, data in entries.items():
            output.append(f"  {json.dumps(key)}: {json.dumps(data, ensure_ascii=False)},")
        output.append("};")
    (LIB / "ui-preview/reference-data.js").write_text("\n".join(output) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=ASSETS, help="Installed Assets directory containing Gameplay and DLC")
    build(parser.parse_args().assets)

