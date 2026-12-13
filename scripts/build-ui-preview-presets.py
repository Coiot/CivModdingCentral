#!/usr/bin/env python3
"""Regenerate the UI helper's small preset index without shipping the game database."""

import argparse
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_ASSETS = Path.home() / "Library/Application Support/Steam/steamapps/common/Sid Meier's Civilization V/Civilization V.app/Contents/Assets/Assets"


def localized_overrides(assets):
    # The stock text index skips wildcard response keys and retains base-game
    # trait descriptions. Resolve these in install order so the BNW changes win.
    result = {}
    for layer in [assets, *sorted((assets / "DLC").iterdir())]:
        for locale in layer.glob("Gameplay/XML/*Text/[eE][nN]_US"):
            for file in [*locale.glob("LeaderDialog/*.xml"), *locale.glob("*Traits*.xml"), *locale.glob("*pedia*.xml")]:
                for row in ET.parse(file).iter("Row"):
                    tag = row.get("Tag", "")
                    if tag.endswith(("_FIRSTGREETING_1", "_TEXT_1")) or tag.startswith("TXT_KEY_TRAIT_"):
                        result[tag] = row.findtext("Text").strip()
    return result


def history_excerpt(article):
    paragraph = article.split("[NEWLINE]")[0]
    if len(paragraph) <= 320:
        return paragraph
    ends = list(re.finditer(r'[.!?]"?(?= )', paragraph[:320]))
    return paragraph[:ends[-1].end()] if ends else paragraph[:318].rsplit(" ", 1)[0] + "…"


def build(assets):
    schema = json.loads((ROOT / "src/lib/data/civ-schema.json").read_text())
    tables = {table["name"]: table["rows"] for table in schema["tables"]}
    text = json.loads((ROOT / "src/lib/data/civ-text-en-us.json").read_text())
    text.update(localized_overrides(assets))
    # Restore the original DLC spelling lost in Spain's expansion translation.
    spain = "TXT_KEY_CIV5_DAWN_SPAIN_TEXT"
    text[spain] = text[spain].replace("Le\ufffdn", "León")
    gallery = json.loads((ROOT / "static/gallery-assets/manifest.json").read_text())
    art = {entry["id"]: entry["url"] for entry in gallery}
    scenes = {e["gameType"]: e["url"] for e in gallery if e["category"] == "Leader scenes"}
    strategic = {e["gameType"]: e["url"] for e in gallery if e.get("section") == "Strategic map" and e.get("gameType")}

    def lookup(table, value, column="Type"):
        return next(row for row in tables[table] if row[column] == value)

    def color(key):
        row = lookup("Colors", key)
        return "#" + "".join(f"{round(row[channel]*255):02x}" for channel in ("Red", "Green", "Blue"))

    def icon(row, atlas="IconAtlas", index="PortraitIndex"):
        return art[f"{row[atlas]}[{row[index]}]"]

    def adjacent_techs(technology, source, destination):
        # The tech panel has space for two entries on either side.
        neighbors = [edge[destination] for edge in tables["Technology_PrereqTechs"]
                     if edge[source] == technology["Type"]]
        rows = (lookup("Technologies", key) for key in neighbors[:2])
        return [{"name": text[row["Description"]], "url": icon(row)} for row in rows]

    samples = {}
    for civ in tables["Civilizations"]:
        if not civ["Playable"]:
            continue
        kind = civ["Type"]
        leader_type = lookup("Civilization_Leaders", kind, "CivilizationType")["LeaderheadType"]
        leader = lookup("Leaders", leader_type)
        greeting = next(r["Response"] for r in tables["Diplomacy_Responses"]
                        if r["LeaderType"] == leader_type and r["ResponseType"] == "RESPONSE_FIRST_GREETING")
        trait = lookup("Traits", lookup("Leader_Traits", leader_type, "LeaderType")["TraitType"])
        colors = lookup("PlayerColors", civ["DefaultPlayerColor"])
        units = [lookup("Units", u["UnitType"]) for u in tables["Civilization_UnitClassOverrides"]
                 if u["CivilizationType"] == kind and u.get("UnitType")]
        # The first slot is also used in the combat panel. Prefer a combat unit
        # over a great person or aircraft even when the latter is listed first.
        military = next(u for u in units if u["Combat"])
        civilian = next((u for u in units if not (u["Combat"] or u["RangedCombat"])), lookup("Units", "UNIT_WORKER"))
        second = [u for u in units if u != military]
        second.extend(lookup("Buildings", b["BuildingType"]) for b in tables["Civilization_BuildingClassOverrides"]
                      if b["CivilizationType"] == kind and b.get("BuildingType"))
        second.extend(i for i in tables["Improvements"] if i.get("CivilizationType") == kind)
        bonus, = second
        religion = lookup("Religions", lookup("Civilization_Religions", kind, "CivilizationType")["ReligionType"])
        technology = lookup("Technologies", military.get("PrereqTech") or "TECH_AGRICULTURE")
        tile = bonus if bonus["Type"].startswith("IMPROVEMENT_") else lookup("Improvements", "IMPROVEMENT_FARM")
        samples[kind] = {
            "civName": text[civ["ShortDescription"]],
            "leaderName": text[leader["Description"]],
            "cityName": text[lookup("Civilization_CityNames", kind, "CivilizationType")["CityName"]],
            "entryText": history_excerpt(text[civ["CivilopediaTag"] + "_TEXT_1"]),
            "abilityName": text[trait["ShortDescription"]],
            "abilityText": text[trait["Description"]].replace("[ICON_OIL]", "[ICON_RES_OIL]"),
            "dawnText": text[civ["DawnOfManQuote"]],
            "diplomacyText": text[greeting.rstrip("%_") + "_1"],
            "primaryColor": color(colors["SecondaryColor"]),
            "iconColor": color(colors["PrimaryColor"]),
            "unitName": text[military["Description"]],
            "buildingName": text[bonus["Description"]],
            "secondUniqueType": bonus["Type"].split("_", 1)[0].lower(),
            "secondUniqueCost": max(0, bonus.get("Cost", 0)),
            "civilianName": text[civilian["Description"]],
            "strength": military["Combat"],
            "rangedStrength": military["RangedCombat"],
            "movement": f"{military['Moves']}/{military['Moves']}",
            "civilianMovement": f"{civilian['Moves']}/{civilian['Moves']}",
            "productionCost": military["Cost"],
            "religionName": text[religion["Description"]],
            "religionArtUrl": icon(religion),
            "technologyName": text[technology["Description"]],
            "technologyArtUrl": icon(technology),
            "technologyPrerequisites": adjacent_techs(technology, "TechType", "PrereqTech"),
            "technologySuccessors": adjacent_techs(technology, "PrereqTech", "TechType"),
            "improvementName": text[tile["Description"]],
            "strategicImprovementUrl": strategic[tile["Type"]],
            "strategicUnitUrl": strategic[military["Type"]],
            "iconUrl": icon(civ),
            "alphaIconUrl": icon(civ, "AlphaIconAtlas"),
            "leaderPortraitUrl": icon(leader),
            "leaderArtUrl": scenes[leader_type],
            "mapArtUrl": art[civ["MapImage"].lower()],
            "dawnArtUrl": art[civ["DawnOfManImage"].lower()],
            "unitArtUrl": icon(military),
            "unitFlagUrl": icon(military, "UnitFlagAtlas", "UnitFlagIconOffset"),
            "buildingArtUrl": icon(bonus),
            "civilianArtUrl": icon(civilian),
            "civilianFlagUrl": icon(civilian, "UnitFlagAtlas", "UnitFlagIconOffset"),
        }
        # Tile improvements and great people cannot be built in the city queue.
        if not samples[kind]["secondUniqueCost"]:
            monument = lookup("Buildings", "BUILDING_MONUMENT")
            samples[kind]["productionBuildingName"] = text[monument["Description"]]
            samples[kind]["productionBuildingArtUrl"] = icon(monument)
    return dict(sorted(samples.items(), key=lambda item: item[1]["civName"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=DEFAULT_ASSETS, help="Game Assets directory containing Gameplay and DLC")
    samples = build(parser.parse_args().assets)
    target = ROOT / "src/lib/ui-preview/civilizationPresetData.js"
    header = "// Generated by scripts/build-ui-preview-presets.py.\nexport default "
    target.write_text(header + json.dumps(samples, ensure_ascii=False, indent=2) + ";\n")
    print(f"Wrote {len(samples)} UI screen presets to {target}")
